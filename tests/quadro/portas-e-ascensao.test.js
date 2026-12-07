// Portas de entrada paralelas, ascensao pelo preco, criativos sem midia e titulos de funil que nao se sobrepoem.
// Regra: varias pecas de venda da frente que vendem o MESMO produto sao portas paralelas
// (nunca uma ligada na outra sem fonte); checkout e pos-compra ficam no funil das portas; "Ascensao" so quando sobe na escada.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const MOTOR = path.join(__dirname, '..', '..', 'assets', 'quadro-infinito', 'motor');
const { valorEmReais, faixaDoPreco, ehAscensao, nivelDaAscensao, textoDaAscensao, FRONTEIRAS_DE_PRECO } = require(path.join(MOTOR, 'adaptador.js'));
const { conferirFicha } = require('../../scripts/quadro/conferir-ficha');

// ---------- 1. niveis de preco e ascensao ----------

test('faixaDoPreco: fronteiras (397, 496, 697, 2.997, 3.999, 4.000, 0, desconhecido)', () => {
  assert.deepStrictEqual(FRONTEIRAS_DE_PRECO, { inicioDoBackend: 697, inicioDoHighend: 4000 });
  const casos = [['R$ 397', 'frontend'], ['R$ 496', 'frontend'], ['R$ 696,99', 'frontend'], ['R$ 697', 'backend'], ['R$ 2.997', 'backend'],
    ['R$ 3.999', 'backend'], ['R$ 4.000', 'highend'], ['R$ 12.000,00', 'highend'], ['R$ 0', 'frontend'], ['Grátis', 'frontend'], [0, 'frontend'],
    ['$497', null], ['', null], [null, null], [undefined, null], ['preço não visto', null]];
  for (const [preco, esperado] of casos) assert.strictEqual(faixaDoPreco(preco), esperado, String(preco));
  assert.strictEqual(valorEmReais('R$ 1.997,50'), 1997.5);
});

test('valorEmReais: preco cheio nos formatos comuns do Brasil (parcela nao e o preco)', () => {
  const casos = [
    ['R$ 297', 297], ['12x de R$ 29,70', 356.4], ['12x de R$ 416,42 (R$ 4.997)', 4997], ['12X R$ 416,42 (R$ 4.997)', 4997],
    ['R$ 1.997 à vista ou 12x de R$ 199', 1997], ['12x de R$ 199 ou R$ 1.997 à vista', 1997], ['De R$ 997 por R$ 497', 497],
    ['de R$ 1.997 por apenas R$ 997 ou 12x de R$ 99,70', 997], ['R$ 1.997,50', 1997.5], ['Grátis', 0], ['$497', null],
    // formatos vistos nas fichas reais: ancora, preco original e total parcelado nunca viram o preco
    ['R$ 84 por mês (de R$ 420, 80% de desconto)', 84], ['R$ 997 à vista ou 12x R$ 103 (original declarado R$ 9.658, 89% de desconto)', 997],
    ['R$ 297 à vista ou 12x de R$ 29,89 (total R$ 358,68); âncora "De R$1.582" na página.', 297],
    ['Lote atual: de R$ 4.997 por 12x de R$ 200 ou R$ 2.200 à vista', 2200], ['R$ 30.000 à vista ou R$ 34.000 em 4x R$ 8.500', 30000], ['Upsell não visto [INFERIDO cerca de R$ 397]. Downsell: "De R$397 por R$247"', 397],
  ];
  for (const [preco, esperado] of casos) assert.strictEqual(valorEmReais(preco), esperado, preco);
  assert.strictEqual(faixaDoPreco('12x de R$ 416,42 (R$ 4.997)'), 'highend');
  assert.strictEqual(nivelDaAscensao('R$ 297', '12x de R$ 416,42 (R$ 4.997)'), 'highend');
});

