// Anexos de uma etapa: order bump e pop-up. Aparecem DENTRO de uma pagina (etapas[].dentroDe) e nao sao passo seguinte.
// - Order bump: em qualquer etapa onde se compra (checkout de frontend, backend, highend, pagina de upsell); sem ligacao.
// - Pop-up: tipo saida / captura / outro; nenhuma ligacao chega nele; a que sai (para onde o botao leva) parte dele.
// O quadro desenha os dois menores, na mesma fase e coluna da etapa: embaixo dela, menos o pop-up de intencao de saida, que fica acima.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { conferirFicha } = require('../../scripts/quadro/conferir-ficha');

const etapa = (id, forma, extra) => Object.assign({ id, forma, nome: id }, extra);
const errosDe = funil => conferirFicha({ funil }, os.tmpdir()).erros;
const funilComBump = () => ({
  etapas: [etapa('PV', 'pagina'), etapa('CK', 'checkout', { preco: 'R$ 97' }), etapa('OB', 'bump', { dentroDe: 'CK', preco: 'R$ 27' })],
  funis: [{ numero: 1, faixa: 'A', etapas: ['PV', 'CK', 'OB'] }],
  ligacoes: [{ de: 'PV', para: 'CK' }],
});
const funilComPopup = () => ({
  etapas: [etapa('A1', 'anuncio'), etapa('PV', 'pagina'), etapa('CK', 'checkout', { preco: 'R$ 97' }), etapa('DS', 'pagina', { preco: 'R$ 47' }),
    etapa('PP', 'popup', { dentroDe: 'PV', tipo: 'saida', titulo: 'Espere! Leve com desconto.', botao: 'Quero o desconto' })],
  funis: [{ numero: 1, faixa: 'A', etapas: ['A1', 'PV', 'PP', 'CK', 'DS'] }],
  ligacoes: [{ de: 'A1', para: 'PV' }, { de: 'PV', para: 'CK' }, { de: 'PP', para: 'DS', rotulo: 'botão do pop-up' }],
});

test('conferidor: bump em qualquer etapa onde se compra (checkout de backend, pagina de upsell) passa', () => {
  assert.deepStrictEqual(errosDe(funilComBump()), []);
  const noUpsell = funilComBump();
  noUpsell.etapas.push(etapa('UP', 'pagina', { preco: 'R$ 497' }), etapa('OBU', 'bump', { dentroDe: 'UP', preco: 'R$ 37' }));
  noUpsell.funis[0].etapas.push('UP', 'OBU');
  noUpsell.ligacoes.push({ de: 'CK', para: 'UP', rotulo: '1 clique' });
  assert.deepStrictEqual(errosDe(noUpsell), []);
  const noBackend = { etapas: [etapa('CKB', 'checkout', { preco: 'R$ 1.997' }), etapa('OBB', 'bump', { dentroDe: 'CKB', preco: 'R$ 297' })], funis: [{ numero: 2, faixa: 'A', etapas: ['CKB', 'OBB'] }], ligacoes: [] };
  assert.deepStrictEqual(errosDe(noBackend), []);
});

