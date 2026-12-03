// Testa o montador do quadro infinito: ficha do caso -> um HTML unico que abre com dois cliques (file://).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');
const { montarQuadro, comandoParaAbrir, enderecoDaLista } = require('../../scripts/quadro/montar-quadro');
const { nomeDaMiniatura } = require('../../assets/quadro-infinito/motor/adaptador.js');

const FIXTURE = path.join(__dirname, 'fixtures', 'caso-minimo');
const SCRIPT = path.join(__dirname, '..', '..', 'scripts', 'quadro', 'montar-quadro.js');
const TRANSCRICAO_PERIGOSA = 'Primeira frase </script><script>window.QUEBROU=1</script> <!-- comentario aberto\nSegunda frase.';

// Copia o caso-minimo para <tmp>/pasta com espaço/<nomeDoCaso> (o fixture nunca e alterado).
function prepararCaso(nomeDoCaso = 'caso-minimo', subpastas = []) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'montar-quadro-'));
  const raiz = path.join(tmp, 'pasta com espaço');
  const caso = path.join(raiz, ...subpastas, nomeDoCaso);
  fs.mkdirSync(path.dirname(caso), { recursive: true });
  fs.cpSync(FIXTURE, caso, { recursive: true });
  fs.writeFileSync(path.join(caso, 'criativos-anuncios', 'video-01.txt'), TRANSCRICAO_PERIGOSA);
  return { tmp, raiz, caso };
}

function lerQuadroDoCaso(html) {
  const inicio = html.indexOf('const QUADRO_DO_CASO = ') + 'const QUADRO_DO_CASO = '.length;
  const fim = html.indexOf(';</script>', inicio);
  return JSON.parse(html.slice(inicio, fim));
}

// O HTML sem o pacote Web Awesome embutido (o pacote tem um fetch legitimo que nunca roda para os dados).
function semWebAwesome(html) {
  const marcaInicio = '<!-- Web Awesome -->\n<script>';
  const inicio = html.indexOf(marcaInicio);
  const fim = html.indexOf('</script>', inicio + marcaInicio.length);
  assert.ok(inicio >= 0 && fim > inicio, 'nao achei o bloco da Web Awesome no HTML');
  return html.slice(0, inicio) + html.slice(fim);
}

