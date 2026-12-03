// Mede imagens (lendo so o cabecalho) e videos (via ffprobe, se existir).
// Nunca lanca erro: quando nao da para medir, devolve null.
const fs = require('fs');
const { spawnSync } = require('child_process');

const ASSINATURA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
// Marcadores JPEG de quadro (SOF0..SOF15), exceto DHT (C4), JPG (C8) e DAC (CC).
const MARCADORES_SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function lerInicio(caminho, tamanho) {
  const descritor = fs.openSync(caminho, 'r');
  try {
    const buffer = Buffer.alloc(tamanho);
    const lidos = fs.readSync(descritor, buffer, 0, tamanho, 0);
    return buffer.subarray(0, lidos);
  } finally {
    fs.closeSync(descritor);
  }
}

function medirPng(b) {
  if (b.length < 24 || !b.subarray(0, 8).equals(ASSINATURA_PNG)) return null;
  if (b.toString('ascii', 12, 16) !== 'IHDR') return null;
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

// Anda de bloco em bloco (so le o cabecalho de cada um) ate achar o marcador SOF ou o fim do arquivo.
// Blocos de metadados enormes antes do SOF nao atrapalham. Limite: 16 MB.
// Se onde devia haver um marcador (0xFF) aparece outro byte, o arquivo esta quebrado: devolve null.
const LIMITE_DE_LEITURA_JPEG = 16 * 1024 * 1024;
const TAMANHO_DO_PEDACO = 4096;

function medirJpeg(caminho) {
  const descritor = fs.openSync(caminho, 'r');
  try {
    const tamanhoDoArquivo = fs.fstatSync(descritor).size;
    const limite = Math.min(tamanhoDoArquivo, LIMITE_DE_LEITURA_JPEG);
    let pedaco = Buffer.alloc(0);
    let inicioDoPedaco = 0;
    const byteEm = (posicao) => {
      if (posicao >= limite) return -1;
      if (posicao < inicioDoPedaco || posicao >= inicioDoPedaco + pedaco.length) {
        const buffer = Buffer.alloc(TAMANHO_DO_PEDACO);
        const lidos = fs.readSync(descritor, buffer, 0, TAMANHO_DO_PEDACO, posicao);
        pedaco = buffer.subarray(0, lidos);
        inicioDoPedaco = posicao;
        if (lidos === 0) return -1;
      }
      return pedaco[posicao - inicioDoPedaco];
    };
    const doisBytesEm = (posicao) => {
      const alto = byteEm(posicao);
      const baixo = byteEm(posicao + 1);
      return alto < 0 || baixo < 0 ? -1 : (alto << 8) | baixo;
    };

    if (doisBytesEm(0) !== 0xffd8) return null;
    let posicao = 2;
    while (posicao < limite) {
      if (byteEm(posicao) !== 0xff) return null; // sequencia de marcadores quebrou
      const marcador = byteEm(posicao + 1);
      if (marcador < 0) return null;
      if (marcador === 0xff) { posicao++; continue; } // byte de preenchimento
      if (marcador === 0xd8 || marcador === 0x01 || (marcador >= 0xd0 && marcador <= 0xd7)) { posicao += 2; continue; }
      const tamanhoDoBloco = doisBytesEm(posicao + 2);
      if (tamanhoDoBloco < 2) return null;
      if (MARCADORES_SOF.has(marcador)) {
        const altura = doisBytesEm(posicao + 5);
        const largura = doisBytesEm(posicao + 7);
        return altura < 0 || largura < 0 ? null : [largura, altura];
      }
      posicao += 2 + tamanhoDoBloco;
    }
    return null;
  } finally {
    fs.closeSync(descritor);
  }
}

function medirWebp(b) {
  if (b.length < 30 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
  const tipo = b.toString('ascii', 12, 16);
  if (tipo === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (tipo === 'VP8L') {
    if (b[20] !== 0x2f) return null;
    const bits = b.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
  }
  if (tipo === 'VP8 ') {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  return null;
}

// Devolve [largura, altura] ou null se nao for PNG/JPEG/WEBP legivel.
function tamanhoDaImagem(caminho) {
  try {
    const inicio = lerInicio(caminho, 64);
    const medida = medirPng(inicio) || medirJpeg(caminho) || medirWebp(inicio);
    if (!medida || !(medida[0] > 0) || !(medida[1] > 0)) return null;
    return medida;
  } catch (erro) {
    return null;
  }
}

// Devolve a duracao em segundos ou null (ffprobe ausente ou falhou).
function duracaoDoVideo(caminho) {
  try {
    const resultado = spawnSync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      caminho,
    ], { encoding: 'utf8', timeout: 15000, windowsHide: true });
    if (resultado.error || resultado.status !== 0) return null;
    const segundos = parseFloat(String(resultado.stdout).trim());
    return Number.isFinite(segundos) && segundos >= 0 ? segundos : null;
  } catch (erro) {
    return null;
  }
}

module.exports = { tamanhoDaImagem, duracaoDoVideo };
