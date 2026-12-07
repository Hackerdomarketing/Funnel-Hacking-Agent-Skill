// Testa a lista de casos (CASOS-HACKEADOS.html) montada a partir das pastas do funnel-hacking.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { montarListaDeCasos, limparEmpresa, pareceDominio } = require('../../scripts/quadro/montar-lista-de-casos');
const embutir = require('../../scripts/quadro/embutir');

function criarRaiz() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'lista-de-casos-'));
}
function escrever(raiz, relativo, conteudo) {
  const alvo = path.join(raiz, ...relativo.split('/'));
  fs.mkdirSync(path.dirname(alvo), { recursive: true });
  fs.writeFileSync(alvo, conteudo);
}
function lerCasosDoHtml(arquivo) {
  const html = fs.readFileSync(arquivo, 'utf8');
  const inicio = html.indexOf('const CASOS = ') + 'const CASOS = '.length;
  const fim = html.indexOf(';\nconst GERADO_EM', inicio);
  return { html, casos: JSON.parse(html.slice(inicio, fim)) };
}

// Raiz do teste do brief: caso A (quadro + pontas.json citando ../b), pasta b (_estado.md), caso C (so painel antigo)
function montarRaizDoBrief() {
  const raiz = criarRaiz();
  escrever(raiz, 'a/_estado.md', 'Alvo: Alfa Alvo (site)\nNicho: consorcio\n[2026-11-20 10:00] comecou\n[2026-12-01 09:00] terminou\n');
  escrever(raiz, 'a/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'Pessoa Alfa', empresa: 'Empresa Alfa', nicho: 'Relacionamento' } }));
  escrever(raiz, 'a/quadro/pontas.json', JSON.stringify({ lista: [{ nome: 'Beta', pasta: '../b' }] }));
  escrever(raiz, 'a/QUADRO-INFINITO-A.html', '<html></html>');
  escrever(raiz, 'a/objetivo-4-funis/screenshots/p1.png', 'x');
  escrever(raiz, 'a/objetivo-4-funis/screenshots/p2.jpg', 'x');
  escrever(raiz, 'a/vsls-capturados/v1.mp4', 'x');
  escrever(raiz, 'a/criativos-anuncios/c1.mp4', 'x');
  escrever(raiz, 'a/criativos-anuncios/c2.mp4', 'x');
  escrever(raiz, 'b/_estado.md', 'Alvo: Beta\n[2026-10-01 10:00] x\n');
  escrever(raiz, 'c/_estado.md', 'Alvo: Caso Antigo\nNicho: emagrecimento\n[2026-09-05 10:00] x\n');
  escrever(raiz, 'c/painel-x.html', '<html></html>');
  return raiz;
}

test('lista tem A e C, esconde b (citada no pontas.json de A) e mostra "1 ponta"', () => {
  const raiz = montarRaizDoBrief();
  try {
    const resultado = montarListaDeCasos(raiz);
    assert.strictEqual(resultado.arquivo, path.join(raiz, 'CASOS-HACKEADOS.html'));
    assert.strictEqual(resultado.casos, 2);
    assert.deepStrictEqual(resultado.escondidas, ['b']);
    const { casos } = lerCasosDoHtml(resultado.arquivo);
    assert.deepStrictEqual(casos.map((c) => c.id), ['a', 'c']);
    const a = casos[0];
    assert.ok(a.numeros.some(([v, r]) => v === '1' && r === 'ponta'), JSON.stringify(a.numeros));
    assert.ok(a.numeros.some(([v, r]) => v === '2' && /prints/.test(r)));
    assert.ok(a.numeros.some(([v, r]) => v === '1' && /VSL/.test(r)));
    assert.ok(a.numeros.some(([v, r]) => v === '2' && /vídeos de anúncio/.test(r)));
    const c = casos[1];
    assert.ok(c.entradas.some((e) => e.rotulo === 'Abrir painel antigo' && e.href === 'c/painel-x.html'), JSON.stringify(c.entradas));
    assert.ok(!c.quadroNovo);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('caso com quadro novo mostra "Abrir quadro", vem primeiro e usa nome/empresa/descricao do caso.json', () => {
  const raiz = montarRaizDoBrief();
  try {
    const { arquivo } = montarListaDeCasos(raiz);
    const { casos } = lerCasosDoHtml(arquivo);
    const a = casos[0];
    assert.strictEqual(a.quadroNovo, true);
    assert.strictEqual(a.nome, 'Pessoa Alfa');
    assert.strictEqual(a.empresa, 'Empresa Alfa');
    assert.strictEqual(a.descricao, 'Relacionamento');
    assert.strictEqual(a.inicio, '2026-11-20');
    assert.strictEqual(a.atualizado, '2026-12-01');
    assert.ok(a.entradas.some((e) => e.rotulo === 'Abrir quadro' && e.href === 'a/QUADRO-INFINITO-A.html'));
    assert.ok(!a.entradas.some((e) => / antigo$/.test(e.rotulo || '')), 'QUADRO-INFINITO nao e quadro antigo');
    // sem caso.json: nome e descricao vem do _estado.md (Alvo: sem os parenteses, Nicho:)
    const c = casos[1];
    assert.strictEqual(c.nome, 'Caso Antigo');
    assert.strictEqual(c.descricao, 'Emagrecimento');
    assert.strictEqual(c.mes, 'setembro de 2026');
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('o HTML e autonomo: sem fetch proprio, sem internet, sem marcador solto, sem caminho do computador', () => {
  const raiz = montarRaizDoBrief();
  try {
    const { arquivo } = montarListaDeCasos(raiz);
    const html = fs.readFileSync(arquivo, 'utf8');
    // a propria Web Awesome tem um fetch( para ler icones; o do motor (casos.js) so pode chamar o ajudante do painel,
    // no mesmo endereco da lista (127.0.0.1), para o "Excluir caso": nada sai para a internet
    const semBiblioteca = html.split(embutir.lerWebAwesomeJs()).join('');
    const chamadas = semBiblioteca.match(/fetch\([^,)]*/g) || [];
    assert.deepStrictEqual(chamadas, ["fetch('/__ajudante/excluir-caso'"], 'fetch( fora da biblioteca: so o do ajudante');
    assert.ok(!html.includes('fonts.googleapis'));
    assert.ok(!/https?:\/\/[^\s"')]*cdn/i.test(html));
    assert.ok(!/<script[^>]*\ssrc=/i.test(html), 'script externo');
    assert.ok(!/\/\*__[A-Z_]+__\*\//.test(html), 'marcador sem preencher');
    assert.ok(!html.includes('/Users/') && !html.includes(raiz));
    assert.ok(html.includes('data:font/woff2;base64,') && html.includes('data:image/png;base64,'));
    assert.ok(html.includes('const ICONES = '));
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('pastas que nao sao caso ficam de fora e Casos com Hacking Etico Feito/* e varrida', () => {
  const raiz = criarRaiz();
  try {
    for (const nome of ['_modelo', '.oculta', 'boards-auto', 'case-data', 'scripts', 'strategy-plans', 'prints-instagram-concorrentes-mobile']) {
      escrever(raiz, `${nome}/_estado.md`, 'Alvo: Nao sou caso\n');
    }
    escrever(raiz, 'sem-marca/leia-me.txt', 'nada');
    escrever(raiz, 'so-quadro/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'So Quadro' } }));
    escrever(raiz, 'Casos com Hacking Etico Feito/Fulana de Tal - Msl/_estado.md', 'Alvo: Fulana\n[2026-05-02 10:00] x\n');
    escrever(raiz, 'Casos com Hacking Etico Feito/Fulana de Tal - Msl/painel-1.html', '<html></html>');
    const resultado = montarListaDeCasos(raiz);
    const { casos } = lerCasosDoHtml(resultado.arquivo);
    assert.deepStrictEqual(casos.map((c) => c.id).sort(), ['Casos com Hacking Etico Feito/Fulana de Tal - Msl', 'so-quadro']);
    const fulana = casos.find((c) => c.nome === 'Fulana');
    // link relativo, com "/" e cada pedaco codificado (espaco e acento nao quebram em file://)
    const painel = fulana.entradas.find((e) => e.rotulo === 'Abrir painel antigo');
    assert.strictEqual(painel.href, 'Casos%20com%20Hacking%20Etico%20Feito/Fulana%20de%20Tal%20-%20Msl/painel-1.html');
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('html cru de pagina salva (pastas brutas) e o quadro novo dentro de quadro/ nao viram painel antigo', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'x/_estado.md', 'Alvo: X\n');
    escrever(raiz, 'x/html-bruto/painel-falso.html', '<html></html>');
    escrever(raiz, 'x/funil-infiltrado/QUADRO-falso.html', '<html></html>');
    escrever(raiz, 'x/objetivo-4-funis/mapa-visual-funil.html', '<html></html>');
    escrever(raiz, 'x/objetivo-4-funis/funil-x.md', '# funil');
    const { arquivo } = montarListaDeCasos(raiz);
    const { casos } = lerCasosDoHtml(arquivo);
    const rotulos = casos[0].entradas.map((e) => e.rotulo);
    assert.deepStrictEqual(rotulos.filter((r) => / antigo$/.test(r || '')), ['Abrir mapa visual antigo']);
    assert.ok(rotulos.includes('Ler o mapa do funil (texto)'));
    assert.ok(rotulos.includes('Abrir a pasta do caso'));
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('ordem: do mais recente ao mais antigo, tenha ou nao quadro novo; datas vazias por ultimo', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'antigo/_estado.md', 'Alvo: Antigo\n[2026-01-01 10:00] x\n');
    escrever(raiz, 'recente/_estado.md', 'Alvo: Recente\n[2026-11-01 10:00] x\n');
    escrever(raiz, 'sem-data/_estado.md', 'Alvo: Sem Data\n');
    for (const id of ['antigo', 'recente', 'sem-data']) escrever(raiz, `${id}/notas.md`, 'x');
    escrever(raiz, 'novo/_estado.md', 'Alvo: Novo\n[2026-02-01 10:00] x\n');
    escrever(raiz, 'novo/QUADRO-INFINITO-NOVO.html', '<html></html>');
    const { arquivo } = montarListaDeCasos(raiz);
    const { casos } = lerCasosDoHtml(arquivo);
    assert.deepStrictEqual(casos.map((c) => c.id), ['recente', 'novo', 'antigo', 'sem-data']);
    assert.strictEqual(casos[3].mes, 'sem data registrada');
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('pontas.json com barra invertida (estilo Windows) tambem esconde a pasta irma', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'mae/_estado.md', 'Alvo: Mae\n');
    escrever(raiz, 'mae/quadro/pontas.json', JSON.stringify({ lista: [{ nome: 'F', pasta: '..\\filha' }, { nome: 'G', pasta: '../nao-existe' }] }));
    escrever(raiz, 'filha/_estado.md', 'Alvo: Filha\n');
    const resultado = montarListaDeCasos(raiz);
    assert.deepStrictEqual(resultado.escondidas, ['filha']);
    const { casos } = lerCasosDoHtml(resultado.arquivo);
    assert.deepStrictEqual(casos.map((c) => c.id), ['mae']);
    assert.ok(casos[0].numeros.some(([v, r]) => v === '2' && r === 'pontas'));
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('JSON de ficha quebrado nao derruba a lista: o caso aparece com o que da para ler', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'q/_estado.md', 'Alvo: Quebrado\n');
    escrever(raiz, 'q/quadro/caso.json', '{oops');
    escrever(raiz, 'q/quadro/pontas.json', '{oops');
    const { arquivo, casos } = montarListaDeCasos(raiz);
    assert.strictEqual(casos, 1);
    assert.strictEqual(lerCasosDoHtml(arquivo).casos[0].nome, 'Quebrado');
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('texto com </script> ou <!-- vindo do _estado.md nao quebra a pagina embutida', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'z/_estado.md', 'Alvo: Z\nNicho: </script><!-- ola\n');
    escrever(raiz, 'z/notas.md', 'x');
    const { arquivo } = montarListaDeCasos(raiz);
    const html = fs.readFileSync(arquivo, 'utf8');
    const trecho = html.slice(html.indexOf('const CASOS = '), html.indexOf('const GERADO_EM'));
    assert.ok(!/<\/script/i.test(trecho) && !trecho.includes('<!--'));
    assert.strictEqual(lerCasosDoHtml(arquivo).casos[0].descricao, '</script><!-- ola'.replace(/^./, (c) => c.toUpperCase()));
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('a Web Awesome embutida define todo componente wa-* que a lista de casos usa', () => {
  const motor = path.join(embutir.PASTA_DO_PACOTE, 'motor');
  const usado = fs.readFileSync(path.join(motor, 'casos-hackeados.html'), 'utf8') + fs.readFileSync(path.join(motor, 'casos.js'), 'utf8');
  const nomes = [...new Set([...usado.matchAll(/<(wa-[a-z-]+)/g)].map((m) => m[1]))];
  assert.ok(nomes.includes('wa-button') && nomes.includes('wa-input'));
  // o unico menu e o dos tres pontinhos de cada cartao (Excluir caso); o botao "Entrar no quadro" nao tem menu
  assert.deepStrictEqual([...usado.matchAll(/<wa-dropdown(?=[\s>])[^>]*>/g)].map((m) => m[0]), ['<wa-dropdown class="menu-do-caso" placement="bottom-end">']);
  const biblioteca = embutir.lerWebAwesomeJs();
  for (const nome of nomes) assert.ok(biblioteca.includes(`"${nome}"`), `Web Awesome sem ${nome}`);
});

test('pasta citada com maiusculas diferentes das do disco tambem e escondida (Mac/Windows nao diferenciam)', (contexto) => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'fulano-exemplo/_estado.md', 'Alvo: Fulano\n');
    if (!fs.existsSync(path.join(raiz, 'FULANO-EXEMPLO'))) {
      contexto.skip('sistema de arquivos que diferencia maiusculas de minusculas');
      return;
    }
    escrever(raiz, 'mae/_estado.md', 'Alvo: Mae\n');
    escrever(raiz, 'mae/quadro/pontas.json', JSON.stringify({ lista: [{ nome: 'I', pasta: '../Fulano-Exemplo' }] }));
    const resultado = montarListaDeCasos(raiz);
    assert.deepStrictEqual(resultado.escondidas, ['fulano-exemplo']);
    assert.deepStrictEqual(lerCasosDoHtml(resultado.arquivo).casos.map((c) => c.id), ['mae']);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('citacao mutua (A cita B e B cita A): nenhum dos dois some, e a lista avisa', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'a/_estado.md', 'Alvo: A\n');
    escrever(raiz, 'a/quadro/pontas.json', JSON.stringify({ lista: [{ nome: 'B', pasta: '../b' }] }));
    escrever(raiz, 'b/_estado.md', 'Alvo: B\n');
    escrever(raiz, 'b/quadro/pontas.json', JSON.stringify({ lista: [{ nome: 'A', pasta: '../a' }] }));
    escrever(raiz, 'c/_estado.md', 'Alvo: C\n');
    escrever(raiz, 'c/notas.md', 'x');
    const resultado = montarListaDeCasos(raiz);
    assert.deepStrictEqual(resultado.escondidas, []);
    assert.strictEqual(resultado.casos, 3);
    assert.strictEqual(resultado.avisos.length, 1);
    assert.ok(/a/.test(resultado.avisos[0]) && /b/.test(resultado.avisos[0]) && /citam/.test(resultado.avisos[0]), resultado.avisos[0]);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('citacao em ciclo maior (A cita B, B cita C, C cita A) tambem nao esconde ninguem', () => {
  const raiz = criarRaiz();
  try {
    for (const [de, para] of [['a', 'b'], ['b', 'c'], ['c', 'a']]) {
      escrever(raiz, `${de}/_estado.md`, `Alvo: ${de}\n`);
      escrever(raiz, `${de}/quadro/pontas.json`, JSON.stringify({ lista: [{ nome: para, pasta: '../' + para }] }));
    }
    const resultado = montarListaDeCasos(raiz);
    assert.deepStrictEqual(resultado.escondidas, []);
    assert.strictEqual(resultado.casos, 3);
    assert.strictEqual(resultado.avisos.length, 1);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('sem citacao mutua, avisos vem vazio', () => {
  const raiz = montarRaizDoBrief();
  try {
    assert.deepStrictEqual(montarListaDeCasos(raiz).avisos, []);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('"ponta" no singular e "pontas" no plural; casos.js fica em modo estrito de verdade', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'm/_estado.md', 'Alvo: M\n');
    escrever(raiz, 'm/quadro/pontas.json', JSON.stringify({ lista: [{ nome: 'x', pasta: '../x' }] }));
    const { arquivo } = montarListaDeCasos(raiz);
    const { casos, html } = lerCasosDoHtml(arquivo);
    assert.deepStrictEqual(casos[0].numeros, [['1', 'ponta']]);
    // 'use strict' so vale como PRIMEIRA instrucao do script: o script que traz ICONES/CASOS/casos.js comeca com ela
    const inicio = html.indexOf('const ICONES = ');
    const abertura = html.lastIndexOf('<script>', inicio);
    assert.ok(/^<script>\s*'use strict';/.test(html.slice(abertura, inicio)), 'use strict nao e a primeira instrucao');
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('empresa: ID numerico some; dominio vira minusculo e marcado; nome normal fica', () => {
  assert.deepStrictEqual(limparEmpresa('Página anunciante 102546286055639'), { empresa: '', empresaEDominio: false });
  assert.deepStrictEqual(limparEmpresa('1234567890'), { empresa: '', empresaEDominio: false });
  assert.deepStrictEqual(limparEmpresa('98765 4321'), { empresa: '', empresaEDominio: false });
  assert.deepStrictEqual(limparEmpresa('Example-Loja.COM.br'), { empresa: 'example-loja.com.br', empresaEDominio: true });
  assert.deepStrictEqual(limparEmpresa('www.example.com/'), { empresa: 'www.example.com', empresaEDominio: true });
  assert.deepStrictEqual(limparEmpresa('Empresa Exemplo LTDA'), { empresa: 'Empresa Exemplo LTDA', empresaEDominio: false });
  assert.deepStrictEqual(limparEmpresa('Loja 360'), { empresa: 'Loja 360', empresaEDominio: false });
  assert.deepStrictEqual(limparEmpresa(''), { empresa: '', empresaEDominio: false });
  assert.ok(pareceDominio('example.com.br') && pareceDominio('SITE-EXAMPLE.COM') && !pareceDominio('Pessoa Exemplo') && !pareceDominio('Escola S.A. do Brasil'));
});

test('caso: empresa limpa vai para a lista; nome que e dominio fica marcado (sem caixa alta na tela)', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'id/_estado.md', 'Alvo: Pessoa Id\n[2026-11-02 10:00] x\n');
    escrever(raiz, 'id/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'Pessoa Id', empresa: 'Página anunciante 102546286055639' } }));
    escrever(raiz, 'dom/_estado.md', 'Alvo: x\n[2026-11-01 10:00] x\n');
    escrever(raiz, 'dom/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'site-example.com.br', empresa: 'EMPRESA EXEMPLO LTDA' } }));
    const { casos } = lerCasosDoHtml(montarListaDeCasos(raiz).arquivo);
    const id = casos.find((c) => c.id === 'id');
    const dom = casos.find((c) => c.id === 'dom');
    assert.strictEqual(id.empresa, '');
    assert.strictEqual(id.nomeEDominio, false);
    assert.strictEqual(dom.nome, 'site-example.com.br');
    assert.strictEqual(dom.nomeEDominio, true);
    assert.strictEqual(dom.empresa, 'EMPRESA EXEMPLO LTDA');
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('mesma pessoa em dois casos: os dois mostram o que os diferencia, mesmo sem empresa valida', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'pessoa-loja-a/_estado.md', '[2026-11-02 10:00] x\n');
    escrever(raiz, 'pessoa-loja-a/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'Pessoa Repetida', empresa: 'Loja A' } }));
    escrever(raiz, 'pessoa-loja-b/_estado.md', '[2026-11-01 10:00] x\n');
    escrever(raiz, 'pessoa-loja-b/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'Pessoa Repetida', empresa: '123456789012' } }));
    const { casos } = lerCasosDoHtml(montarListaDeCasos(raiz).arquivo);
    assert.strictEqual(casos[0].empresa, 'Loja A');
    assert.ok(casos[1].empresa, 'o segundo caso precisa de algo que o diferencie');
    assert.ok(!/\d{10}/.test(casos[1].empresa), casos[1].empresa);
    assert.notStrictEqual(casos[0].empresa, casos[1].empresa);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('o rodape usa o nome real da pasta raiz', () => {
  const raiz = path.join(criarRaiz(), 'Pasta Exemplo FH');
  try {
    escrever(raiz, 'a/_estado.md', 'Alvo: A\n');
    const html = fs.readFileSync(montarListaDeCasos(raiz).arquivo, 'utf8');
    assert.ok(html.includes('const PASTA_RAIZ = "Pasta Exemplo FH"'), 'nome da pasta raiz nao foi para a pagina');
    assert.ok(!html.includes('funnel-hacking/ (sem alterar'), 'texto antigo do rodape');
  } finally {
    fs.rmSync(path.dirname(raiz), { recursive: true, force: true });
  }
});

test('o "Último quadro montado" (destaque) e o mais recente que TEM quadro novo; os sem quadro ficam na grade', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'mais-novo-sem-quadro/_estado.md', 'Alvo: Sem Quadro\n[2026-12-02 10:00] x\n');
    escrever(raiz, 'mais-novo-sem-quadro/anuncios/a.mp4', 'x');
    escrever(raiz, 'com-quadro/_estado.md', 'Alvo: Com Quadro\n[2026-11-20 10:00] x\n');
    escrever(raiz, 'com-quadro/QUADRO-INFINITO-C.html', '<html></html>');
    escrever(raiz, 'antigo-com-quadro/_estado.md', 'Alvo: Antigo\n[2026-10-01 10:00] x\n');
    escrever(raiz, 'antigo-com-quadro/QUADRO-INFINITO-A.html', '<html></html>');
    const { casos } = lerCasosDoHtml(montarListaDeCasos(raiz).arquivo);
    assert.deepStrictEqual(casos.map((c) => c.id), ['mais-novo-sem-quadro', 'com-quadro', 'antigo-com-quadro']);
    assert.deepStrictEqual(casos.filter((c) => c.destaque).map((c) => c.id), ['com-quadro']);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('caso sem nenhum material de pesquisa (so _estado.md) nao vira cartao vazio', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, 'vazio/_estado.md', 'Alvo: Vazio\n[2026-12-01 10:00] x\n');
    escrever(raiz, 'vazio/.DS_Store', 'x');
    escrever(raiz, 'com-material/_estado.md', 'Alvo: Com Material\n[2026-11-01 10:00] x\n');
    escrever(raiz, 'com-material/notas/pagina.md', 'x');
    escrever(raiz, 'com-ficha/_estado.md', 'Alvo: Com Ficha\n');
    escrever(raiz, 'com-ficha/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'Com Ficha' } }));
    const resultado = montarListaDeCasos(raiz);
    assert.deepStrictEqual(lerCasosDoHtml(resultado.arquivo).casos.map((c) => c.id).sort(), ['com-ficha', 'com-material']);
    assert.deepStrictEqual(resultado.semMaterial, ['vazio']);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('a pesquisa de mercado (_pesquisas-de-mercado/<nicho>-<data>) nao vira caso: o painel e por empresa ou especialista', () => {
  const raiz = criarRaiz();
  try {
    escrever(raiz, '_pesquisas-de-mercado/renda-extra-2026-12-07/_estado.md', 'Alvo: renda extra\n[2026-12-07 10:00] INICIO\n');
    escrever(raiz, 'maria-exemplo-2026-12-07/_estado.md', 'Alvo: Maria Exemplo\n[2026-12-07 11:00] INICIO\n');
    escrever(raiz, 'maria-exemplo-2026-12-07/screenshots/01-pagina-desktop.png', 'x');
    escrever(raiz, '_pesquisas-de-mercado/renda-extra-2026-12-07/screenshots/01-oferta-desktop.png', 'x');
    const resultado = montarListaDeCasos(raiz);
    assert.deepStrictEqual(lerCasosDoHtml(resultado.arquivo).casos.map((c) => c.id), ['maria-exemplo-2026-12-07']);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});
