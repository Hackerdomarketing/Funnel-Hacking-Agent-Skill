// Correcoes da revisao final do quadro infinito: barra do Windows sem extensao, prints da etapa por nome curto,
// numero de pixel/GTM pelo nome do campo, raiz da lista em "Casos com Hacking Etico Feito", endereco da internet em campo
// de midia, valores escapados no motor, atalhos que saem da pasta, miniatura com a extensao no nome, tema da lista
// marcado, instaladores sem scripts/quadro/dev e o aviso honesto do Playwright.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..', '..');
const MOTOR = path.join(RAIZ, 'assets', 'quadro-infinito', 'motor');
const { adaptarFicha, nomeDaMiniatura, semIdsDeRastreio, semIdsDeRastreioEmTudo } = require(path.join(MOTOR, 'adaptador.js'));
const { lerFicha } = require('../../scripts/quadro/ler-ficha.js');
const { conferirFicha } = require('../../scripts/quadro/conferir-ficha.js');
const { dentroDaPastaMae } = require('../../scripts/quadro/caminhos.js');
const { montarQuadro, raizPadrao } = require('../../scripts/quadro/montar-quadro.js');
const { lerTemaDoQuadro, PASTA_DOS_CASOS_FEITOS } = require('../../scripts/quadro/montar-lista-de-casos.js');

const FIXTURE = path.join(__dirname, 'fixtures', 'caso-minimo');
const pastas = [];
const pastaTemporaria = () => { const p = fs.mkdtempSync(path.join(os.tmpdir(), 'revisao-final-')); pastas.push(p); return p; };
test.afterEach(() => { while (pastas.length) fs.rmSync(pastas.pop(), { recursive: true, force: true }); });
const juntar = (l) => l.join('\n');
const escrever = (base, relativo, conteudo = 'x') => {
  const alvo = path.join(base, ...relativo.split('/'));
  fs.mkdirSync(path.dirname(alvo), { recursive: true });
  fs.writeFileSync(alvo, conteudo);
};

// ---------- 1. barra do Windows sem extensao ----------
test('1. "criativos-anuncios\\\\video-01" (sem extensao) vira criativos-anuncios/video-01.mp4 no motor e na leitura', () => {
  const r = adaptarFicha({ ficha: { anuncios: { criativos: [{ arquivo: 'criativos-anuncios\\video-01' }] }, vsls: { lista: [{ arquivo: 'vsls-capturados\\vsl-a' }] } } });
  assert.strictEqual(r.MATERIAL_EXTRA.criativos[0].midia.src, 'criativos-anuncios/video-01.mp4');
  assert.strictEqual(r.MATERIAL_EXTRA.vsls[0].midia.src, 'vsls-capturados/vsl-a.mp4');
  assert.strictEqual(r.MIDIAS.print('objetivo-4-funis\\screenshots\\a').src, 'objetivo-4-funis/screenshots/a.png');

  const caso = pastaTemporaria();
  escrever(caso, 'quadro/anuncios.json', JSON.stringify({ criativos: [{ arquivo: 'criativos-anuncios\\video-01', gancho: 'Use A\\B' }] }));
  const { ficha } = lerFicha(caso);
  assert.strictEqual(ficha.anuncios.criativos[0].arquivo, 'criativos-anuncios/video-01');
  assert.strictEqual(ficha.anuncios.criativos[0].gancho, 'Use A\\B', 'texto comum continua intacto');
});

// ---------- 2. prints da etapa por nome curto ----------
test('2. funil.etapas[].imagens[] com nome curto e conferido como o motor resolve (pasta dos prints + .png)', () => {
  const caso = pastaTemporaria();
  escrever(caso, 'objetivo-4-funis/screenshots/capa.png');
  const ok = { funil: { etapas: [{ id: 'LP01', imagens: ['capa', 'objetivo-4-funis/screenshots/capa'] }] } };
  assert.deepStrictEqual(conferirFicha(ok, caso).erros, []);
  const faltando = { funil: { etapas: [{ id: 'LP01', imagens: ['sumiu'] }] } };
  assert.match(juntar(conferirFicha(faltando, caso).erros), /funil\.json: etapas\[0\]\.imagens\[0\].*objetivo-4-funis\/screenshots\/sumiu\.png.*não existe/);
  const comOriginais = { caso: { caminhos: { originais: 'prints/' } }, funil: { etapas: [{ id: 'LP01', imagens: ['outra'] }] } };
  assert.match(juntar(conferirFicha(comOriginais, caso).erros), /prints\/outra\.png/);
});