test('conferidor: bump sem etapa valida, sem preco, em outro funil, com ligacao ou com o campo antigo "checkout" -> erro explicado', () => {
  const semEtapa = funilComBump(); semEtapa.etapas[2].dentroDe = 'XX';
  assert.match(errosDe(semEtapa).join('\n'), /etapa OB \(order bump\): "dentroDe" \("XX"\) tem que ser o id da etapa onde a caixa do bump aparece/);
  const noAnuncio = funilComBump(); noAnuncio.etapas.push(etapa('A1', 'anuncio')); noAnuncio.etapas[2].dentroDe = 'A1';
  assert.match(errosDe(noAnuncio).join('\n'), /Não pode ser anúncio, sorteio, link nem outro bump ou pop-up/);
  const semPreco = funilComBump(); delete semPreco.etapas[2].preco;
  assert.match(errosDe(semPreco).join('\n'), /etapa OB \(order bump\): sem "preco"/);
  const outroFunil = funilComBump(); outroFunil.funis = [{ numero: 1, faixa: 'A', etapas: ['PV', 'CK'] }, { numero: 2, faixa: 'A', etapas: ['OB'] }];
  assert.match(errosDe(outroFunil).join('\n'), /está no Funil 2, mas a etapa CK está no Funil 1/);
  const comLigacao = funilComBump(); comLigacao.ligacoes.push({ de: 'CK', para: 'OB', rotulo: 'adicional' });
  assert.match(errosDe(comLigacao).join('\n'), /ligacoes\[1\] \(CK → OB\): order bump não tem ligação/);
  const campoAntigo = funilComBump(); campoAntigo.etapas[2] = etapa('OB', 'bump', { checkout: 'CK', preco: 'R$ 27' });
  assert.match(errosDe(campoAntigo).join('\n'), /o campo agora se chama "dentroDe"/);
});

test('conferidor: order bump cadastrado como checkout ligado ao checkout e recusado; upsell de 1 clique nao', () => {
  const comoCheckout = funilComBump();
  comoCheckout.etapas[2] = etapa('OB', 'checkout', { nome: 'Kit extra R$ 27 (adicional)', preco: 'R$ 27' });
  comoCheckout.ligacoes.push({ de: 'CK', para: 'OB', rotulo: 'adicional' });
  const erros = errosDe(comoCheckout);
  assert.strictEqual(erros.length, 1, erros.join('\n'));
  assert.match(erros[0], /OB parece um ORDER BUMP/);
  assert.match(erros[0], /"forma": "bump"/);
  const upsell = funilComBump();
  upsell.etapas[2] = etapa('UP', 'checkout', { nome: 'Oferta adicional pós-compra R$ 147', preco: 'R$ 147' });
  upsell.funis[0].etapas = ['PV', 'CK', 'UP'];
  upsell.ligacoes.push({ de: 'CK', para: 'UP', rotulo: '1 clique' });
  assert.deepStrictEqual(errosDe(upsell), []);
});

test('conferidor: pop-up com tipo, texto e (na captura) campos; ligacao so saindo dele', () => {
  assert.deepStrictEqual(errosDe(funilComPopup()), []);
  const semTipo = funilComPopup(); semTipo.etapas[4].tipo = 'janela';
  assert.match(errosDe(semTipo).join('\n'), /"tipo" tem que ser "saida" \(intenção de saída: texto e botão\), "captura"/);
  const semTexto = funilComPopup(); delete semTexto.etapas[4].titulo;
  assert.match(errosDe(semTexto).join('\n'), /etapa PP \(pop-up\): sem "titulo"/);
  const capturaSemCampos = funilComPopup(); capturaSemCampos.etapas[4].tipo = 'captura';
  assert.match(errosDe(capturaSemCampos).join('\n'), /pop-up de captura sem "campos"/);
  capturaSemCampos.etapas[4].campos = ['Nome', 'E-mail'];
  assert.deepStrictEqual(errosDe(capturaSemCampos), []);
  const chegando = funilComPopup(); chegando.ligacoes.push({ de: 'PV', para: 'PP' });
  assert.match(errosDe(chegando).join('\n'), /nenhuma ligação chega num pop-up/);
  const noAnuncio = funilComPopup(); noAnuncio.etapas[4].dentroDe = 'A1';
  assert.match(errosDe(noAnuncio).join('\n'), /etapa PP \(pop-up\): "dentroDe" \("A1"\) tem que ser o id da etapa onde o pop-up abre/);
});

// ---------- no navegador ----------