test('ascensao: sobe de nivel, ou produto mais caro dentro do backend/highend; frontend mais caro, descendo, mesmo preco ou preco desconhecido nao', () => {
  const casos = [
    ['R$ 297', 'R$ 697', 'backend'], ['R$ 297', 'R$ 4.000', 'highend'], ['R$ 1.997', 'R$ 12.000', 'highend'],
    ['R$ 997', 'R$ 1.997', 'dentro-do-backend'], ['R$ 4.000', 'R$ 10.000', 'dentro-do-highend'],
    ['R$ 10.000', 'R$ 4.000', null], ['R$ 1.997', 'R$ 997', null], ['R$ 697', 'R$ 297', null], ['R$ 1.997', 'R$ 1.997', null],
    ['R$ 97', 'R$ 397', null], ['R$ 0', 'R$ 397', null], ['R$ 0', 'R$ 697', 'backend'],
    [null, 'R$ 4.000', null], ['R$ 297', null, null], ['$97', 'R$ 4.000', null],
  ];
  for (const [de, para, esperado] of casos) {
    assert.strictEqual(nivelDaAscensao(de, para), esperado, `${de} -> ${para}`);
    assert.strictEqual(ehAscensao(de, para), esperado !== null, `${de} -> ${para}`);
  }
  assert.strictEqual(textoDaAscensao('backend'), 'Ascensão para o backend');
  assert.strictEqual(textoDaAscensao('highend'), 'Ascensão para o highend');
  assert.strictEqual(textoDaAscensao('dentro-do-backend'), 'Ascensão no backend');
  assert.strictEqual(textoDaAscensao('dentro-do-highend'), 'Ascensão no highend');
  assert.strictEqual(textoDaAscensao(null), '');
});

// ---------- 2. conferidor ----------

const etapa = (id, forma, extra) => Object.assign({ id, forma, nome: id }, extra);
const fichaDoFunil = (funil) => ({ funil });
const errosDe = (funil) => conferirFicha(fichaDoFunil(funil), os.tmpdir()).erros;

test('conferidor: duas pecas de venda da frente ligadas sem fonte -> erro com a regra explicada; com fonte -> ok', () => {
  const funil = {
    etapas: [etapa('V1', 'video'), etapa('V2', 'video'), etapa('CK', 'checkout', { preco: 'R$ 297' })],
    funis: [{ numero: 1, faixa: 'A', etapas: ['V1', 'V2', 'CK'] }],
    ligacoes: [{ de: 'V1', para: 'V2' }, { de: 'V2', para: 'CK' }],
  };
  const erros = errosDe(funil);
  assert.strictEqual(erros.length, 1, erros.join('\n'));
  assert.match(erros[0], /ligacoes\[0\] \(V1 \(VSL\) → V2 \(VSL\)\): duas peças de venda da frente ligadas uma na outra/);
  assert.match(erros[0], /portas de entrada paralelas/);
  assert.match(erros[0], /"fonte"/);
  funil.ligacoes[0].fonte = 'objetivo-4-funis/funil-x.md (botão "Próximo vídeo" visto)';
  assert.deepStrictEqual(errosDe(funil), []);
});

test('conferidor: quiz e pagina de vendas da frente tambem contam quando as duas chegam ao checkout do mesmo produto; pecas depois do checkout (upsell) nao', () => {
  const frente = {
    etapas: [etapa('Q', 'quiz'), etapa('P', 'pagina'), etapa('V', 'video'), etapa('CK', 'checkout', { preco: 'R$ 297' })],
    funis: [{ numero: 1, faixa: 'A', etapas: ['Q', 'P', 'V', 'CK'] }],
    ligacoes: [{ de: 'Q', para: 'P' }, { de: 'P', para: 'V' }, { de: 'V', para: 'CK' }],
  };
  const erros = errosDe(frente);
  assert.strictEqual(erros.length, 2, erros.join('\n'));
  assert.match(erros[0], /Q \(quiz\) → P \(página\)/);
  assert.match(erros[1], /P \(página\) → V \(VSL\)/);
  const posCompra = {
    etapas: [etapa('V', 'video'), etapa('CK', 'checkout'), etapa('UP', 'video'), etapa('DS', 'pagina')],
    funis: [{ numero: 1, faixa: 'A', etapas: ['V', 'CK', 'UP', 'DS'] }],
    ligacoes: [{ de: 'V', para: 'CK' }, { de: 'CK', para: 'UP' }, { de: 'UP', para: 'DS', rotulo: 'recusa' }],
  };
  assert.deepStrictEqual(errosDe(posCompra), []);
});