test('monta o caso-minimo numa pasta com espaco: HTML unico, sem busca fora do arquivo, lista de casos refeita', async () => {
  const { tmp, raiz, caso } = prepararCaso();
  try {
    // VSL de mentira (sem miniatura possivel e sem imagem): o quadro usa a miniatura embutida de video
    fs.mkdirSync(path.join(caso, 'vsls-capturados'));
    fs.writeFileSync(path.join(caso, 'vsls-capturados', 'vsl-a.mp4'), 'x');
    fs.writeFileSync(path.join(caso, 'quadro', 'vsls.json'), JSON.stringify({ lista: [{ rotulo: 'A', arquivo: 'vsl-a' }] }));
    const { arquivo, erros } = await montarQuadro({ caso });
    assert.deepStrictEqual(erros, []);
    assert.strictEqual(arquivo, path.join(caso, 'QUADRO-INFINITO-CASO-MINIMO.html'));
    assert.ok(fs.existsSync(arquivo));
    assert.ok(fs.existsSync(path.join(raiz, 'CASOS-HACKEADOS.html')), 'a lista de casos tambem e montada');

    const html = fs.readFileSync(arquivo, 'utf8');
    assert.ok(html.includes('const QUADRO_DO_CASO'));
    for (const proibido of ['/Users/', '<script src="dados', 'fonts.googleapis', 'cdn.', tmp]) {
      assert.ok(!html.includes(proibido), `o HTML nao pode conter "${proibido}"`);
    }
    assert.ok(!/<script[^>]+src=/i.test(html), 'nenhum <script src>');
    assert.ok(!/\/\*__[A-Z0-9_]+__\*\//.test(html), 'nenhum marcador ficou sem preencher');
    const doMotor = semWebAwesome(html);
    assert.ok(!doMotor.includes('fetch('), 'o motor e os dados nao usam fetch');
    assert.ok(!doMotor.includes('</script><script>window.QUEBROU'), 'a transcricao nao fecha o <script>');
    assert.ok(html.includes('href="../CASOS-HACKEADOS.html"'), 'o Voltar aponta para a lista da raiz');

    const Q = lerQuadroDoCaso(html);
    assert.strictEqual(Q.textos['criativos-anuncios/video-01.txt'], TRANSCRICAO_PERIGOSA);
    assert.deepStrictEqual(Q.medidas['objetivo-4-funis/screenshots/print-01.png'], [1, 1]);
    // o video de mentira nao vira miniatura: o quadro usa a imagem do criativo (nunca um <img> apontando para .mp4)
    assert.strictEqual(Q.miniaturas['criativos-anuncios/video-01.mp4'], 'objetivo-4-funis/screenshots/print-01.png');
    assert.ok(typeof Q.geradoEm === 'string' && Q.geradoEm.length > 0);
    assert.match(Q.miniaturas['vsls-capturados/vsl-a.mp4'], /^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/);

    // abre de verdade pelo file://: zero erro de pagina, zero pedido http(s), transcricao aparece inteira
    const { chromium } = require('playwright');
    const navegador = await chromium.launch();
    try {
      const pagina = await navegador.newPage();
      const errosDaPagina = [];
      let pedidosDeRede = 0;
      pagina.on('pageerror', (e) => errosDaPagina.push(String(e)));
      await pagina.route(/^https?:\/\//, (rota) => { pedidosDeRede++; return rota.abort(); });
      await pagina.goto(pathToFileURL(arquivo).href);
      await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1', null, { timeout: 20000 });
      assert.strictEqual(await pagina.evaluate(() => window.QUEBROU), undefined);
      await pagina.evaluate(() => document.querySelector('[data-transcricao]').click());
      const textoDaGaveta = await pagina.evaluate(() => document.getElementById('gaveta-conteudo').textContent);
      assert.ok(textoDaGaveta.includes('</script>'), 'a transcricao aparece com o texto original');
      const imagensDeVideo = await pagina.evaluate(() => [...document.querySelectorAll('img')].map(i => i.getAttribute('src')).filter(s => /\.mp4$/i.test(s || '')));
      assert.deepStrictEqual(imagensDeVideo, []);
      // toda imagem da pagina carrega de verdade (nada de imagem quebrada)
      const quebradas = await pagina.evaluate(async () => {
        const imagens = [...document.querySelectorAll('img')];
        await Promise.all(imagens.map(i => (i.complete ? null : new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))));
        return imagens.filter(i => !(i.complete && i.naturalWidth > 0)).map(i => i.getAttribute('src').slice(0, 80));
      });
      assert.deepStrictEqual(quebradas, []);
      assert.ok(await pagina.evaluate(() => [...document.querySelectorAll('img')].some(i => i.getAttribute('src').startsWith('data:image/svg+xml;base64,'))), 'a miniatura embutida aparece');
      assert.deepStrictEqual(errosDaPagina, []);
      assert.strictEqual(pedidosDeRede, 0);
    } finally {
      await navegador.close();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('caso dentro de subpasta com acento: Voltar sobe ate a raiz e codifica cada parte', async () => {
  const { tmp, raiz, caso } = prepararCaso('São Caso', ['Casos com Hacking Etico Feito']);
  try {
    const { arquivo, erros } = await montarQuadro({ caso, raiz });
    assert.deepStrictEqual(erros, []);
    assert.strictEqual(path.basename(arquivo), 'QUADRO-INFINITO-SAO-CASO.html');
    const html = fs.readFileSync(arquivo, 'utf8');
    assert.ok(html.includes('href="../../CASOS-HACKEADOS.html"'));
    assert.ok(fs.existsSync(path.join(raiz, 'CASOS-HACKEADOS.html')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('embute transcricao de VSL e mapa/estado das pontas com as chaves que o motor procura', async () => {
  const { tmp, raiz, caso } = prepararCaso();
  try {
    fs.mkdirSync(path.join(caso, 'vsls-capturados'));
    fs.writeFileSync(path.join(caso, 'vsls-capturados', 'vsl-a.mp4'), 'x');
    fs.writeFileSync(path.join(caso, 'vsls-capturados', 'vsl-a.txt'), 'Texto da VSL');
    fs.writeFileSync(path.join(caso, 'quadro', 'vsls.json'), JSON.stringify({ lista: [{ rotulo: 'A', arquivo: 'vsl-a' }] }));
    const ponta = path.join(raiz, 'outra ponta');
    fs.mkdirSync(path.join(ponta, 'objetivo-4-funis'), { recursive: true });
    fs.writeFileSync(path.join(ponta, 'objetivo-4-funis', 'funil.md'), '# Mapa da ponta');
    fs.writeFileSync(path.join(ponta, '_estado.md'), 'Estado da ponta');
    fs.writeFileSync(path.join(caso, 'quadro', 'pontas.json'), JSON.stringify({ lista: [
      { nome: 'Ponta 1', grupo: 'Pessoas', papel: 'x', pasta: '../outra ponta', mapa: 'objetivo-4-funis\\funil.md' },
      { nome: 'Ponta 2', grupo: 'Pessoas', papel: 'y', pasta: '../outra ponta/', estado: '_estado.md' },
    ] }));
    const { arquivo, erros } = await montarQuadro({ caso });
    assert.deepStrictEqual(erros, []);
    const Q = lerQuadroDoCaso(fs.readFileSync(arquivo, 'utf8'));
    assert.strictEqual(Q.textos['vsls-capturados/vsl-a.txt'], 'Texto da VSL');
    assert.strictEqual(Q.textos['../outra ponta/objetivo-4-funis/funil.md'], '# Mapa da ponta');
    assert.strictEqual(Q.textos['../outra ponta/_estado.md'], 'Estado da ponta');
    // video sem miniatura e sem imagem: miniatura embutida (SVG em base64), nunca o .mp4
    assert.ok(Q.miniaturas['vsls-capturados/vsl-a.mp4'].startsWith('data:image/svg+xml;base64,'));
    assert.ok(!Object.values(Q.miniaturas).some(m => /\.mp4$/i.test(m)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('regra 16a: numero de GTM e de pixel salvo na pesquisa (mapa, estado, transcricao) nunca entra no HTML', async () => {
  const { tmp, raiz, caso } = prepararCaso();
  const SUJO = 'Tag GTM-ABCD1234 e pixel 1234567890123 na pagina; fbq("init", "998877665544332")';
  try {
    fs.mkdirSync(path.join(caso, 'vsls-capturados'));
    fs.writeFileSync(path.join(caso, 'vsls-capturados', 'vsl-a.mp4'), 'x');
    fs.writeFileSync(path.join(caso, 'vsls-capturados', 'vsl-a.txt'), SUJO);
    fs.writeFileSync(path.join(caso, 'quadro', 'vsls.json'), JSON.stringify({ lista: [{ rotulo: 'A', arquivo: 'vsl-a' }] }));
    fs.appendFileSync(path.join(caso, '_estado.md'), `\nNicho: ${SUJO}\n`);
    const ponta = path.join(raiz, 'ponta suja');
    fs.mkdirSync(path.join(ponta, 'objetivo-4-funis'), { recursive: true });
    fs.writeFileSync(path.join(ponta, 'objetivo-4-funis', 'funil.md'), `# Mapa\n${SUJO}`);
    fs.writeFileSync(path.join(ponta, '_estado.md'), `Estado: ${SUJO}`);
    fs.writeFileSync(path.join(caso, 'quadro', 'pontas.json'), JSON.stringify({ lista: [
      { nome: 'P1', grupo: 'G', papel: 'x', pasta: '../ponta suja', mapa: 'objetivo-4-funis/funil.md' },
      { nome: 'P2', grupo: 'G', papel: 'y', pasta: '../ponta suja', estado: '_estado.md' },
    ] }));
    const { arquivo, erros } = await montarQuadro({ caso });
    assert.deepStrictEqual(erros, []);
    const html = fs.readFileSync(arquivo, 'utf8');
    const lista = fs.readFileSync(path.join(raiz, 'CASOS-HACKEADOS.html'), 'utf8');
    for (const [nome, texto] of [['quadro', html], ['lista de casos', lista]]) {
      for (const numero of ['GTM-ABCD1234', '1234567890123', '998877665544332']) assert.ok(!texto.includes(numero), `${nome} tem ${numero}`);
    }
    const Q = lerQuadroDoCaso(html);
    assert.match(Q.textos['../ponta suja/objetivo-4-funis/funil.md'], /GTM \(nº omitido\).*pixel \(nº omitido\)/);
    assert.match(Q.textos['../ponta suja/_estado.md'], /nº omitido/);
    assert.match(Q.textos['vsls-capturados/vsl-a.txt'], /nº omitido/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('ficha citando midia que nao existe: devolve erros e nao escreve HTML nenhum', async () => {
  const { tmp, raiz, caso } = prepararCaso();
  try {
    fs.rmSync(path.join(caso, 'objetivo-4-funis', 'screenshots', 'print-01.png'));
    const { arquivo, erros } = await montarQuadro({ caso });
    assert.ok(erros.length > 0);
    assert.ok(erros.some(e => e.includes('print-01.png')), erros.join('\n'));
    assert.ok(!fs.existsSync(path.join(caso, 'QUADRO-INFINITO-CASO-MINIMO.html')));
    assert.ok(!fs.existsSync(path.join(raiz, 'CASOS-HACKEADOS.html')));
    assert.ok(!fs.existsSync(path.join(caso, 'quadro', 'miniaturas')));
    assert.strictEqual(arquivo, path.join(caso, 'QUADRO-INFINITO-CASO-MINIMO.html'));

    // pela linha de comando: sai com 1 e lista os problemas
    const r = spawnSync(process.execPath, [SCRIPT, '--caso', caso], { encoding: 'utf8' });
    assert.strictEqual(r.status, 1);
    assert.ok(r.stderr.includes('print-01.png'), r.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('ficha com JSON quebrado tambem vira erro (nao monta)', async () => {
  const { tmp, caso } = prepararCaso();
  try {
    fs.writeFileSync(path.join(caso, 'quadro', 'funil.json'), '{ "etapas": [ }');
    const { erros } = await montarQuadro({ caso });
    assert.ok(erros.some(e => e.includes('funil.json')), erros.join('\n'));
    assert.ok(!fs.existsSync(path.join(caso, 'QUADRO-INFINITO-CASO-MINIMO.html')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('linha de comando monta com --caso e --raiz', () => {
  const { tmp, raiz, caso } = prepararCaso();
  try {
    const r = spawnSync(process.execPath, [SCRIPT, '--caso', caso, '--raiz', raiz], { encoding: 'utf8', timeout: 120000 });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(fs.existsSync(path.join(caso, 'QUADRO-INFINITO-CASO-MINIMO.html')));
    assert.ok(fs.existsSync(path.join(raiz, 'CASOS-HACKEADOS.html')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// no Windows: explorer.exe recebe o caminho direto (sem o cmd interpretar % ^ &)
test('comandoParaAbrir usa o programa certo de cada sistema, sempre com lista de argumentos', () => {
  const arquivo = path.join('a b', 'QUADRO-INFINITO-X.html');
  assert.deepStrictEqual(comandoParaAbrir(arquivo, 'darwin'), { comando: 'open', argumentos: [arquivo] });
  assert.deepStrictEqual(comandoParaAbrir(arquivo, 'win32'), { comando: 'explorer.exe', argumentos: [arquivo] });
  assert.deepStrictEqual(comandoParaAbrir(arquivo, 'linux'), { comando: 'xdg-open', argumentos: [arquivo] });
});

test('Voltar: mesmo disco vira caminho relativo codificado', () => {
  assert.strictEqual(enderecoDaLista('C:\\fh\\Casos com Hacking Etico Feito\\São', 'C:\\fh', path.win32), '../../CASOS-HACKEADOS.html');
  assert.strictEqual(enderecoDaLista('C:\\fh\\caso a', 'C:\\fh', path.win32), '../CASOS-HACKEADOS.html');
  assert.strictEqual(enderecoDaLista('/a/fh/caso', '/a/fh', path.posix), '../CASOS-HACKEADOS.html');
});

// pathToFileURL(..., { windows: true }) so existe a partir do Node 22.1 (no proprio Windows ja e o padrao)
function nodeAtLeast(maior, menor) {
  const [a, b] = process.versions.node.split('.').map(Number);
  return a > maior || (a === maior && b >= menor);
}
test('Voltar: outro disco do Windows vira file:///', { skip: !(process.platform === 'win32' || nodeAtLeast(22, 1)) }, () => {
  assert.strictEqual(enderecoDaLista('D:\\casos\\x', 'C:\\funnel hacking', path.win32), 'file:///C:/funnel%20hacking/CASOS-HACKEADOS.html');
});

test('miniatura desatualizada: refeita por nome temporario; se falhar, a antiga continua no lugar', async () => {
  const { tmp, caso } = prepararCaso();
  try {
    const print = 'objetivo-4-funis/screenshots/print-01.png';
    fs.writeFileSync(path.join(caso, 'quadro', 'prints.json'), JSON.stringify({ grupos: [{ id: 'g', titulo: 'G' }], porGrupo: { g: [{ arquivo: print, titulo: 't' }] } }));
    const destino = path.join(caso, 'quadro', 'miniaturas', nomeDaMiniatura(print));
    const original = path.join(caso, ...print.split('/'));
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, 'antiga');
    const velho = new Date(Date.now() - 3600 * 1000);
    fs.utimesSync(destino, velho, velho);
    // original quebrado (nao vira miniatura): a antiga fica, intacta
    const bytesDoPrint = fs.readFileSync(original);
    fs.writeFileSync(original, 'nao e imagem');
    let r = await montarQuadro({ caso });
    assert.deepStrictEqual(r.erros, []);
    assert.strictEqual(fs.readFileSync(destino, 'utf8'), 'antiga');
    // original bom: a nova substitui a antiga e nenhum arquivo temporario sobra
    fs.writeFileSync(original, bytesDoPrint);
    fs.utimesSync(destino, velho, velho);
    r = await montarQuadro({ caso });
    assert.deepStrictEqual(r.erros, []);
    assert.notStrictEqual(fs.readFileSync(destino, 'utf8'), 'antiga');
    assert.deepStrictEqual(fs.readdirSync(path.dirname(destino)), [path.basename(destino)]);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