// ---------- 3. pixel/GTM pelo nome do campo ----------
const errosDeNumero = (ficha) => conferirFicha(ficha, FIXTURE).erros.filter((e) => /número do (pixel|GTM)/.test(e));
test('3. campo chamado pixel/fbq/gtm com numero de 12 a 17 digitos (texto ou numero) e erro', () => {
  assert.strictEqual(errosDeNumero({ caso: { rastreio: { pixelId: '1400595315390784' } } }).length, 1);
  assert.strictEqual(errosDeNumero({ caso: { rastreio: { idDoPixel: 1400595315390784 } } }).length, 1);
  assert.strictEqual(errosDeNumero({ caso: { rastreio: { fbq: ['249123456789012'] } } }).length, 1);
  assert.strictEqual(errosDeNumero({ caso: { rastreio: { gtm: 'GTM-AB12CD' } } }).length, 1);
  assert.strictEqual(errosDeNumero({ caso: { observacao: '1400595315390784 é o pixel da página' } }).length, 1, 'numero ANTES da palavra pixel');
});

test('3. presenca do pixel, precos, datas, duracoes e caminhos de arquivo nao sao erro nem sao mexidos', () => {
  const ficha = {
    caso: { rastreio: { pixel: 'sim', gtm: true, temPixel: true }, pesquisadoEm: '2026-12-02' },
    anuncios: { resumo: { total: 3, ativos: 2, parados: 1 }, criativos: [{ numero: '01', arquivo: 'criativos-anuncios/2026-12-02-video', preco: 'R$ 1.997,00', video: { segundos: 875.4 } }] },
  };
  assert.deepStrictEqual(errosDeNumero(ficha), []);
  assert.deepStrictEqual(semIdsDeRastreioEmTudo(ficha), ficha);
});

test('3. semIdsDeRastreioEmTudo apaga o numero pelo nome do campo; semIdsDeRastreio pega o numero antes da palavra', () => {
  const limpo = semIdsDeRastreioEmTudo({ rastreio: { pixelId: 1400595315390784, idDoPixel: '1400595315390784', gtm: 'GTM-AB12CD', lista: { fbq: ['249123456789012'] } } });
  assert.strictEqual(limpo.rastreio.pixelId, '(nº omitido)');
  assert.strictEqual(limpo.rastreio.idDoPixel, '(nº omitido)');
  assert.doesNotMatch(JSON.stringify(limpo), /\d{12,17}|GTM-AB12CD/);
  assert.strictEqual(semIdsDeRastreio('1400595315390784 é o pixel da página'), '(nº omitido) é o pixel da página');
  assert.strictEqual(semIdsDeRastreio('anúncio 1476103957980181 no ar'), 'anúncio 1476103957980181 no ar');
});

// ---------- 4. raiz da lista ----------
test('4. caso dentro de "Casos com Hacking Etico Feito/": a lista vai para a funnel-hacking/ (uma acima)', async () => {
  const raiz = path.join(pastaTemporaria(), 'funnel-hacking');
  const caso = path.join(raiz, PASTA_DOS_CASOS_FEITOS, 'caso-feito');
  fs.mkdirSync(path.dirname(caso), { recursive: true });
  fs.cpSync(FIXTURE, caso, { recursive: true });
  assert.strictEqual(raizPadrao(caso), raiz);
  assert.strictEqual(raizPadrao(path.join(raiz, 'caso-solto')), raiz);
  const { erros } = await montarQuadro({ caso });
  assert.deepStrictEqual(erros, []);
  assert.ok(fs.existsSync(path.join(raiz, 'CASOS-HACKEADOS.html')), 'lista na funnel-hacking/');
  assert.ok(!fs.existsSync(path.join(raiz, PASTA_DOS_CASOS_FEITOS, 'CASOS-HACKEADOS.html')), 'lista nao vai para dentro da pasta dos casos feitos');
});

test('4. SKILL.md: o comando do Passo 5 monta o caso da pasta fixa, sem --raiz (a lista fica nela sozinha)', () => {
  const skill = fs.readFileSync(path.join(RAIZ, 'SKILL.md'), 'utf8');
  const passo5 = skill.slice(skill.indexOf('### Passo 5'), skill.indexOf('## OBJETIVO 1'));
  assert.match(passo5, /montar-quadro\.js --caso "\[pasta-do-funnel-hacking\]\/\[nome-do-alvo\]"\n/);
  assert.ok(passo5.includes('`--raiz <pasta>` so para caso guardado fora dela'));
});