test('conferidor: passos normais sem fonte passam -- captura -> VSL, pagina do evento -> aula, VSL que nao chega a checkout', () => {
  const capturaParaVsl = {
    etapas: [etapa('F', 'formulario'), etapa('V', 'video'), etapa('CK', 'checkout', { preco: 'R$ 497' })],
    funis: [{ numero: 1, faixa: 'A', etapas: ['F', 'V', 'CK'] }],
    ligacoes: [{ de: 'F', para: 'V' }, { de: 'V', para: 'CK' }],
  };
  assert.deepStrictEqual(errosDe(capturaParaVsl), []);
  const eventoParaAula = {
    etapas: [etapa('EV', 'pagina'), etapa('F', 'formulario'), etapa('A1', 'aula'), etapa('Z', 'zoom'), etapa('PV', 'pagina'), etapa('CK', 'checkout', { preco: 'R$ 1.997' })],
    funis: [{ numero: 1, faixa: 'A', etapas: ['EV', 'F', 'A1', 'Z', 'PV', 'CK'] }],
    ligacoes: [{ de: 'EV', para: 'F' }, { de: 'F', para: 'A1' }, { de: 'EV', para: 'A1' }, { de: 'A1', para: 'Z' }, { de: 'Z', para: 'PV' }, { de: 'PV', para: 'CK' }],
  };
  assert.deepStrictEqual(errosDe(eventoParaAula), []);
  const semCheckout = {
    etapas: [etapa('P', 'pagina'), etapa('V', 'video')],
    funis: [{ numero: 1, faixa: 'A', etapas: ['P', 'V'] }],
    ligacoes: [{ de: 'P', para: 'V' }],
  };
  assert.deepStrictEqual(errosDe(semCheckout), []);
});

test('conferidor: porta da frente num funil e checkout do produto em outro -> erro; portas no mesmo funil -> ok; pagina-vitrine para 2+ funis -> ok', () => {
  const separado = {
    etapas: [etapa('V1', 'video'), etapa('Q1', 'quiz'), etapa('QV', 'video'), etapa('CK', 'checkout', { preco: 'R$ 297' }), etapa('UP', 'checkout', { preco: 'R$ 697' })],
    funis: [{ numero: 1, faixa: 'A', etapas: ['V1'] }, { numero: 2, faixa: 'A', etapas: ['Q1', 'QV'] }, { numero: 3, faixa: 'A', etapas: ['CK', 'UP'] }],
    ligacoes: [{ de: 'V1', para: 'CK' }, { de: 'Q1', para: 'QV', fonte: 'quiz termina na VSL' }, { de: 'QV', para: 'CK' }, { de: 'CK', para: 'UP' }],
  };
  const erros = errosDe(separado);
  assert.strictEqual(erros.length, 2, erros.join('\n'));
  assert.ok(erros.every(e => /Checkout e pós-compra do produto ficam no MESMO funil das portas/.test(e)), erros.join('\n'));
  // o mesmo caso com as portas paralelas no funil do checkout
  separado.funis = [{ numero: 1, faixa: 'A', etapas: ['V1', 'Q1', 'QV', 'CK', 'UP'] }];
  assert.deepStrictEqual(errosDe(separado), []);
  // pagina-vitrine (calendario, link da bio) que leva a varios funis: entrada de varios produtos, nao erro
  const vitrine = {
    etapas: [etapa('EV', 'pagina'), etapa('S1', 'checkout'), etapa('B1', 'checkout')],
    funis: [{ numero: 1, faixa: 'A', etapas: ['EV'] }, { numero: 2, faixa: 'A', etapas: ['S1'] }, { numero: 3, faixa: 'A', etapas: ['B1'] }],
    ligacoes: [{ de: 'EV', para: 'S1' }, { de: 'EV', para: 'B1' }],
  };
  assert.deepStrictEqual(errosDe(vitrine), []);
});

test('conferidor: criativo sem midia guardada vale com dados salvos; vazio ou "tipo" fora da lista e erro', () => {
  const com = (criativos) => conferirFicha({ anuncios: { criativos } }, os.tmpdir()).erros;
  assert.deepStrictEqual(com([{ numero: '03', tipo: 'video', duracao: '1:26', gancho: 'Conheça a proposta', inicio: '2026-10-27', fim: '2026-10-27', anuncios: 1, ativos: 1 }]), []);
  assert.deepStrictEqual(com([{ numero: '04', gancho: 'Só o texto ficou' }]), []);
  const vazio = com([{ numero: '05', anuncios: 1 }]);
  assert.strictEqual(vazio.length, 1);
  assert.match(vazio[0], /não tem vídeo nem imagem guardados e também nenhum dado salvo/);
  assert.match(com([{ numero: '06', tipo: 'gif', gancho: 'x' }])[0], /tipo "gif": use "video" ou "imagem"/);
});

