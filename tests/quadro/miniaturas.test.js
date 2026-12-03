const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { gerarMiniaturas, segundoDoQuadro } = require('../../scripts/quadro/miniaturas');
const { tamanhoDaImagem } = require('../../scripts/quadro/medir-midias');

const temFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

function pastaTemporaria() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'miniaturas-'));
}

async function criarPng(arquivo, largura, altura) {
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: largura, height: altura } });
    await pagina.setContent('<body style="margin:0;background:linear-gradient(90deg,#c00,#00c)">');
    fs.writeFileSync(arquivo, await pagina.screenshot({ type: 'png' }));
  } finally { await navegador.close(); }
}

test('gerarMiniaturas reduz PNG 1200x800 para 480 de largura em JPEG', async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'caso com espaco', 'grande.png');
    fs.mkdirSync(path.dirname(origem), { recursive: true });
    await criarPng(origem, 1200, 800);
    const antes = fs.readFileSync(origem);
    const destino = path.join(pasta, 'quadro', 'miniaturas', 'grande.jpg');
    const resultado = await gerarMiniaturas([{ origem, destino, tipo: 'imagem' }]);
    assert.strictEqual(resultado.gerou, 1);
    assert.deepStrictEqual(resultado.falhas, []);
    assert.ok(fs.existsSync(destino));
    const [largura, altura] = tamanhoDaImagem(destino);
    assert.strictEqual(largura, 480);
    assert.strictEqual(altura, 320);
    assert.deepStrictEqual(fs.readFileSync(origem), antes, 'original nao pode mudar');
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas pula destino que ja existe', async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'a.png');
    await criarPng(origem, 600, 400);
    const destino = path.join(pasta, 'm', 'a.jpg');
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, 'ja existe');
    const resultado = await gerarMiniaturas([{ origem, destino, tipo: 'imagem' }]);
    assert.strictEqual(resultado.gerou, 0);
    assert.strictEqual(fs.readFileSync(destino, 'utf8'), 'ja existe');
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas sem playwright e sem ffmpeg devolve motivo e coloca tudo em falhas', async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'a.png');
    await criarPng(origem, 100, 100);
    const destino = path.join(pasta, 'm', 'a.jpg');
    const resolver = () => { throw new Error('Cannot find module'); };
    const resultado = await gerarMiniaturas([{ origem, destino, tipo: 'imagem' }], { resolver, ffmpeg: 'ffmpeg-que-nao-existe' });
    assert.deepStrictEqual(resultado, { gerou: 0, falhas: [origem], motivo: 'sem playwright' });
    assert.ok(!fs.existsSync(destino));
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas sem playwright mas com ffmpeg ainda gera a imagem', { skip: !temFfmpeg && 'sem ffmpeg' }, async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'a.png');
    await criarPng(origem, 1000, 500);
    const destino = path.join(pasta, 'm', 'a.jpg');
    const resolver = () => { throw new Error('Cannot find module'); };
    const resultado = await gerarMiniaturas([{ origem, destino, tipo: 'imagem' }], { resolver });
    assert.strictEqual(resultado.gerou, 1);
    assert.deepStrictEqual(resultado.falhas, []);
    assert.strictEqual(resultado.motivo, 'sem playwright');
    assert.strictEqual(tamanhoDaImagem(destino)[0], 480);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas conta em falhas a imagem corrompida e o video ilegivel, sem lancar', async () => {
  const pasta = pastaTemporaria();
  try {
    const ruim = path.join(pasta, 'ruim.png');
    fs.writeFileSync(ruim, 'nao sou uma imagem');
    const videoRuim = path.join(pasta, 'ruim.mp4');
    fs.writeFileSync(videoRuim, 'nao sou um video');
    const resultado = await gerarMiniaturas([
      { origem: ruim, destino: path.join(pasta, 'm', 'ruim.jpg'), tipo: 'imagem' },
      { origem: videoRuim, destino: path.join(pasta, 'm', 'ruim-video.jpg'), tipo: 'video' },
    ]);
    assert.strictEqual(resultado.gerou, 0);
    assert.strictEqual(resultado.falhas.length, 2);
    assert.ok(resultado.falhas.includes(ruim));
    assert.ok(resultado.falhas.includes(videoRuim));
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas tira o quadro de um video webm', { skip: !temFfmpeg && 'sem ffmpeg para criar o video de teste' }, async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'v.webm');
    const criou = spawnSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=10:duration=2', '-c:v', 'libvpx', origem]);
    if (criou.status !== 0) return; // ffmpeg sem libvpx: nada a testar
    const destino = path.join(pasta, 'm', 'v.jpg');
    const resultado = await gerarMiniaturas([{ origem, destino, tipo: 'video' }]);
    assert.strictEqual(resultado.gerou, 1, JSON.stringify(resultado));
    assert.strictEqual(tamanhoDaImagem(destino)[0], 480);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas tira o quadro de um video H.264 mp4 via ffmpeg', async (t) => {
  if (!temFfmpeg) return t.skip('sem ffmpeg');
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'v.mp4');
    const criou = spawnSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=10:duration=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', origem]);
    if (criou.status !== 0) return t.skip('ffmpeg sem libx264');
    const destino = path.join(pasta, 'm', 'v.jpg');
    const resultado = await gerarMiniaturas([{ origem, destino, tipo: 'video' }]);
    assert.strictEqual(resultado.gerou, 1, JSON.stringify(resultado));
    assert.deepStrictEqual(resultado.falhas, []);
    assert.strictEqual(tamanhoDaImagem(destino)[0], 480);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas usa o segundo pedido pelo item (padrao 1 s): video preto ate 5 s e branco depois', async (t) => {
  if (!temFfmpeg) return t.skip('sem ffmpeg');
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'v.mp4');
    const criou = spawnSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'color=c=black:s=320x180:r=10:d=5', '-f', 'lavfi', '-i', 'color=c=white:s=320x180:r=10:d=5',
      '-filter_complex', '[0:v][1:v]concat=n=2:v=1[v]', '-map', '[v]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', origem]);
    if (criou.status !== 0) return t.skip('ffmpeg sem libx264');
    const brilho = (jpg) => spawnSync('ffmpeg', ['-v', 'error', '-i', jpg, '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']).stdout[0];
    const padrao = path.join(pasta, 'padrao.jpg'), oito = path.join(pasta, 'oito.jpg');
    const resultado = await gerarMiniaturas([{ origem, destino: padrao, tipo: 'video' }, { origem, destino: oito, tipo: 'video', segundo: 8 }]);
    assert.strictEqual(resultado.gerou, 2, JSON.stringify(resultado));
    assert.ok(brilho(padrao) < 40, 'segundo 1: quadro preto');
    assert.ok(brilho(oito) > 200, 'segundo 8: quadro branco');
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('segundoDoQuadro: o segundo pedido, nunca depois da metade do video; sem duracao, o pedido', () => {
  assert.strictEqual(segundoDoQuadro(8, 3), 1.5);
  assert.strictEqual(segundoDoQuadro(8, 900), 8);
  assert.strictEqual(segundoDoQuadro(1, 0.4), 0.2);
  assert.strictEqual(segundoDoQuadro(2, NaN), 2);
});

