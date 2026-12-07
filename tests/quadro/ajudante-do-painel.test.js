// Ajudante do painel: serve a lista de casos em 127.0.0.1 e atende o "Excluir caso" (tres pontinhos -> tem certeza?
// -> a pasta vai para a Lixeira). Aqui a Lixeira e simulada (nada vai para a Lixeira de verdade do computador).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { criarServidor, pastaDoCasoParaExcluir, comandosDaLixeira } = require('../../scripts/quadro/ajudante-do-painel');
const { montarListaDeCasos } = require('../../scripts/quadro/montar-lista-de-casos');

const FIXTURE = path.join(__dirname, 'fixtures', 'caso-minimo');

function raizComDoisCasos() {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'ajudante-'));
  for (const nome of ['caso-um', 'caso-dois']) fs.cpSync(FIXTURE, path.join(raiz, nome), { recursive: true });
  fs.mkdirSync(path.join(raiz, 'scripts'));   // pasta que nao e caso
  montarListaDeCasos(raiz);
  return raiz;
}

async function ligar(raiz, lixeira) {
  const senha = 'senha-de-teste';
  const servidor = criarServidor({ raiz, porta: 0, senha, lixeira });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const porta = servidor.address().port;
  // a origem permitida usa a porta real: recria com ela
  servidor.close();
  const deVerdade = criarServidor({ raiz, porta, senha, lixeira });
  await new Promise(r => deVerdade.listen(porta, '127.0.0.1', r));
  return { servidor: deVerdade, porta, senha, base: `http://127.0.0.1:${porta}` };
}

test('so exclui pasta que a lista mostra como caso, dentro da raiz', () => {
  const raiz = raizComDoisCasos();
  try {
    assert.strictEqual(pastaDoCasoParaExcluir(raiz, 'caso-um'), path.join(raiz, 'caso-um'));
    for (const ruim of ['', '..', '../x', 'caso-um/..', 'scripts', 'nao-existe', '/etc', 'caso-um\\..', '.', 'caso-um/quadro']) {
      assert.strictEqual(pastaDoCasoParaExcluir(raiz, ruim), null, ruim);
    }
  } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
});

test('lixeira de cada sistema: o caminho vai como argumento separado (nunca colado em texto de shell)', () => {
  const pasta = '/tmp/caso "estranho"; rm -rf ~';
  for (const plataforma of ['darwin', 'linux']) {
    for (const c of comandosDaLixeira(pasta, plataforma)) assert.ok(c.argumentos.includes(pasta) && !c.argumentos.some(x => x !== pasta && x.includes(pasta)), `${plataforma} ${c.comando}`);
  }
  const [win] = comandosDaLixeira('C:\\x', 'win32');
  assert.strictEqual(win.ambiente.PASTA_PARA_A_LIXEIRA, 'C:\\x');
  assert.ok(!win.argumentos.join(' ').includes('C:\\x'));
  assert.match(win.argumentos.join(' '), /SendToRecycleBin/);
  assert.deepStrictEqual(comandosDaLixeira('/x', 'darwin')[0], { comando: '/usr/bin/trash', argumentos: ['/x'] });
});

test('pedido sem a senha, de outra origem ou para pasta que nao e caso e recusado; com tudo certo a pasta vai para a lixeira e a lista e refeita', async (t) => {
  const raiz = raizComDoisCasos();
  const mandadas = [];
  const lixeira = pasta => { mandadas.push(pasta); fs.rmSync(pasta, { recursive: true }); return { ok: true }; };
  const { servidor, base, senha } = await ligar(raiz, lixeira);
  t.after(() => { servidor.close(); fs.rmSync(raiz, { recursive: true, force: true }); });
  const pedir = (corpo, cabecalhos) => fetch(`${base}/__ajudante/excluir-caso`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...cabecalhos }, body: JSON.stringify(corpo) });

  assert.strictEqual((await pedir({ id: 'caso-um' }, { Origin: base })).status, 403, 'sem senha');
  assert.strictEqual((await pedir({ id: 'caso-um' }, { Origin: 'https://site-qualquer.example', 'X-Senha-Do-Ajudante': senha })).status, 403, 'outra origem');
  assert.strictEqual((await pedir({ id: '../' }, { Origin: base, 'X-Senha-Do-Ajudante': senha })).status, 404, 'fora da lista');
  assert.deepStrictEqual(mandadas, []);

  const lista = await (await fetch(`${base}/CASOS-HACKEADOS.html`)).text();
  assert.match(lista, /window\.AJUDANTE_DO_PAINEL = \{"senha":"senha-de-teste"\}/, 'a lista servida recebe a senha');
  assert.strictEqual((await fetch(`${base}/../../etc/passwd`)).status === 200, false);
  // endereco local disfarcado (DNS trocado): o Host nao e 127.0.0.1:<porta> -> recusado
  const http = require('node:http');
  const disfarcado = await new Promise(r => http.get({ host: '127.0.0.1', port: new URL(base).port, path: '/CASOS-HACKEADOS.html', headers: { Host: 'site-malicioso.example:' + new URL(base).port } }, res => { res.resume(); r(res.statusCode); }));
  assert.strictEqual(disfarcado, 403);

  const ok = await pedir({ id: 'caso-um' }, { Origin: base, 'X-Senha-Do-Ajudante': senha });
  assert.strictEqual(ok.status, 200);
  assert.deepStrictEqual(mandadas, [path.join(raiz, 'caso-um')]);
  assert.ok(fs.existsSync(path.join(raiz, 'caso-dois')), 'o outro caso fica');
  const refeita = fs.readFileSync(path.join(raiz, 'CASOS-HACKEADOS.html'), 'utf8');
  assert.ok(!refeita.includes('"caso-um"') && refeita.includes('"caso-dois"'), 'a lista foi refeita sem o caso excluido');
});

