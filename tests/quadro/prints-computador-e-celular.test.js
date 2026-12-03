// Regra de prints: toda pagina descoberta e fotografada em computador E celular, pagina inteira.
// Sem internet: as paginas sao servidas por um servidor local criado aqui mesmo no teste.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { baseDosPrints, caminhosDosPrints, slugDaUrl, querAmbos, mensagemSemNavegador } = require('../../scripts/screenshot-page');

const RAIZ = path.join(__dirname, '..', '..');
const SCRIPT_PRINT = path.join(RAIZ, 'scripts', 'screenshot-page.js');
const SCRIPT_CRAWLER = path.join(RAIZ, 'scripts', 'funnel-crawler.js');

// largura e altura de um PNG (lidas do cabecalho do arquivo)
function tamanhoDoPng(arquivo) {
  const b = fs.readFileSync(arquivo);
  assert.strictEqual(b.toString('ascii', 1, 4), 'PNG', `${arquivo} nao e PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

const PAGINA_ALTA = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pagina alta</title><style>body{margin:0;font-family:sans-serif}.bloco{height:3000px;background:linear-gradient(#fff,#ccc)}
#aviso-de-cookies{position:fixed;bottom:0;left:0;right:0;background:#222;color:#fff;padding:16px}</style></head><body>
<h1>Pagina de teste</h1><div class="bloco"></div>
<form method="post" action="/enviado"><input type="email" name="email"><button type="submit">Quero</button></form>
<div id="aviso-de-cookies" class="cookie-banner">Usamos cookies <button onclick="document.getElementById('aviso-de-cookies').remove();window.cookiesAceitos=true">Aceitar</button></div>
<script>
  // bloco "preguicoso": so aparece quando a pessoa rola ate perto do fim
  let carregou = false;
  addEventListener('scroll', () => {
    if (!carregou && scrollY + innerHeight > document.body.scrollHeight - 400) {
      carregou = true;
      const d = document.createElement('div'); d.id = 'carregado-tarde'; d.style.height = '1500px'; d.style.background = '#999';
      document.body.appendChild(d);
    }
  });
</script></body></html>`;

function servidor() {
  const contagem = { enviosDeFormulario: 0 };
  const pendentes = [];
  const srv = http.createServer((req, res) => {
    const html = (corpo) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(corpo); };
    if (req.url === '/alta') return html(PAGINA_ALTA);
    if (req.url === '/enviado') { contagem.enviosDeFormulario += 1; return html('<h1>enviado</h1>'); }
    if (req.url === '/lenta') return html('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><h1>Lenta</h1><div style="height:2000px"></div><img src="/nunca-termina">');
    if (req.url === '/nunca-termina') { pendentes.push(res); return; } // nunca responde
    // rastreio/chat que "pinga" para sempre: a pagina carrega ("load"), mas a rede nunca fica parada
    if (req.url === '/pinga-sempre') return html('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><h1>Pinga sempre</h1><div style="height:1200px"></div><script>setInterval(() => fetch("/ping?" + Date.now()).catch(() => {}), 200)</script>');
    if (req.url.startsWith('/ping')) { contagem.pings = (contagem.pings || 0) + 1; res.writeHead(204); return res.end(); }
    // quiz com botao "Aceitar e continuar" FORA de aviso de cookies: nunca pode ser clicado
    if (req.url === '/quiz') return html('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><h1>Quiz</h1><div class="pergunta"><button aria-label="Aceitar e continuar" onclick="window.quizAvancou=true;fetch(\'/quiz-avancou\')">Aceitar e continuar</button></div><div style="height:1200px"></div>');
    if (req.url === '/quiz-avancou') { contagem.quizAvancou = (contagem.quizAvancou || 0) + 1; res.writeHead(204); return res.end(); }
    // funil: inicio (link) -> lp (formulario) -> obrigado
    if (req.url === '/inicio') return html('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Inicio</title><h1>Inicio do funil</h1><div style="height:1800px"></div><a class="btn" href="/lp">Quero saber</a>');
    if (req.url === '/lp') return html('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>LP</title><h1>Cadastro</h1><form method="post" action="/obrigado"><input type="email" name="email" required><button type="submit">Enviar</button></form>');
    if (req.url === '/obrigado') { if (req.method === 'POST') contagem.enviosDeFormulario += 1; return html('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Obrigado</title><h1>Obrigado</h1><div style="height:1200px"></div>'); }
    res.writeHead(404); res.end('nao achei');
  });
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => {
    const fechar = () => new Promise((r) => { pendentes.forEach((p) => p.destroy()); srv.closeAllConnections(); srv.close(() => r()); });
    resolve({ endereco: `http://127.0.0.1:${srv.address().port}`, contagem, fechar });
  }));
}