// ---------- 6. endereco da internet em campo de midia ----------
test('6. endereco da internet em campo de midia e erro; link de texto (destino/url) continua permitido', async () => {
  const ficha = {
    caso: { link: 'https://example.com/pagina' },
    funil: { etapas: [{ id: 'LP01', url: 'https://example.com/lp', imagens: ['https://example.com/print.png'] }] },
    anuncios: { criativos: [{ imagem: 'https://example.com/a.jpg', destino: 'https://example.com/destino' }] },
    pontas: { lista: [{ nome: 'x', poster: 'http://example.com/p.png' }] },
  };
  const erros = conferirFicha(ficha, FIXTURE).erros;
  const daInternet = erros.filter((e) => /o quadro abre sem internet: use o arquivo salvo/i.test(e));
  assert.strictEqual(daInternet.length, 3, juntar(erros));
  assert.ok(!erros.some((e) => /destino|\.url|link/.test(e)), juntar(erros));

  const caso = path.join(pastaTemporaria(), 'caso');
  fs.cpSync(FIXTURE, caso, { recursive: true });
  escrever(caso, 'quadro/anuncios.json', JSON.stringify({ criativos: [{ imagem: 'https://example.com/a.jpg' }] }));
  const r = await montarQuadro({ caso, atualizarLista: false });
  assert.ok(r.erros.some((e) => /sem internet/.test(e)));
  assert.ok(!fs.existsSync(r.arquivo), 'nada embutido: o quadro nao e gravado');
});