test('lixeira falhou: nada e apagado e a tela recebe o motivo', async (t) => {
  const raiz = raizComDoisCasos();
  const { servidor, base, senha } = await ligar(raiz, () => ({ ok: false, motivo: 'trash: sem permissao' }));
  t.after(() => { servidor.close(); fs.rmSync(raiz, { recursive: true, force: true }); });
  const r = await fetch(`${base}/__ajudante/excluir-caso`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, 'X-Senha-Do-Ajudante': senha }, body: JSON.stringify({ id: 'caso-um' }) });
  assert.strictEqual(r.status, 500);
  assert.match((await r.json()).erro, /nada foi apagado\). trash: sem permissao/);
  assert.ok(fs.existsSync(path.join(raiz, 'caso-um')));
});

test('no navegador: tres pontinhos -> Excluir caso -> tem certeza? -> Sim -> o cartao some; Cancelar nao exclui; aberta por dois cliques, explica', async (t) => {
  const raiz = raizComDoisCasos();
  const { servidor, base } = await ligar(raiz, pasta => { fs.rmSync(pasta, { recursive: true }); return { ok: true }; });
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  t.after(async () => { await navegador.close(); servidor.close(); fs.rmSync(raiz, { recursive: true, force: true }); });
  const pagina = await navegador.newPage({ viewport: { width: 1280, height: 900 } });
  const erros = []; pagina.on('pageerror', e => erros.push(String(e)));
  const abrir = async (endereco) => { await pagina.goto(endereco); await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1'); };
  const escolherExcluir = async (indice) => {
    await pagina.locator('.menu-do-caso .botao-menu-caso').nth(indice).click();
    await pagina.locator('wa-dropdown-item[value="excluir"]').nth(indice).click();
    await pagina.waitForFunction(() => document.getElementById('janela-excluir').open);
  };

  await abrir(`${base}/CASOS-HACKEADOS.html`);
  assert.strictEqual(await pagina.locator('.cartao-caso').count(), 2);
  await escolherExcluir(0);
  assert.match(await pagina.textContent('#janela-excluir'), /Excluir o caso “.+”\?/);
  assert.match(await pagina.textContent('#janela-excluir'), /Lixeira/);
  await pagina.click('#janela-excluir [data-acao="fechar"]');
  assert.strictEqual(fs.readdirSync(raiz).filter(n => n.startsWith('caso-')).length, 2, 'Cancelar nao exclui');

  await escolherExcluir(0);
  await Promise.all([pagina.waitForNavigation(), pagina.click('#janela-excluir [data-acao="excluir"]')]);
  await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1');
  assert.strictEqual(await pagina.locator('.cartao-caso').count(), 1);
  assert.strictEqual(fs.readdirSync(raiz).filter(n => n.startsWith('caso-')).length, 1);

  // aberta por dois cliques (file://): o menu existe, mas a janela explica como abrir pelo ajudante
  await abrir(new URL(`file://${path.join(raiz, 'CASOS-HACKEADOS.html')}`).href);
  await escolherExcluir(0);
  assert.match(await pagina.textContent('#janela-excluir'), /abra o painel do Funnel Hacking/);
  assert.strictEqual(await pagina.locator('#janela-excluir [data-acao="excluir"]').count(), 0);
  assert.deepStrictEqual(erros, []);
});