function rodar(script, args, env = {}) {
  return new Promise((resolve) => {
    const filho = spawn(process.execPath, [script, ...args], { env: { ...process.env, ...env } });
    let saida = '';
    filho.stdout.on('data', (d) => { saida += d; });
    filho.stderr.on('data', (d) => { saida += d; });
    filho.on('close', (codigo) => resolve({ codigo, saida }));
  });
}

const SEM_NAVEGADOR = /NAO FOI POSSIVEL TIRAR OS PRINTS/;

test('nomes dos prints: <base>-desktop.png e <base>-celular.png (caminhos com path.join, Mac e Windows)', () => {
  const base = baseDosPrints(path.join('pasta', 'screenshots', '01-pagina-de-vendas.png'), 'https://example.com/x');
  assert.strictEqual(base, path.join('pasta', 'screenshots', '01-pagina-de-vendas'));
  assert.deepStrictEqual(caminhosDosPrints(base), { desktop: `${base}-desktop.png`, celular: `${base}-celular.png` });
  assert.strictEqual(baseDosPrints('pasta/', 'https://www.example.com/oferta/vsl'), path.join('pasta', 'example-com-oferta-vsl'));
  assert.strictEqual(slugDaUrl('https://example.com/Promoção Já!'), 'example-com-promocao-ja');
  assert.ok(!/[\\/]/.test(slugDaUrl('https://example.com/a/b\\c')));
  // --ambos ligado sozinho; modo antigo so quando o pedido e do modo antigo
  assert.strictEqual(querAmbos({ url: 'x', output: 'pasta/01-x' }), true);
  assert.strictEqual(querAmbos({ url: 'x', output: 'pasta/x.png' }), false);
  assert.strictEqual(querAmbos({ url: 'x', download: true }), false);
  assert.strictEqual(querAmbos({ url: 'x', output: 'pasta/x.png', ambos: true }), true);
});