function fichaDeTeste() {
  const e = (id, forma, extra) => Object.assign({ id, faixa: 'A', forma, nome: id, nomeCurto: id }, extra);
  return {
    caso: { identidade: { pessoa: 'Caso Bump', empresa: 'Empresa Teste' }, titulo: 'Caso Bump', subtitulo: 'Order bumps e pop-ups' },
    funil: {
      faixas: { A: { titulo: 'Negócio teste', subtitulo: 'teste', botao: 'Teste' } },
      etapas: [
        e('PV', 'pagina', { nome: 'Página de vendas do curso' }),
        e('PS', 'popup', { dentroDe: 'PV', tipo: 'saida', nome: 'Pop-up de saída', titulo: 'Espere! Leve o curso com 20% de desconto.', botao: 'Quero o desconto', gatilho: 'ao tentar sair da página' }),
        e('PC', 'popup', { dentroDe: 'PV', tipo: 'captura', nome: 'Pop-up de captura', titulo: 'Receba a aula grátis', campos: ['Nome', 'E-mail'], botao: 'Quero a aula' }),
        e('CK', 'checkout', { nome: 'Checkout do curso R$ 97', preco: 'R$ 97' }),
        e('OB1', 'bump', { dentroDe: 'CK', nome: 'Planilha de metas R$ 19', preco: 'R$ 19', resumo: 'Planilha pronta, de R$ 47 por R$ 19.',
          promessa: { fraseLiteral: 'Leve a planilha que organiza a sua semana.', fonte: 'print do checkout' } }),
        e('OB2', 'bump', { dentroDe: 'CK', nome: 'Aulas bônus de revisão', preco: 'R$ 497/mês', status: 'inferido', descricao: 'Citado no mapa, não visto.' }),
        e('UP', 'pagina', { nome: 'Upsell da mentoria R$ 497', preco: 'R$ 497' }),
        e('OBU', 'bump', { dentroDe: 'UP', nome: 'Sessão extra R$ 97', preco: 'R$ 97' }),
        e('DS', 'pagina', { nome: 'Página do desconto R$ 77', preco: 'R$ 77' }),
        e('TY', 'obrigado'),
      ],
      ligacoes: [{ de: 'PV', para: 'CK' }, { de: 'CK', para: 'UP', rotulo: '1 clique' }, { de: 'UP', para: 'TY' }, { de: 'PS', para: 'DS', rotulo: 'botão do pop-up' }, { de: 'DS', para: 'TY' }],
      funis: [{ numero: 1, faixa: 'A', titulo: 'Curso de R$ 97', explicacao: 'Página com 2 pop-ups, checkout com 2 order bumps, upsell com 1 order bump.', etapas: ['PV', 'PS', 'PC', 'CK', 'OB1', 'OB2', 'UP', 'OBU', 'DS', 'TY'] }],
    },
  };
}