// ---------- 7. valores da ficha escapados no motor ----------
test('7. id de etapa com aspas e contagem em texto sao recusados pelo conferidor', () => {
  const erros = conferirFicha({
    funil: { etapas: [{ id: 'LP"01' }, { id: 'CK 02' }, { id: 'OK-03' }] },
    anuncios: { resumo: { total: '3<b>', textos: [['2', 'x']] }, criativos: [{ ativos: 'um' }] },
    concorrentes: { escalados: { lista: [{ quem: 'A', anuncios: '9' }] } },
  }, FIXTURE).erros;
  assert.match(juntar(erros), /etapas\[0\]\.id "LP"01"/);
  assert.match(juntar(erros), /etapas\[1\]\.id "CK 02"/);
  assert.doesNotMatch(juntar(erros), /OK-03/);
  for (const campo of ['resumo.total', 'resumo.textos\\[0\\]\\[0\\]', 'criativos\\[0\\]\\.ativos', 'escalados\\.lista\\[0\\]\\.anuncios']) {
    assert.match(juntar(erros), new RegExp(`${campo}.*precisa ser um número`), campo);
  }
});

test('7. quadro.js escapa ids e contagens que vem da ficha; sem o tipo de nota "Modelável"', () => {
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  assert.deepStrictEqual(js.match(/data-(?:etapa|ir-para|fase|marca-id|ir-regiao)="[^"]*\$\{(?!esc\(|attr\()[^"]*"/g), null);
  for (const trecho of ['${esc(antigos.join(', '${esc(A.textos[0][0])}', '<b>${esc(n)}</b>', '${esc(dupla.anuncios)}']) assert.ok(js.includes(trecho), trecho);
  assert.ok(!/modelavel\s*:|Modelável/.test(js));
});

// ---------- 8. atalhos que saem da pasta ----------
test('8. atalho (link simbolico) dentro do caso que aponta para fora da funnel-hacking/ e recusado', (t) => {
  const tmp = pastaTemporaria();
  const caso = path.join(tmp, 'funnel-hacking', 'caso');
  const fora = path.join(tmp, 'fora');
  fs.mkdirSync(caso, { recursive: true });
  escrever(fora, 'segredo.png');
  try {
    fs.symlinkSync(fora, path.join(caso, 'atalho'), 'dir');
  } catch (erro) {
    return t.skip(`este sistema nao deixa criar atalho (${erro.code})`);
  }
  assert.strictEqual(dentroDaPastaMae(caso, path.join(caso, 'atalho', 'segredo.png')), false);
  assert.strictEqual(dentroDaPastaMae(caso, path.join(caso, 'quadro', 'miniaturas', 'ainda-nao-existe.jpg')), true);
  escrever(caso, 'quadro/anuncios.json', JSON.stringify({ criativos: [{ imagem: 'atalho/segredo.png' }] }));
  assert.match(juntar(conferirFicha(lerFicha(caso).ficha, caso).erros), /atalho\/segredo\.png.*atalho que leva para fora/);
});

// ---------- 9. miniatura com a extensao no nome ----------
test('9. x.png e x.mp4 na mesma pasta tem miniaturas diferentes', () => {
  assert.strictEqual(nomeDaMiniatura('a/x.png'), 'a--x--png.jpg');
  assert.strictEqual(nomeDaMiniatura('a/x.mp4'), 'a--x--mp4.jpg');
  assert.strictEqual(nomeDaMiniatura('a\\x.mp4'), 'a--x--mp4.jpg');
});

// ---------- 11. tema da lista por marcador ----------
test('11. tema da lista sai dos trechos marcados no quadro.css (nao depende do comentario do menu lateral)', () => {
  const tema = lerTemaDoQuadro();
  assert.match(tema, /--wa-color-brand-50/);
  assert.match(tema, /ALINHAMENTO DA TECLA 3D/);
  assert.match(tema, /^\.logo-hackers\{/m);
  assert.doesNotMatch(tema, /Menu lateral/);
  const falso = 'a{}\n/* == TEMA (lista de casos) == */\n.um{}\n/* == FIM TEMA == */\nb{}\n/* == TEMA (lista de casos) == */\n.dois{}\n/* == FIM TEMA == */\n';
  assert.strictEqual(lerTemaDoQuadro(falso), '.um{}\n.dois{}');
  assert.throws(() => lerTemaDoQuadro('sem marcador'), /TEMA/);
  const html = fs.readFileSync(path.join(MOTOR, 'quadro-infinito.html'), 'utf8');
  assert.match(html, /Archivo, Work Sans, Oswald, Covered By Your Grace, Architects Daughter e Nothing You Could Do/);
  assert.doesNotMatch(html, /menu lateral no slot/);
});

// ---------- 12. SKILL.md: verificacao da instalacao e Passo 0 ----------
test('12. SKILL.md define [base-da-skill], confere o montador e da o comando de Mac e Windows; Passo 0 acha a pasta fixa', () => {
  const skill = fs.readFileSync(path.join(RAIZ, 'SKILL.md'), 'utf8');
  const verificacao = skill.slice(0, skill.indexOf('# Funnel Hacking —'));
  assert.ok(verificacao.includes('`[base-da-skill]` ='), 'define [base-da-skill]');
  assert.ok(skill.indexOf('`[base-da-skill]` =') < skill.indexOf('node [base-da-skill]'), 'definido antes do primeiro uso');
  assert.ok(verificacao.includes('[base-da-skill]/scripts/quadro/montar-quadro.js'));
  assert.match(verificacao, /install\.sh \| bash/);
  assert.match(verificacao, /irm https:\/\/raw\.githubusercontent\.com\/Hackerdomarketing\/Funnel-Hacking-Agent-Skill\/main\/install\.ps1 \| iex/);
  const passo0 = skill.slice(skill.indexOf('### Passo 0'), skill.indexOf('### Passo 1'));
  assert.ok(passo0.includes('node [base-da-skill]/scripts/quadro/pasta-do-funnel-hacking.js'), 'Passo 0 roda o achador da pasta fixa');
  assert.ok(passo0.includes('[pasta-do-funnel-hacking]/[nome-do-alvo]/'), 'toda pesquisa vai para a pasta fixa');
  assert.match(passo0, /vazia \(primeira pesquisa\), pular o resto deste passo em silencio/);
  assert.ok(!/casos-sem-quadro\.js[^\n]*--raiz/.test(passo0), 'a varredura nao precisa de --raiz');
  // nenhuma regra manda salvar em funnel-hacking/ relativo ao projeto (o exemplo dentro de assets/ pode)
  const relativos = skill.split('\n').filter((l) => /(^|[^/\w-])funnel-hacking\//.test(l.replace(/assets\/quadro-infinito\/exemplo\/funnel-hacking\//g, '')));
  assert.deepStrictEqual(relativos, []);
});

// ---------- 13. sem "barra lateral", pixel so presenca, sem sugerir copiar/modelar ----------
test('13. textos entregues: gaveta lateral, pixel so presenca, nenhuma sugestao de copiar/modelar', () => {
  const skill = fs.readFileSync(path.join(RAIZ, 'SKILL.md'), 'utf8');
  assert.ok(!skill.includes('barra lateral'));
  const metodologia = fs.readFileSync(path.join(RAIZ, 'references', 'metodologia-completa.md'), 'utf8');
  assert.ok(!/pixels compartilhados/.test(metodologia));
  assert.ok(!/Busca reversa por tecnologia, pixel/.test(metodologia));
  assert.ok(!/pode ser (modelada|MODELADA)|Criar SUA versao|PRINCIPIO FUNDAMENTAL: Modelar/.test(metodologia));
  // toda mencao a copiar/modelar no que e entregue tem de ser proibicao ("nunca", "nao", "sem", "proibid")
  const arquivos = ['SKILL.md', 'README.md', 'references/metodologia-completa.md', 'references/quadro-infinito.md',
    'references/ficha-hackeando-o-produto.md', 'references/fallbacks-e-falhas.md', 'assets/quadro-infinito/marcas/REGRAS-DAS-MARCAS.md'];
  const suspeitas = [];
  for (const a of arquivos) {
    fs.readFileSync(path.join(RAIZ, ...a.split('/')), 'utf8').split('\n').forEach((linha, i) => {
      if (/\bmodel(ar|e|em|ada|ado|avel|ável|ando)\b/i.test(linha) && !/nunca|n[aã]o|nenhuma|sem |proib|recusa|confere|palavras de comando|sugere o que fazer|textos com/i.test(linha)) suspeitas.push(`${a}:${i + 1}`);
    });
  }
  assert.deepStrictEqual(suspeitas, []);
});

// ---------- 14/15. instaladores ----------
for (const nome of ['install.sh', 'install.ps1']) {
  const texto = fs.readFileSync(path.join(RAIZ, nome), 'utf8');
  test(`14. ${nome}: "Playwright disponível" so quando deu certo; senao o aviso de que o painel funciona mesmo assim`, () => {
    assert.match(texto, /PLAYWRIGHT_OK/);
    assert.match(texto, /miniaturas por imagem ficam sem Playwright . o painel funciona mesmo assim/);
    const ok = texto.indexOf('Playwright dispon'), condicao = texto.lastIndexOf('PLAYWRIGHT_OK', ok);
    assert.ok(condicao > 0 && condicao < ok, 'a mensagem de sucesso depende do resultado');
  });
  test(`15. ${nome}: nao leva scripts/quadro/dev/`, () => {
    assert.ok(/scripts[\\/]+quadro[\\/]+dev/.test(texto));
    const remove = texto.search(/(rm -rf|Remove-Item)[^\n]*(dev"|\$PASTA_DEV)/);
    const copia = texto.search(/Pastas do painel: trocadas inteiras/);
    assert.ok(remove > 0 && remove < copia, 'tira a pasta dev antes de copiar');
  });
}

test('15. empacotar-web-awesome.js pede --origem e --node-modules (nenhum caminho pessoal escrito)', () => {
  const dev = fs.readFileSync(path.join(RAIZ, 'scripts', 'quadro', 'dev', 'empacotar-web-awesome.js'), 'utf8');
  assert.ok(dev.includes("'--origem'") && dev.includes("'--node-modules'"));
  assert.doesNotMatch(dev, /homedir|tarefas-pessoais|ferramentas', 'web-awesome/);
});

// ---------- 5. painel antigo fora do pacote ----------
test('5. painel antigo fora do pacote: sem sync-master-panel, sem painel-funnel-hacking.html, package.json limpo', () => {
  assert.ok(!fs.existsSync(path.join(RAIZ, 'scripts', 'sync-master-panel.js')));
  assert.ok(!fs.existsSync(path.join(RAIZ, 'assets', 'painel-funnel-hacking.html')));
  const pacote = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  assert.strictEqual(pacote.main, undefined);
  assert.strictEqual((pacote.scripts || {})['sync-panel'], undefined);
  assert.doesNotMatch(JSON.stringify(pacote), /painel.mestre/i);
  for (const a of ['install.sh', 'install.ps1', 'SKILL.md', 'README.md']) {
    assert.doesNotMatch(fs.readFileSync(path.join(RAIZ, a), 'utf8'), /sync-master-panel|painel-funnel-hacking\.html|sync-panel/, a);
  }
  const ignorados = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8');
  for (const p of ['.playwright-mcp/', '_legado-local/', 'docs/superpowers/']) assert.ok(ignorados.split(/\r?\n/).includes(p), p);
});

// ---------- 16. dominio de exemplo ----------
test('16. testes usam example.com (dominio reservado), nunca exemplo.com', () => {
  const achados = fs.readdirSync(__dirname).filter((n) => n.endsWith('.js') && n !== path.basename(__filename))
    .filter((n) => /exemplo\.com/.test(fs.readFileSync(path.join(__dirname, n), 'utf8')));
  assert.deepStrictEqual(achados, []);
});

// ---------- 15b. empacotador seguro por padrao ----------
const EMPACOTADOR = path.join(RAIZ, 'scripts', 'quadro', 'dev', 'empacotar-web-awesome.js');
const { motorDoRepositorioMaisNovo, ARQUIVOS_DO_MOTOR, ARQUIVOS_DAS_MARCAS } = require(EMPACOTADOR);

// prototipo falso (pecas + marcas) e destino falso, com datas controladas
function prototipoEDestino(segundosDoPrototipo, segundosDoRepositorio) {
  const tmp = pastaTemporaria();
  const pecas = path.join(tmp, 'pecas'), marcas = path.join(tmp, 'marcas'), destino = path.join(tmp, 'destino');
  const gravar = (arquivo, segundos) => { escrever(path.dirname(arquivo), path.basename(arquivo)); fs.utimesSync(arquivo, segundos, segundos); };
  ARQUIVOS_DO_MOTOR.forEach((a) => { gravar(path.join(pecas, a), segundosDoPrototipo); gravar(path.join(destino, 'motor', a), segundosDoRepositorio); });
  ARQUIVOS_DAS_MARCAS.forEach((a) => { gravar(path.join(marcas, a), segundosDoPrototipo); gravar(path.join(destino, 'marcas', a), segundosDoRepositorio); });
  return { pecas, marcas, destino };
}

test('15b. motor do repositorio mais novo que o prototipo e detectado; prototipo mais novo libera a copia', () => {
  const recusa = prototipoEDestino(1000000000, 1700000000);
  assert.strictEqual(motorDoRepositorioMaisNovo(recusa.pecas, recusa.marcas, recusa.destino).length, ARQUIVOS_DO_MOTOR.length + ARQUIVOS_DAS_MARCAS.length);
  const libera = prototipoEDestino(1700000000, 1000000000);
  assert.deepStrictEqual(motorDoRepositorioMaisNovo(libera.pecas, libera.marcas, libera.destino), []);
  fs.rmSync(path.join(libera.pecas, 'quadro.js'));
  assert.strictEqual(motorDoRepositorioMaisNovo(libera.pecas, libera.marcas, libera.destino).length, 1, 'origem que falta tambem recusa');
});

test('15b. CLI: sem a bandeira so empacota a Web Awesome; com a bandeira e o motor do repo mais novo, recusa e nao copia nada', () => {
  const { spawnSync } = require('node:child_process');
  const dev = fs.readFileSync(EMPACOTADOR, 'utf8');
  assert.ok(dev.includes("'--copiar-motor-do-prototipo'"));
  // sem bandeira: --origem nao e pedido (so --node-modules)
  const semNada = spawnSync(process.execPath, [EMPACOTADOR], { encoding: 'utf8', env: Object.assign({}, process.env, { PASTA_PROTOTIPO: '', PASTA_NODE_MODULES: '' }) });
  assert.strictEqual(semNada.status, 2);
  assert.match(semNada.stderr, /--node-modules/);
  assert.doesNotMatch(semNada.stderr, /Informe:[^\n]*--origem/);

  // com bandeira: prototipo falso com tudo antigo -> o motor do repositorio e mais novo -> recusa antes de qualquer copia
  const tmp = pastaTemporaria();
  const pecas = path.join(tmp, 'quadro-infinito-com-material-real', 'fontes-para-editar', 'pecas');
  const marcas = path.join(tmp, 'anotacoes-a-mao');
  for (const [pasta, lista] of [[pecas, ARQUIVOS_DO_MOTOR], [marcas, ARQUIVOS_DAS_MARCAS]]) {
    lista.forEach((a) => { escrever(pasta, a, 'PROTOTIPO VELHO'); fs.utimesSync(path.join(pasta, a), 1000000000, 1000000000); });
  }
  const motor = path.join(MOTOR, 'quadro.js');
  const antes = fs.readFileSync(motor, 'utf8');
  const r = spawnSync(process.execPath, [EMPACOTADOR, '--copiar-motor-do-prototipo', '--origem', tmp, '--node-modules', path.join(tmp, 'nao-usado')], { encoding: 'utf8' });
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /RECUSADO.*MAIS NOVOS/);
  assert.match(r.stderr, /Nada foi copiado/);
  assert.strictEqual(fs.readFileSync(motor, 'utf8'), antes, 'o motor do repositorio continua igual');
});

// ---------- 17. limpeza de miniaturas que sobraram ----------
const { spawnSync: rodar } = require('node:child_process');
const { tamanhoDaImagem } = require('../../scripts/quadro/medir-midias.js');
const { gerarMiniaturas } = require('../../scripts/quadro/miniaturas.js');
const temFfmpeg = rodar('ffmpeg', ['-version']).status === 0;

// video H.264 de verdade (decodificavel), gerado pelo ffmpeg; false se o ffmpeg nao tiver libx264
function videoH264(destino, tamanho = '320x180') {
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  return rodar('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `testsrc=size=${tamanho}:rate=10:duration=3`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', destino]).status === 0;
}

// caso-minimo com video de verdade + sobras na pasta de miniaturas + coisas que nunca podem ser apagadas
function casoComMiniaturas(t) {
  if (!temFfmpeg) { t.skip('sem ffmpeg'); return null; }
  const raiz = path.join(pastaTemporaria(), 'funnel-hacking');
  const caso = path.join(raiz, 'caso');
  fs.cpSync(FIXTURE, caso, { recursive: true });
  if (!videoH264(path.join(caso, 'criativos-anuncios', 'video-01.mp4'))) { t.skip('ffmpeg sem libx264'); return null; }
  const pasta = path.join(caso, 'quadro', 'miniaturas');
  fs.mkdirSync(pasta, { recursive: true });
  for (const nome of ['velha--png.jpg', 'outra-velha.png', '.refazendo-99999-de-outra-montagem.jpg']) fs.writeFileSync(path.join(pasta, nome), 'x');
  fs.writeFileSync(path.join(pasta, 'anotacao.txt'), 'nao e miniatura');
  escrever(pasta, 'subpasta/dentro.jpg');
  fs.writeFileSync(path.join(caso, 'quadro', 'fora.jpg'), 'x');
  return { raiz, caso, pasta };
}
const miniaturaDoVideo = nomeDaMiniatura('criativos-anuncios/video-01.mp4');

test('17. build com sucesso: miniatura do video existe apos 2 montagens; sobra apagada; o resto intacto', async (t) => {
  const preparado = casoComMiniaturas(t);
  if (!preparado) return;
  const { caso, pasta } = preparado;
  for (let vez = 1; vez <= 2; vez++) {
    const { erros } = await montarQuadro({ caso, atualizarLista: false });
    assert.deepStrictEqual(erros, []);
    assert.ok(fs.existsSync(path.join(pasta, miniaturaDoVideo)), `montagem ${vez}: miniatura do video sumiu`);
    assert.ok(fs.statSync(path.join(pasta, miniaturaDoVideo)).size > 100, 'miniatura de verdade (jpeg), nao placeholder');
  }
  const sobrou = fs.readdirSync(pasta);
  assert.ok(!sobrou.includes('velha--png.jpg') && !sobrou.includes('outra-velha.png'), sobrou.join(', '));
  assert.ok(sobrou.includes('.refazendo-99999-de-outra-montagem.jpg'), 'temporario de outra montagem fica');
  assert.ok(sobrou.includes('anotacao.txt') && fs.existsSync(path.join(pasta, 'subpasta', 'dentro.jpg')), 'so .jpg/.png soltos');
  assert.ok(fs.existsSync(path.join(caso, 'quadro', 'fora.jpg')), 'fora da pasta de miniaturas nada muda');
});

test('17. arquivo da pasta citado pela ficha (produto) e miniatura de midia sem miniatura possivel nao sao apagados', async (t) => {
  const preparado = casoComMiniaturas(t);
  if (!preparado) return;
  const { caso, pasta } = preparado;
  fs.writeFileSync(path.join(pasta, 'meu-print.png'), 'x');
  // .svg nao vira miniatura (extensao fora da regra): a miniatura que ja estava la e guardada
  escrever(caso, 'objetivo-4-funis/screenshots/logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
  const daSvg = nomeDaMiniatura('objetivo-4-funis/screenshots/logo.svg');
  fs.writeFileSync(path.join(pasta, daSvg), 'x');
  fs.writeFileSync(path.join(caso, 'quadro', 'produtos.json'), JSON.stringify({ lista: [{ produto: 'P', respostas: { provas: { valor: 'print', imagens: ['quadro/miniaturas/meu-print.png'] } } }] }));
  fs.writeFileSync(path.join(caso, 'quadro', 'prints.json'), JSON.stringify({ porGrupo: { g: [{ arquivo: 'objetivo-4-funis/screenshots/logo.svg' }] } }));
  assert.deepStrictEqual((await montarQuadro({ caso, atualizarLista: false })).erros, []);
  assert.ok(fs.existsSync(path.join(pasta, 'meu-print.png')), 'citado pela ficha fica');
  assert.ok(fs.existsSync(path.join(pasta, daSvg)), 'miniatura de midia sem miniatura possivel fica');
  assert.ok(!fs.existsSync(path.join(pasta, 'velha--png.jpg')), 'a sobra de verdade sai');
});

test('17. original que sumiu: a miniatura dele conta como usada (prepararMiniaturas)', async () => {
  const { prepararMiniaturas } = require('../../scripts/quadro/montar-quadro.js');
  const caso = path.join(pastaTemporaria(), 'funnel-hacking', 'caso');
  fs.mkdirSync(caso, { recursive: true });
  const src = 'objetivo-4-funis/screenshots/sumiu.png';
  const { usadas } = await prepararMiniaturas(caso, [{ src, tipo: 'imagem' }], 'quadro/miniaturas/');
  assert.ok(usadas.has(nomeDaMiniatura(src)));
});

test('17. caminhos.miniaturas proprio do caso: a pasta quadro/miniaturas/ nao e limpa', async (t) => {
  const preparado = casoComMiniaturas(t);
  if (!preparado) return;
  const { caso, pasta } = preparado;
  const casoJson = path.join(caso, 'quadro', 'caso.json');
  const dados = JSON.parse(fs.readFileSync(casoJson, 'utf8'));
  dados.caminhos = Object.assign({}, dados.caminhos, { miniaturas: 'minhas-miniaturas/' });
  fs.writeFileSync(casoJson, JSON.stringify(dados));
  assert.deepStrictEqual((await montarQuadro({ caso, atualizarLista: false })).erros, []);
  assert.ok(fs.existsSync(path.join(pasta, 'velha--png.jpg')) && fs.existsSync(path.join(pasta, 'outra-velha.png')));
});

test('17. build com erro na ficha nao apaga nada', async (t) => {
  const preparado = casoComMiniaturas(t);
  if (!preparado) return;
  const { caso, pasta } = preparado;
  fs.writeFileSync(path.join(caso, 'quadro', 'anuncios.json'), JSON.stringify({ criativos: [{ imagem: 'sumiu/x.png' }] }));
  assert.ok((await montarQuadro({ caso, atualizarLista: false })).erros.length > 0);
  assert.ok(fs.existsSync(path.join(pasta, 'velha--png.jpg')) && fs.existsSync(path.join(pasta, 'outra-velha.png')));
});

test('17. quadro/miniaturas que e atalho para a pasta de OUTRO caso: nada e apagado la', async (t) => {
  const preparado = casoComMiniaturas(t);
  if (!preparado) return;
  const { raiz, caso, pasta } = preparado;
  const doOutro = path.join(raiz, 'outro-caso', 'quadro', 'miniaturas');
  fs.mkdirSync(doOutro, { recursive: true });
  fs.writeFileSync(path.join(doOutro, 'do-outro-caso.jpg'), 'x');
  fs.rmSync(pasta, { recursive: true, force: true });
  try { fs.symlinkSync(doOutro, pasta, 'dir'); } catch (erro) { return t.skip(`sem atalho neste sistema (${erro.code})`); }
  assert.deepStrictEqual((await montarQuadro({ caso, atualizarLista: false })).erros, []);
  assert.ok(fs.existsSync(path.join(doOutro, 'do-outro-caso.jpg')), 'a pasta do outro caso nao foi limpa');
});

// ---------- 17b. a limpeza direto: original sumido e arquivo citado contam como usados ----------
test('17b. limparMiniaturasSobrando apaga so o que nao esta em "usadas" e recusa pasta de atalho', (t) => {
  const { limparMiniaturasSobrando } = require('../../scripts/quadro/montar-quadro.js');
  const caso = path.join(pastaTemporaria(), 'funnel-hacking', 'caso');
  const pasta = path.join(caso, 'quadro', 'miniaturas');
  fs.mkdirSync(pasta, { recursive: true });
  for (const n of ['usada.jpg', 'sobra.jpg', '.refazendo-1-x.jpg']) fs.writeFileSync(path.join(pasta, n), 'x');
  assert.deepStrictEqual(limparMiniaturasSobrando(caso, new Set(['usada.jpg']), 'quadro/miniaturas/'), ['sobra.jpg']);
  assert.deepStrictEqual(limparMiniaturasSobrando(caso, new Set(), 'outra/'), []);
  const outro = path.join(caso, '..', 'outro', 'quadro');
  fs.mkdirSync(outro, { recursive: true });
  fs.writeFileSync(path.join(outro, 'x.jpg'), 'x');
  const casoComAtalho = path.join(caso, '..', 'caso-atalho');
  fs.mkdirSync(casoComAtalho);
  try { fs.symlinkSync(outro, path.join(casoComAtalho, 'quadro'), 'dir'); } catch (erro) { return t.skip(`sem atalho (${erro.code})`); }
  assert.deepStrictEqual(limparMiniaturasSobrando(casoComAtalho, new Set(), 'quadro/miniaturas/'), []);
});

// ---------- 6 (canvas). caminho do Playwright para video: tamanho da miniatura ----------
test('miniatura de video pelo Playwright: 320x180 vira 480x270 (mesma proporcao)', async (t) => {
  if (!temFfmpeg) return t.skip('sem ffmpeg para criar o video');
  const pasta = pastaTemporaria();
  const origem = path.join(pasta, 'v.webm');
  if (rodar('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=10:duration=3', '-c:v', 'libvpx', origem]).status !== 0) return t.skip('ffmpeg sem libvpx');
  const destino = path.join(pasta, 'mini.jpg');
  // ffmpeg "ausente": forca o caminho do Playwright (canvas)
  const r = await gerarMiniaturas([{ origem, destino, tipo: 'video', segundo: 1 }], { ffmpeg: 'ffmpeg-que-nao-existe', pastaTemporariaBase: pasta });
  if (r.motivo === 'sem playwright' || r.motivo === 'sem navegador') return t.skip(r.motivo);
  assert.strictEqual(r.gerou, 1, JSON.stringify(r));
  assert.deepStrictEqual(tamanhoDaImagem(destino), [480, 270]);
});

test('metodologia sem "boa o suficiente para ser copiada"; scripts de pesquisa usam example.com', () => {
  assert.doesNotMatch(fs.readFileSync(path.join(RAIZ, 'references', 'metodologia-completa.md'), 'utf8'), /para ser copiada/);
  for (const a of ['google-dork-funnel.sh', 'download-vsl.sh', 'screenshot-page.js', 'funnel-crawler.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(RAIZ, 'scripts', a), 'utf8'), /exemplo\.com/, a);
  }
});