test('sem navegador instalado: mensagem em portugues com o conserto, nunca pula em silencio', async () => {
  const msg = mensagemSemNavegador('Executable doesn\'t exist');
  assert.match(msg, /npx playwright install chromium/);
  assert.match(msg, /pasta da skill/);
  assert.ok(msg.includes(RAIZ), 'mostra o caminho da pasta da skill');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'prints-sem-navegador-'));
  try {
    const vazio = path.join(pasta, 'navegadores-vazios');
    fs.mkdirSync(vazio);
    const env = { PLAYWRIGHT_BROWSERS_PATH: vazio };
    const r1 = await rodar(SCRIPT_PRINT, ['--url=http://127.0.0.1:9/', '--ambos', `--output=${path.join(pasta, '01-x')}`], env);
    assert.strictEqual(r1.codigo, 2, r1.saida);
    assert.match(r1.saida, SEM_NAVEGADOR);
    assert.match(r1.saida, /npx playwright install chromium/);
    const r2 = await rodar(SCRIPT_CRAWLER, ['--url=http://127.0.0.1:9/', `--output=${path.join(pasta, 'funil')}`], env);
    assert.strictEqual(r2.codigo, 2, r2.saida);
    assert.match(r2.saida, SEM_NAVEGADOR);
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

test('screenshot-page --ambos: computador 1440 e celular 390x2, pagina inteira, cookies aceitos, formulario nunca enviado', async (t) => {
  const s = await servidor();
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'prints-ambos-'));
  try {
    const base = path.join(pasta, 'alvo', 'screenshots', '01-pagina-alta');
    const r = await rodar(SCRIPT_PRINT, [`--url=${s.endereco}/alta`, '--ambos', `--output=${base}`, '--wait=200']);
    if (SEM_NAVEGADOR.test(r.saida)) return t.skip('sem navegador do Playwright nesta maquina');
    assert.strictEqual(r.codigo, 0, r.saida);
    const desktop = `${base}-desktop.png`;
    const celular = `${base}-celular.png`;
    assert.ok(fs.existsSync(desktop), r.saida);
    assert.ok(fs.existsSync(celular), r.saida);
    const [ld, ad] = tamanhoDoPng(desktop);
    const [lc, ac] = tamanhoDoPng(celular);
    assert.strictEqual(ld, 1440);
    assert.strictEqual(lc, 390 * 2);
    assert.ok(ad > 900, `pagina inteira no computador (altura ${ad})`);
    assert.ok(ac > 844 * 2, `pagina inteira no celular (altura ${ac})`);
    // a rolagem lenta carregou o bloco "preguicoso" (3000 + 1500)
    assert.ok(ad >= 4500, `bloco carregado ao rolar entrou no print (altura ${ad})`);
    const json = JSON.parse(r.saida.split('RESULTADO_JSON: ')[1].split('\n')[0]);
    assert.strictEqual(json.desktop.status, 'completo');
    assert.strictEqual(json.celular.status, 'completo');
    assert.strictEqual(json.desktop.cookies, true);
    assert.strictEqual(s.contagem.enviosDeFormulario, 0, 'nunca envia formulario');
  } finally {
    await s.fechar();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

test('screenshot-page: pagina que nunca termina de carregar → grava o que veio e avisa PARCIAL', async (t) => {
  const s = await servidor();
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'prints-lenta-'));
  try {
    const base = path.join(pasta, '02-lenta');
    const r = await rodar(SCRIPT_PRINT, [`--url=${s.endereco}/lenta`, '--ambos', `--output=${base}`, '--wait=100', '--tempo-limite=2000']);
    if (SEM_NAVEGADOR.test(r.saida)) return t.skip('sem navegador do Playwright nesta maquina');
    assert.strictEqual(r.codigo, 0, r.saida);
    assert.ok(fs.existsSync(`${base}-desktop.png`), r.saida);
    assert.ok(fs.existsSync(`${base}-celular.png`), r.saida);
    assert.match(r.saida, /PARCIAL/);
  } finally {
    await s.fechar();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

test('screenshot-page: pagina com rastreio que pinga para sempre → COMPLETO e rapido (espera o "load" + rede quieta por no maximo 3 s)', async (t) => {
  const s = await servidor();
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'prints-pinga-'));
  try {
    const base = path.join(pasta, '03-pinga');
    const inicio = Date.now();
    const r = await rodar(SCRIPT_PRINT, [`--url=${s.endereco}/pinga-sempre`, '--ambos', `--output=${base}`, '--wait=100', '--tempo-limite=8000']);
    if (SEM_NAVEGADOR.test(r.saida)) return t.skip('sem navegador do Playwright nesta maquina');
    assert.strictEqual(r.codigo, 0, r.saida);
    assert.ok(s.contagem.pings > 5, 'a pagina pingou de verdade');
    assert.doesNotMatch(r.saida, /PARCIAL/, r.saida);
    const json = JSON.parse(r.saida.split('RESULTADO_JSON: ')[1].split('\n')[0]);
    assert.strictEqual(json.desktop.status, 'completo');
    assert.strictEqual(json.celular.status, 'completo');
    assert.ok(Date.now() - inicio < 16000, `nao esperou o tempo-limite inteiro (${Date.now() - inicio} ms)`);
  } finally {
    await s.fechar();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

test('screenshot-page: botao "Aceitar e continuar" de quiz FORA de aviso de cookies nunca e clicado', async (t) => {
  const s = await servidor();
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'prints-quiz-'));
  try {
    const base = path.join(pasta, '04-quiz');
    const r = await rodar(SCRIPT_PRINT, [`--url=${s.endereco}/quiz`, '--ambos', `--output=${base}`, '--wait=100']);
    if (SEM_NAVEGADOR.test(r.saida)) return t.skip('sem navegador do Playwright nesta maquina');
    assert.strictEqual(r.codigo, 0, r.saida);
    const json = JSON.parse(r.saida.split('RESULTADO_JSON: ')[1].split('\n')[0]);
    assert.strictEqual(json.desktop.cookies, false);
    assert.strictEqual(json.celular.cookies, false);
    assert.ok(!s.contagem.quizAvancou, 'o botao do quiz foi clicado');
  } finally {
    await s.fechar();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

test('funnel-crawler: cada pagina visitada ganha print de computador e de celular (NN-<slug>-desktop/celular)', async (t) => {
  const s = await servidor();
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'prints-crawler-'));
  try {
    const saida = path.join(pasta, 'alvo');
    const r = await rodar(SCRIPT_CRAWLER, [`--url=${s.endereco}/inicio`, `--output=${saida}`, '--max-pages=5', '--tempo-limite=10000']);
    if (SEM_NAVEGADOR.test(r.saida)) return t.skip('sem navegador do Playwright nesta maquina');
    assert.strictEqual(r.codigo, 0, r.saida);
    const prints = fs.readdirSync(path.join(saida, 'screenshots')).sort();
    const slug = slugDaUrl(`${s.endereco}/x`).replace(/-x$/, '');
    assert.deepStrictEqual(prints, [
      `01-${slug}-inicio-celular.png`, `01-${slug}-inicio-desktop.png`,
      `02-${slug}-lp-celular.png`, `02-${slug}-lp-desktop.png`,
      `03-${slug}-obrigado-celular.png`, `03-${slug}-obrigado-desktop.png`,
    ], r.saida);
    for (const p of prints) {
      const [largura] = tamanhoDoPng(path.join(saida, 'screenshots', p));
      assert.strictEqual(largura, p.endsWith('-desktop.png') ? 1440 : 780, p);
    }
    const [, alturaInicio] = tamanhoDoPng(path.join(saida, 'screenshots', `01-${slug}-inicio-desktop.png`));
    assert.ok(alturaInicio > 900, 'pagina inteira');
    const dados3 = JSON.parse(fs.readFileSync(path.join(saida, 'dados', 'pagina-3.json'), 'utf8'));
    assert.deepStrictEqual(dados3.screenshots, { desktop: `screenshots/03-${slug}-obrigado-desktop.png`, celular: `screenshots/03-${slug}-obrigado-celular.png` });
    assert.match(dados3.screenshots_observacao, /sem reenviar o formulario/);
    // o formulario foi enviado UMA vez (pelo crawler no computador); o celular nao reenviou
    assert.strictEqual(s.contagem.enviosDeFormulario, 1);
    const mapa = fs.readFileSync(path.join(saida, 'mapa-visual.md'), 'utf8');
    assert.match(mapa, /Print celular:/);
  } finally {
    await s.fechar();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

test('funnel-crawler --prints: prints na pasta screenshots do caso, dados na pasta do funil', async (t) => {
  const s = await servidor();
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'prints-crawler-pasta-'));
  try {
    const caso = path.join(pasta, 'alvo');
    const saida = path.join(caso, 'funil-infiltrado');
    const prints = path.join(caso, 'screenshots');
    const r = await rodar(SCRIPT_CRAWLER, [`--url=${s.endereco}/obrigado`, `--output=${saida}`, `--prints=${prints}`, '--max-pages=1']);
    if (SEM_NAVEGADOR.test(r.saida)) return t.skip('sem navegador do Playwright nesta maquina');
    assert.strictEqual(r.codigo, 0, r.saida);
    const slug = slugDaUrl(`${s.endereco}/obrigado`);
    assert.deepStrictEqual(fs.readdirSync(prints).sort(), [`01-${slug}-celular.png`, `01-${slug}-desktop.png`]);
    const dados = JSON.parse(fs.readFileSync(path.join(saida, 'dados', 'pagina-1.json'), 'utf8'));
    assert.strictEqual(dados.screenshots.desktop, `../screenshots/01-${slug}-desktop.png`);
    assert.strictEqual(dados.screenshots.celular, `../screenshots/01-${slug}-celular.png`);
  } finally {
    await s.fechar();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});