test('no navegador: bumps e pop-ups embaixo da etapa onde aparecem (checkout e upsell), menores, na mesma fase; seta sai do pop-up; gavetas', async (t) => {
  const { montarQuadro } = require('../../scripts/quadro/montar-quadro');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'order-bump-'));
  const pasta = path.join(tmp, 'funnel-hacking', 'caso-bump');
  fs.mkdirSync(path.join(pasta, 'quadro'), { recursive: true });
  fs.writeFileSync(path.join(pasta, '_estado.md'), '# Estado\n');
  for (const [peca, conteudo] of Object.entries(fichaDeTeste())) fs.writeFileSync(path.join(pasta, 'quadro', `${peca}.json`), JSON.stringify(conteudo, null, 2));
  const montado = await montarQuadro({ caso: pasta });
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  t.after(async () => { await navegador.close(); fs.rmSync(tmp, { recursive: true, force: true }); });
  assert.deepStrictEqual(montado.erros, []);

  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  const erros = [];
  pagina.on('pageerror', (e) => erros.push(String(e)));
  await pagina.route(/^https?:\/\//, (r) => r.abort());
  await pagina.goto(pathToFileURL(montado.arquivo).href + '#foco=OB1&zoom=0.6');
  await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1', null, { timeout: 30000 });
  const r = await pagina.evaluate(() => {
    const caixa = el => JSON.parse(JSON.stringify(el.getBoundingClientRect()));
    const cartao = id => document.querySelector(`.cartao-pagina[data-etapa="${id}"]`);
    const anexos = [...document.querySelectorAll('.item-bump, .item-popup')].map(b => ({ id: b.dataset.etapa, fase: b.dataset.fase, texto: b.textContent, ...caixa(b) }));
    const linhas = [...document.querySelectorAll('svg.camada-linhas path:not(.trilho-brilho)')].map(p => p.getAttribute('d'));
    return {
      ck: caixa(cartao('CK')), up: caixa(cartao('UP')), pv: caixa(cartao('PV')), fases: Object.fromEntries(['PV', 'CK', 'UP', 'DS'].map(id => [id, cartao(id).dataset.fase])),
      anexos, cartoesDeAnexo: document.querySelectorAll('.cartao-pagina[data-etapa^="OB"], .cartao-pagina[data-etapa^="P"][data-etapa$="S"], .cartao-pagina[data-etapa="PC"]').length,
      linhas, escala: document.querySelector('.palco-funis').getBoundingClientRect().width / document.querySelector('.palco-funis').offsetWidth,
      palco: caixa(document.querySelector('.palco-funis')),
    };
  });
  assert.deepStrictEqual(erros, []);
  assert.strictEqual(r.cartoesDeAnexo, 0, 'bump e pop-up nao viram cartao de pagina');
  const porId = Object.fromEntries(r.anexos.map(a => [a.id, a]));
  assert.deepStrictEqual(Object.keys(porId).sort(), ['OB1', 'OB2', 'OBU', 'PC', 'PS']);
  const dono = { OB1: ['CK', r.ck], OB2: ['CK', r.ck], OBU: ['UP', r.up], PS: ['PV', r.pv], PC: ['PV', r.pv] };
  for (const [id, [idDaEtapa, cx]] of Object.entries(dono)) {
    const a = porId[id];
    assert.strictEqual(a.fase, r.fases[idDaEtapa], `${id} fica na fase de ${idDaEtapa}`);
    if (id === 'PS') assert.ok(a.bottom <= cx.top, 'o pop-up de intencao de saida fica ACIMA da pagina');
    else assert.ok(a.top >= cx.bottom, `${id} fica embaixo de ${idDaEtapa}`);
    if (id === 'PS' || id === 'PC') assert.ok(a.width < cx.width * 0.75, `${id} e mais estreito que a pagina (uma janelinha por cima dela)`);
    assert.ok(a.left >= cx.left - 1 && a.right <= cx.right + 1, `${id} fica na coluna de ${idDaEtapa}`);
    assert.ok(a.height < cx.height, `${id} e menor que o cartao de ${idDaEtapa}`);
  }
  assert.strictEqual(r.fases.UP, 'aumento', 'a pagina do upsell e "Aumento de ticket"');
  assert.ok(porId.OB2.top >= porId.OB1.bottom, 'um bump embaixo do outro, sem se cobrir');
  assert.match(porId.PS.texto, /Pop-up de intenção de saída/); assert.match(porId.PS.texto, /Espere! Leve o curso com 20% de desconto\./);
  assert.match(porId.PS.texto, /Quero o desconto/); assert.match(porId.PS.texto, /ao tentar sair da página/);
  assert.match(porId.PC.texto, /Pop-up de captura/); assert.match(porId.PC.texto, /Nome/); assert.match(porId.PC.texto, /E-mail/);
  assert.match(porId.OB1.texto, /Adicionar/); assert.match(porId.OB1.texto, /R\$ 19/); assert.match(porId.OBU.texto, /Sessão extra/);
  assert.match(porId.OB2.texto, /R\$ 497\/mês/); assert.match(porId.OB2.texto, /Deduzido/);
  // a seta do pop-up de saida comeca na borda direita do proprio pop-up (no mundo: coordenadas da tela / escala)
  const inicioDoPopup = [(porId.PS.right - r.palco.left) / r.escala, (porId.PS.top + porId.PS.height / 2 - r.palco.top) / r.escala];
  const partidas = r.linhas.map(d => d.match(/^M([\d.-]+) ([\d.-]+)/).slice(1).map(Number));
  assert.ok(partidas.some(([x, y]) => Math.abs(x - inicioDoPopup[0]) < 3 && Math.abs(y - inicioDoPopup[1]) < 3), `nenhuma linha parte do pop-up: ${JSON.stringify({ inicioDoPopup, partidas })}`);

  // fecha a gaveta e espera ela sumir de verdade (o clique seguinte nao pode cair na gaveta ainda fechando)
  const fecharGaveta = async () => {
    await pagina.evaluate(() => { document.getElementById('gaveta').open = false; });
    await pagina.waitForFunction(() => !document.getElementById('gaveta').open, null, { timeout: 5000 });
    await pagina.waitForTimeout(450);
  };
  // gaveta dos bumps: clicar em qualquer um abre todos os daquela etapa
  await pagina.click('.item-bump[data-etapa="OB2"] .nome-bump');
  await pagina.waitForFunction(() => document.getElementById('gaveta').open);
  const g = await pagina.evaluate(() => ({
    titulo: document.getElementById('gaveta-titulo').textContent,
    blocos: [...document.querySelectorAll('.bump-na-gaveta')].map(b => b.id + (b.classList.contains('em-foco') ? '*' : '')),
    texto: document.getElementById('gaveta-conteudo').textContent,
    marcados: [...document.querySelectorAll('.item-bump.selecionado')].map(b => b.dataset.etapa),
  }));
  assert.strictEqual(g.titulo, '2 order bumps no mesmo checkout');
  assert.deepStrictEqual(g.blocos, ['gaveta-bump-OB1', 'gaveta-bump-OB2*']);
  assert.match(g.texto, /Leve a planilha que organiza a sua semana\./);
  assert.match(g.texto, /Texto da caixa \(copy\)/);
  assert.match(g.texto, /Planilha pronta, de R\$ 47 por R\$ 19\./);
  assert.deepStrictEqual(g.marcados, ['OB1', 'OB2']);

  // bump numa pagina de upsell: "na mesma página"
  await fecharGaveta();
  await pagina.click('.item-bump[data-etapa="OBU"] .nome-bump');
  await pagina.waitForFunction(() => document.getElementById('gaveta').open && /na mesma página/.test(document.getElementById('gaveta-titulo').textContent));

  // gaveta do pop-up: onde aparece, quando abre, texto, botao e para onde leva
  await fecharGaveta();
  await pagina.click('.item-popup[data-etapa="PS"] .titulo-popup');
  await pagina.waitForFunction(() => document.getElementById('gaveta').open && /Pop-up de saída/.test(document.getElementById('gaveta-titulo').textContent));
  const gp = await pagina.textContent('#gaveta-conteudo');
  for (const trecho of [/Aparece em/, /Página de vendas do curso/, /Quando abre: ao tentar sair da página/, /Espere! Leve o curso com 20% de desconto\./, /Botão: “Quero o desconto”/, /Leva para/, /Página do desconto R\$ 77/]) assert.match(gp, trecho);

  // a pagina lista os pop-ups e o checkout lista os bumps
  await fecharGaveta();
  await pagina.click('.cartao-pagina[data-etapa="PV"]');
  await pagina.waitForFunction(() => document.getElementById('gaveta').open && /Página de vendas do curso/.test(document.getElementById('gaveta-titulo').textContent));
  assert.match(await pagina.textContent('#gaveta-conteudo'), /Pop-ups nesta página \(2\)/);
  await fecharGaveta();
  await pagina.click('.cartao-pagina[data-etapa="CK"]');
  await pagina.waitForFunction(() => document.getElementById('gaveta').open && /Checkout do curso/.test(document.getElementById('gaveta-titulo').textContent));
  assert.match(await pagina.textContent('#gaveta-conteudo'), /Order bumps no mesmo checkout \(2\)/);
  await pagina.close();
});
