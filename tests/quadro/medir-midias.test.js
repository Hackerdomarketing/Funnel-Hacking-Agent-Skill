const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { tamanhoDaImagem, duracaoDoVideo } = require('../../scripts/quadro/medir-midias');

function pastaTemporaria() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'medir-midias-'));
}

function crc32(buffer) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buffer.length; n++) {
    c = (crc ^ buffer[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pedacoDePng(tipo, dados) {
  const tamanho = Buffer.alloc(4); tamanho.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([tamanho, corpo, crc]);
}

function montarPng(largura, altura) {
  const cabecalho = Buffer.alloc(13);
  cabecalho.writeUInt32BE(largura, 0); cabecalho.writeUInt32BE(altura, 4);
  cabecalho[8] = 8; cabecalho[9] = 2; // 8 bits, RGB
  const linhas = Buffer.alloc((largura * 3 + 1) * altura, 0x80);
  for (let y = 0; y < altura; y++) linhas[y * (largura * 3 + 1)] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pedacoDePng('IHDR', cabecalho),
    pedacoDePng('IDAT', zlib.deflateSync(linhas)),
    pedacoDePng('IEND', Buffer.alloc(0)),
  ]);
}

test('tamanhoDaImagem le PNG 3x2', () => {
  const pasta = pastaTemporaria();
  try {
    const arquivo = path.join(pasta, 'a.png');
    fs.writeFileSync(arquivo, montarPng(3, 2));
    assert.deepStrictEqual(tamanhoDaImagem(arquivo), [3, 2]);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('tamanhoDaImagem le JPEG 5x4 gerado pelo Playwright', async () => {
  const { chromium } = require('playwright');
  const pasta = pastaTemporaria();
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 5, height: 4 } });
    await pagina.setContent('<body style="margin:0;background:#c00">');
    const buffer = await pagina.screenshot({ type: 'jpeg' });
    const arquivo = path.join(pasta, 'a.jpg');
    fs.writeFileSync(arquivo, buffer);
    assert.deepStrictEqual(tamanhoDaImagem(arquivo), [5, 4]);
  } finally {
    await navegador.close();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

test('tamanhoDaImagem le WEBP VP8X, VP8L e VP8', () => {
  const pasta = pastaTemporaria();
  try {
    const riff = (corpo) => {
      const tam = Buffer.alloc(4); tam.writeUInt32LE(corpo.length + 4);
      return Buffer.concat([Buffer.from('RIFF'), tam, Buffer.from('WEBP'), corpo]);
    };
    // VP8X: canvas 100x50 (guardado como largura-1, altura-1 em 24 bits)
    const vp8x = Buffer.alloc(18); vp8x.write('VP8X', 0); vp8x.writeUInt32LE(10, 4);
    vp8x.writeUIntLE(99, 12, 3); vp8x.writeUIntLE(49, 15, 3);
    // VP8L: 14 bits largura-1, 14 bits altura-1
    const vp8l = Buffer.alloc(18); vp8l.write('VP8L', 0); vp8l.writeUInt32LE(10, 4);
    vp8l[8] = 0x2f;
    vp8l.writeUInt32LE((77 - 1) | ((33 - 1) << 14), 9);
    // VP8: frame lossy, largura/altura em 14 bits LE depois do start code
    const vp8 = Buffer.alloc(18 + 12); vp8.write('VP8 ', 0); vp8.writeUInt32LE(20, 4);
    vp8[8] = 0x10; vp8[9] = 0; vp8[10] = 0; vp8[11] = 0x9d; vp8[12] = 0x01; vp8[13] = 0x2a;
    vp8.writeUInt16LE(64, 14); vp8.writeUInt16LE(48, 16);
    const casos = [[vp8x, [100, 50]], [vp8l, [77, 33]], [vp8, [64, 48]]];
    casos.forEach(([corpo, esperado], i) => {
      const arquivo = path.join(pasta, `w${i}.webp`);
      fs.writeFileSync(arquivo, riff(corpo));
      assert.deepStrictEqual(tamanhoDaImagem(arquivo), esperado);
    });
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('tamanhoDaImagem devolve null para bytes aleatorios, arquivo vazio e arquivo inexistente', () => {
  const pasta = pastaTemporaria();
  try {
    const aleatorio = path.join(pasta, 'x.png');
    fs.writeFileSync(aleatorio, Buffer.from('isso nao e uma imagem de jeito nenhum 1234567890'));
    const vazio = path.join(pasta, 'v.jpg');
    fs.writeFileSync(vazio, '');
    assert.strictEqual(tamanhoDaImagem(aleatorio), null);
    assert.strictEqual(tamanhoDaImagem(vazio), null);
    assert.strictEqual(tamanhoDaImagem(path.join(pasta, 'nao-existe.png')), null);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('duracaoDoVideo devolve null quando ffprobe nao existe no PATH', () => {
  const antigo = process.env.PATH;
  process.env.PATH = '';
  try {
    assert.strictEqual(duracaoDoVideo('/qualquer/coisa.mp4'), null);
  } finally { process.env.PATH = antigo; }
});

test('tamanhoDaImagem acha o tamanho de JPEG com bloco APP maior que 300 KB antes do SOF', () => {
  const pasta = pastaTemporaria();
  try {
    const app = Buffer.alloc(65533, 0x41); // maximo de um bloco APP: 65535 bytes com o tamanho
    const blocos = [];
    for (let i = 0; i < 6; i++) blocos.push(Buffer.concat([Buffer.from([0xff, 0xe1, 0xff, 0xff]), app]));
    const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0xf4, 0x03, 0x20, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
    const arquivo = path.join(pasta, 'grande.jpg');
    fs.writeFileSync(arquivo, Buffer.concat([Buffer.from([0xff, 0xd8]), ...blocos, sof, Buffer.from([0xff, 0xd9])]));
    assert.ok(fs.statSync(arquivo).size > 300 * 1024);
    assert.deepStrictEqual(tamanhoDaImagem(arquivo), [800, 500]);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('tamanhoDaImagem devolve null logo que a sequencia de marcadores JPEG quebra', () => {
  const pasta = pastaTemporaria();
  try {
    const arquivo = path.join(pasta, 'quebrado.jpg');
    // SOI, um bloco APP0 valido, depois lixo (sem 0xFF) e um SOF no fim que nao pode ser achado "por sorte".
    const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x04, 0x41, 0x42]);
    const lixo = Buffer.alloc(200000, 0x11);
    const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x10, 0x00, 0x20, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
    fs.writeFileSync(arquivo, Buffer.concat([Buffer.from([0xff, 0xd8]), app0, lixo, sof]));
    assert.strictEqual(tamanhoDaImagem(arquivo), null);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('tamanhoDaImagem aceita bytes de preenchimento 0xFF entre marcadores JPEG', () => {
  const pasta = pastaTemporaria();
  try {
    const arquivo = path.join(pasta, 'preenchido.jpg');
    const sof = Buffer.from([0xff, 0xff, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x10, 0x00, 0x20, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
    fs.writeFileSync(arquivo, Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xff]), sof]));
    assert.deepStrictEqual(tamanhoDaImagem(arquivo), [32, 16]);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});