test('conferidor: cloaker -- falsa aponta para a real, tem fonte e so recebe ligacao tracejada', () => {
  const base = () => ({
    etapas: [etapa('LP', 'link'), etapa('PV', 'video', { cloaker: { papel: 'real', quemVe: 'Quem clica no anúncio', fonte: 'cloaker/relatorio.md' } }),
      etapa('FA', 'pagina', { cloaker: { papel: 'falsa', real: 'PV', quemVe: 'Robôs e revisores', fonte: 'cloaker/relatorio.md, testes 1 a 13' } }),
      etapa('CK', 'checkout')],
    funis: [{ numero: 1, faixa: 'A', etapas: ['LP', 'PV', 'FA', 'CK'] }],
    ligacoes: [{ de: 'LP', para: 'PV' }, { de: 'LP', para: 'FA', tracejada: true }, { de: 'PV', para: 'CK' }],
  });
  assert.deepStrictEqual(errosDe(base()), []);
  const cheia = base(); delete cheia.ligacoes[1].tracejada;
  assert.match(errosDe(cheia).join('\n'), /ligacoes\[1\] \(LP → FA\): FA é a página FALSA do cloaker. A ligação até ela é tracejada/);
  const semFonte = base(); delete semFonte.etapas[2].cloaker.fonte;
  assert.match(errosDe(semFonte).join('\n'), /etapa FA.cloaker: sem "fonte"/);
  const semReal = base(); semReal.etapas[2].cloaker.real = 'XX';
  assert.match(errosDe(semReal).join('\n'), /"real" \("XX"\) não é uma etapa/);
  const realSemPapel = base(); delete realSemPapel.etapas[1].cloaker;
  assert.match(errosDe(realSemPapel).join('\n'), /PV não tem "cloaker": \{ "papel": "real"/);
  const papelErrado = base(); papelErrado.etapas[2].cloaker.papel = 'fachada';
  assert.match(errosDe(papelErrado).join('\n'), /"papel" tem que ser "falsa"/);
});

// ---------- 3. motor: fases (sem navegador) ----------

test('motor: pagina/VSL depois do checkout vira "Aumento de ticket" (upsell) ou "Entrega"; antes dele continua oferta/captura', () => {
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  const inicio = js.indexOf('const FASES = [');
  const fim = js.indexOf('\n', js.indexOf('const ROTULO_DA_FALSA')) + 1;   // a funcao e as regras do cloaker que ela usa
  assert.ok(inicio > 0 && fim > inicio);
  const ETAPA = {
    V: { forma: 'video' }, P: { forma: 'pagina' }, CK: { forma: 'checkout' }, UP: { forma: 'video' }, DS: { forma: 'video' },
    CK2: { forma: 'checkout' }, MB: { forma: 'pagina' },
  };
  const D = { ligacoes: [{ de: 'P', para: 'V' }, { de: 'V', para: 'CK' }, { de: 'CK', para: 'UP' }, { de: 'UP', para: 'DS' }, { de: 'DS', para: 'CK2' }, { de: 'CK2', para: 'MB' }] };
  const contexto = vm.createContext({ ETAPA, D });
  vm.runInContext(js.slice(inicio, fim) + '\nthis.classificarFases = classificarFases;', contexto);
  const fases = contexto.classificarFases(Object.keys(ETAPA));
  assert.deepStrictEqual({ ...fases }, { P: 'captura', V: 'oferta', CK: 'oferta', UP: 'aumento', DS: 'aumento', CK2: 'aumento', MB: 'entrega' });
});

test('motor: pagina de oferta de 1 clique depois do checkout e "Aumento de ticket" mesmo levando so ao obrigado; obrigado e area de membros sao "Entrega"', () => {
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  const inicio = js.indexOf('const FASES = [');
  const fim = js.indexOf('\n', js.indexOf('const ROTULO_DA_FALSA')) + 1;
  const ETAPA = { PV: { forma: 'pagina' }, CK: { forma: 'checkout' }, UP: { forma: 'pagina' }, TY: { forma: 'obrigado' }, MB: { forma: 'pagina' }, UP2: { forma: 'video', preco: 'R$ 97' } };
  const D = { ligacoes: [{ de: 'PV', para: 'CK' }, { de: 'CK', para: 'UP', rotulo: '1 clique' }, { de: 'UP', para: 'TY' }, { de: 'TY', para: 'MB' }, { de: 'CK', para: 'UP2' }] };
  const contexto = vm.createContext({ ETAPA, D });
  vm.runInContext(js.slice(inicio, fim) + '\nthis.classificarFases = classificarFases;', contexto);
  const fases = contexto.classificarFases(Object.keys(ETAPA));
  assert.deepStrictEqual({ ...fases }, { PV: 'oferta', CK: 'oferta', UP: 'aumento', TY: 'entrega', MB: 'entrega', UP2: 'aumento' });
});

// ---------- 4. no navegador: pilulas, criativo sem midia e titulos ----------

const TITULO_COMPRIDO = 'Mentoria de implementação com segundo checkout e página antiga do mesmo grupo';
function fichaDeTeste() {
  const e = (id, forma, extra) => Object.assign({ id, faixa: 'A', forma, nome: id, nomeCurto: id }, extra);
  return {
    caso: { identidade: { pessoa: 'Caso Teste', empresa: 'Empresa Teste' }, titulo: 'Caso Teste', subtitulo: 'Portas e ascensão' },
    funil: {
      faixas: { A: { titulo: 'Negócio teste', subtitulo: 'teste', botao: 'Teste' } },
      etapas: [
        e('LK', 'link'), e('RL', 'pagina', { cloaker: { papel: 'real', quemVe: 'Quem clica no anúncio', fonte: 'teste' } }),
        e('FK', 'pagina', { cloaker: { papel: 'falsa', real: 'RL', quemVe: 'Robôs e revisores veem esta', fonte: 'teste' } }),
        e('P1', 'pagina'), e('Q1', 'quiz'), e('QV', 'video'), e('CK1', 'checkout', { preco: 'R$ 297' }),
        e('CK2', 'checkout', { preco: 'R$ 1.997' }), e('CT', 'cota', { preco: 'R$ 12.000' }),
        e('CK4', 'checkout', { preco: 'R$ 497' }),
        e('L5', 'pagina'), e('CK5', 'checkout', { preco: 'R$ 197' }),
      ],
      ligacoes: [
        { de: 'LK', para: 'RL' }, { de: 'LK', para: 'FK', tracejada: true }, { de: 'RL', para: 'CK1' },
        { de: 'P1', para: 'CK1' }, { de: 'Q1', para: 'QV', fonte: 'quiz termina na VSL' }, { de: 'QV', para: 'CK1' },
        { de: 'CK1', para: 'CK2' }, { de: 'CK2', para: 'CT' }, { de: 'L5', para: 'CK5' }, { de: 'CK2', para: 'CK5' },
      ],
      funis: [
        { numero: 1, faixa: 'A', titulo: 'Portas paralelas', explicacao: 'Página e quiz levam ao mesmo checkout.', etapas: ['LK', 'RL', 'FK', 'P1', 'Q1', 'QV', 'CK1'] },
        { numero: 2, faixa: 'A', titulo: 'Backend', explicacao: 'Produto de R$ 1.997.', etapas: ['CK2'] },
        { numero: 3, faixa: 'A', titulo: 'Highend', explicacao: 'Produto de R$ 12.000.', etapas: ['CT'] },
        { numero: 4, faixa: 'A', titulo: TITULO_COMPRIDO, explicacao: 'Funil de uma coluna só com nome comprido que precisa quebrar em várias linhas.', etapas: ['CK4'] },
        { numero: 5, faixa: 'A', titulo: 'Loja antiga', explicacao: 'O vizinho do funil de nome comprido.', etapas: ['L5', 'CK5'] },
      ],
    },
    anuncios: {
      resumo: { total: 2, ativos: 2 },
      criativos: [
        { numero: '01', tipo: 'video', duracao: '1:26', gancho: 'Conheça a proposta da loja', pagina: 'Página Teste', anuncios: 1, ativos: 1, inicio: '2026-10-27', fim: '2026-10-27' },
        { numero: '02', tipo: 'video', duracao: '0:50', gancho: 'Segundo teste', anuncios: 1, ativos: 1, inicio: '2026-10-27', fim: '2026-10-27' },
      ],
    },
  };
}

test('no navegador: pilulas dizem o nivel ("Ascensão para o backend/highend") ou "Segue no Funil N"; criativo sem midia compacto; titulos nao se cobrem', async (t) => {
  const { montarQuadro } = require('../../scripts/quadro/montar-quadro');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'portas-ascensao-'));
  const pasta = path.join(tmp, 'funnel-hacking', 'caso-teste');
  fs.mkdirSync(path.join(pasta, 'quadro'), { recursive: true });
  fs.writeFileSync(path.join(pasta, '_estado.md'), '# Estado\n');
  for (const [peca, conteudo] of Object.entries(fichaDeTeste())) fs.writeFileSync(path.join(pasta, 'quadro', `${peca}.json`), JSON.stringify(conteudo, null, 2));
  const montado = await montarQuadro({ caso: pasta });
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  t.after(async () => { await navegador.close(); fs.rmSync(tmp, { recursive: true, force: true }); });
  assert.deepStrictEqual(montado.erros, []);

  for (const zoom of ['0.4', '0.9']) {
    const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
    const erros = [];
    pagina.on('pageerror', (e) => erros.push(String(e)));
    await pagina.route(/^https?:\/\//, (r) => r.abort());
    await pagina.goto(pathToFileURL(montado.arquivo).href + `#foco=CK4&zoom=${zoom}`);
    await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1', null, { timeout: 30000 });
    const r = await pagina.evaluate(() => ({
      pilulas: [...document.querySelectorAll('.no-pilula .pilula-ascensao:not(.curta)')].map((p) => p.textContent.trim()),
      vermelhas: document.querySelectorAll('.no-pilula .pilula-ascensao:not(.curta):not(.pilula-segue)').length,
      titulos: [...document.querySelectorAll('.titulo-funil')].map((x) => { const b = x.getBoundingClientRect(); return { nome: x.querySelector('h3').textContent, l: b.left, r: b.right, t: b.top, b: b.bottom }; }),
      trilhos: [...document.querySelectorAll('.trilho-fases')].map((x) => x.getBoundingClientRect().top),
      falsa: [...document.querySelectorAll('.cartao-pagina.falsa')].map((c) => ({ id: c.dataset.etapa, fase: c.dataset.fase, texto: c.textContent })),
      faseDaReal: document.querySelector('.cartao-pagina[data-etapa="RL"]').dataset.fase,
      linhasFalsas: [...document.querySelectorAll('svg.camada-linhas path.falsa')].map((p) => p.getAttribute('class')),
      semMidia: [...document.querySelectorAll('.tile-criativo.sem-midia:not(.copia)')].map((c) => ({ texto: c.textContent, imagens: c.querySelectorAll('img').length })),
    }));
    assert.deepStrictEqual(erros, [], `zoom ${zoom}`);
    assert.ok(r.pilulas.includes('Ascensão para o backend'), r.pilulas.join(' | '));
    assert.ok(r.pilulas.includes('Ascensão para o highend'), r.pilulas.join(' | '));
    assert.ok(r.pilulas.includes('Segue no Funil 5'), r.pilulas.join(' | '));   // R$ 1.997 -> R$ 197: descendo, nao e ascensao
    assert.strictEqual(r.vermelhas, 2);
    // nenhum titulo cobre outro, e nenhum desce sobre o trilho das fases
    for (let i = 0; i < r.titulos.length; i++) for (let j = i + 1; j < r.titulos.length; j++) {
      const a = r.titulos[i], b = r.titulos[j];
      const cobre = a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
      assert.ok(!cobre, `zoom ${zoom}: "${a.nome}" cobre "${b.nome}"`);
    }
    const comprido = r.titulos.find((x) => x.nome === TITULO_COMPRIDO);
    assert.ok(comprido.b <= Math.min(...r.trilhos) + 1, `zoom ${zoom}: titulo comprido desce sobre as fases`);
    assert.deepStrictEqual(r.falsa.map((f) => f.id), ['FK']);
    assert.ok(/PÁGINA FALSA · cloaker/.test(r.falsa[0].texto) && /Robôs e revisores veem esta/.test(r.falsa[0].texto));
    assert.strictEqual(r.falsa[0].fase, r.faseDaReal, 'a falsa fica na coluna da real');
    assert.ok(r.linhasFalsas.length === 1 && /inferida/.test(r.linhasFalsas[0]), 'ligacao ate a falsa: tracejada e marcada (sem leads)');
    assert.strictEqual(r.semMidia.length, 2);
    assert.ok(r.semMidia.every((c) => c.imagens === 0 && /vídeo não guardado/.test(c.texto)), JSON.stringify(r.semMidia));
    assert.ok(r.semMidia.some((c) => /1:26/.test(c.texto) && /Página Teste/.test(c.texto) && /Conheça a proposta da loja/.test(c.texto)));
    await pagina.close();
  }
});