test('video curto (3 s) com segundo 8: ffmpeg e Playwright escolhem o MESMO quadro (o do meio)', async (t) => {
  if (!temFfmpeg) return t.skip('sem ffmpeg');
  const pasta = pastaTemporaria();
  try {
    // 1 s vermelho, 1 s verde, 1 s azul: o meio (1,5 s) e o CENTRO do trecho verde (0,5 s de folga para cada lado)
    const origem = path.join(pasta, 'v.webm');
    const cor = (c) => ['-f', 'lavfi', '-i', `color=c=${c}:s=320x180:r=10:d=1`];
    const criou = spawnSync('ffmpeg', ['-y', ...cor('red'), ...cor('green'), ...cor('blue'), '-filter_complex', '[0:v][1:v][2:v]concat=n=3:v=1[v]', '-map', '[v]', '-c:v', 'libvpx', '-g', '1', '-b:v', '1M', origem]);   // -g 1: todo quadro e chave (a busca cai no quadro exato)
    if (criou.status !== 0) return t.skip('ffmpeg sem libvpx');
    // faixa de cor pelo canal dominante (JPEG muda os valores exatos, nunca qual canal domina)
    const corDe = (jpg) => {
      const [r, g, b] = spawnSync('ffmpeg', ['-v', 'error', '-i', jpg, '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout;
      const nomes = [['vermelho', r, Math.max(g, b)], ['verde', g, Math.max(r, b)], ['azul', b, Math.max(r, g)]];
      const dono = nomes.find(([, canal, outros]) => canal - outros > 40);
      return dono ? dono[0] : `indefinida(${r},${g},${b})`;
    };
    const peloFfmpeg = path.join(pasta, 'ffmpeg.jpg'), peloNavegador = path.join(pasta, 'navegador.jpg');
    const r1 = await gerarMiniaturas([{ origem, destino: peloFfmpeg, tipo: 'video', segundo: 8 }]);
    assert.strictEqual(r1.gerou, 1, JSON.stringify(r1));
    const r2 = await gerarMiniaturas([{ origem, destino: peloNavegador, tipo: 'video', segundo: 8 }], { ffmpeg: 'ffmpeg-que-nao-existe' });
    assert.strictEqual(r2.gerou, 1, JSON.stringify(r2));
    const cores = { ffmpeg: corDe(peloFfmpeg), playwright: corDe(peloNavegador) };
    assert.deepStrictEqual(cores, { ffmpeg: 'verde', playwright: 'verde' }, `cor vista por caminho: ${JSON.stringify(cores)}`);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas tira o quadro de um video H.264 mais curto que 1 segundo', async (t) => {
  if (!temFfmpeg) return t.skip('sem ffmpeg');
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'curto.mp4');
    const criou = spawnSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=10:duration=0.4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', origem]);
    if (criou.status !== 0) return t.skip('ffmpeg sem libx264');
    const destino = path.join(pasta, 'm', 'curto.jpg');
    const resultado = await gerarMiniaturas([{ origem, destino, tipo: 'video' }]);
    assert.strictEqual(resultado.gerou, 1, JSON.stringify(resultado));
    assert.strictEqual(tamanhoDaImagem(destino)[0], 480);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas sem ffmpeg usa Playwright para video webm e imagem', async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'a.png');
    await criarPng(origem, 800, 400);
    const destino = path.join(pasta, 'm', 'a.jpg');
    const resultado = await gerarMiniaturas([{ origem, destino, tipo: 'imagem' }], { ffmpeg: 'ffmpeg-que-nao-existe' });
    assert.strictEqual(resultado.gerou, 1);
    assert.strictEqual(tamanhoDaImagem(destino)[0], 480);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

function contarEntradas(pasta) {
  return fs.readdirSync(pasta).length;
}

test('gerarMiniaturas com falha ao abrir o navegador (e sem ffmpeg) devolve motivo "sem navegador" e nao deixa pasta temporaria', async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'a.png');
    await criarPng(origem, 100, 100);
    const base = path.join(pasta, 'base');
    fs.mkdirSync(base);
    const resultado = await gerarMiniaturas(
      [{ origem, destino: path.join(pasta, 'm', 'a.jpg'), tipo: 'imagem' }],
      { ffmpeg: 'ffmpeg-que-nao-existe', pastaTemporariaBase: base, lancarNavegador: async () => { throw new Error('chromium nao instalado'); } },
    );
    assert.deepStrictEqual(resultado, { gerou: 0, falhas: [origem], motivo: 'sem navegador' });
    assert.strictEqual(contarEntradas(base), 0);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas fecha o navegador e apaga a pasta temporaria ao terminar', async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'a.png');
    await criarPng(origem, 300, 200);
    const base = path.join(pasta, 'base');
    fs.mkdirSync(base);
    let usouABase = false;
    let fechou = false;
    const { chromium } = require('playwright');
    const lancarNavegador = async () => {
      const navegador = await chromium.launch();
      const fecharOriginal = navegador.close.bind(navegador);
      navegador.close = async () => { fechou = true; return fecharOriginal(); };
      return navegador;
    };
    const resultado = await gerarMiniaturas([{ origem, destino: path.join(pasta, 'm', 'a.jpg'), tipo: 'imagem' }], { lancarNavegador: async () => { usouABase = contarEntradas(base) === 1; return lancarNavegador(); }, pastaTemporariaBase: base });
    assert.strictEqual(resultado.gerou, 1);
    assert.ok(usouABase, 'a pasta temporaria deve nascer dentro da base informada, antes do navegador');
    assert.ok(fechou);
    assert.strictEqual(contarEntradas(base), 0);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas com destino impossivel de criar poe o item em falhas sem lancar erro', async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'a.png');
    await criarPng(origem, 300, 200);
    const arquivoNoLugarDePasta = path.join(pasta, 'arquivo-comum');
    fs.writeFileSync(arquivoNoLugarDePasta, 'x');
    const destinoImpossivel = path.join(arquivoNoLugarDePasta, 'sub', 'a.jpg');
    const resultado = await gerarMiniaturas([{ origem, destino: destinoImpossivel, tipo: 'imagem' }]);
    assert.strictEqual(resultado.gerou, 0);
    assert.deepStrictEqual(resultado.falhas, [origem]);
    if (temFfmpeg) {
      const video = path.join(pasta, 'v.mp4');
      const criou = spawnSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=10:duration=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video]);
      if (criou.status === 0) {
        const r2 = await gerarMiniaturas([{ origem: video, destino: destinoImpossivel, tipo: 'video' }]);
        assert.strictEqual(r2.gerou, 0);
        assert.deepStrictEqual(r2.falhas, [video]);
      }
    }
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas tira o quadro de um video webm pelo Playwright (sem ffmpeg)', async (t) => {
  if (!temFfmpeg) return t.skip('sem ffmpeg para criar o video de teste');
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'v.webm');
    const criou = spawnSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=10:duration=2', '-c:v', 'libvpx', origem]);
    if (criou.status !== 0) return t.skip('ffmpeg sem libvpx');
    const destino = path.join(pasta, 'm', 'v.jpg');
    const resultado = await gerarMiniaturas([{ origem, destino, tipo: 'video' }], { ffmpeg: 'ffmpeg-que-nao-existe' });
    assert.strictEqual(resultado.gerou, 1, JSON.stringify(resultado));
    assert.strictEqual(tamanhoDaImagem(destino)[0], 480);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas aceita nome de arquivo com & e aspas (Playwright e ffmpeg)', async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, "a&b \"c\" 'd'.png");
    await criarPng(origem, 600, 300);
    const viaPlaywright = path.join(pasta, 'm', 'um.jpg');
    const r1 = await gerarMiniaturas([{ origem, destino: viaPlaywright, tipo: 'imagem' }], { ffmpeg: 'ffmpeg-que-nao-existe' });
    assert.strictEqual(r1.gerou, 1, JSON.stringify(r1));
    assert.strictEqual(tamanhoDaImagem(viaPlaywright)[0], 480);
    if (temFfmpeg) {
      const viaFfmpeg = path.join(pasta, 'm', 'dois.jpg');
      const resolver = () => { throw new Error('sem playwright'); };
      const r2 = await gerarMiniaturas([{ origem, destino: viaFfmpeg, tipo: 'imagem' }], { resolver });
      assert.strictEqual(r2.gerou, 1, JSON.stringify(r2));
      assert.strictEqual(tamanhoDaImagem(viaFfmpeg)[0], 480);
    }
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('gerarMiniaturas: falha ao criar a pasta temporaria nao e reportada como "sem navegador"', async () => {
  const pasta = pastaTemporaria();
  try {
    const origem = path.join(pasta, 'a.png');
    await criarPng(origem, 100, 100);
    let tentouAbrirNavegador = false;
    const resultado = await gerarMiniaturas(
      [{ origem, destino: path.join(pasta, 'm', 'a.jpg'), tipo: 'imagem' }],
      { ffmpeg: 'ffmpeg-que-nao-existe', pastaTemporariaBase: path.join(pasta, 'nao-existe', 'nem-esta'), lancarNavegador: async () => { tentouAbrirNavegador = true; throw new Error('x'); } },
    );
    assert.strictEqual(tentouAbrirNavegador, false, 'nao pode abrir navegador sem pasta de trabalho');
    assert.deepStrictEqual(resultado, { gerou: 0, falhas: [origem] });
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});
