// Le a ficha de um caso (os JSONs em <caso>/quadro/) e devolve tudo pronto para conferir e montar.
const fs = require('node:fs');
const path = require('node:path');

const PECAS = [
  'caso', 'funil', 'escada', 'anuncios', 'vsls', 'prints',
  'produtos', 'diagnostico', 'concorrentes', 'pontas', 'anotacoes',
];

// Extensoes de midia e de texto salvos pela pesquisa; usada tambem pelo conferidor.
const EXTENSOES_DE_ARQUIVO = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif', 'mp4', 'webm', 'mov', 'm4v', 'txt', 'md'];
const TERMINA_EM_ARQUIVO = new RegExp(`\\.(${EXTENSOES_DE_ARQUIVO.join('|')})$`, 'i');
const PARECE_CAMINHO_DE_ARQUIVO = new RegExp(`[\\\\/].*\\.(${EXTENSOES_DE_ARQUIVO.join('|')})$`, 'i');

// Campos de midia ou de texto salvo pela pesquisa: o valor e SEMPRE um caminho (ou nome curto) de arquivo local.
// Usado aqui (barra do Windows) e pelo conferidor (endereco de internet nao vale: o quadro abre sem internet).
const CHAVES_DE_MIDIA = new Set(['arquivo', 'imagem', 'imagens', 'prints', 'poster', 'video', 'videos', 'midia', 'src', 'transcricao', 'mapa', 'estado']);
const E_ENDERECO_DE_INTERNET = /^[a-z][a-z0-9+.-]*:\/\//i;

// Troca "\" por "/" em textos que parecem caminho de arquivo (com barra e extensao) e em QUALQUER valor de um campo
// de midia (mesmo sem extensao: "criativos-anuncios\\video-01"), igual ao motor (adaptador.js, caminhoDe).
function normalizarCaminhos(valor, chave = '') {
  if (typeof valor === 'string') {
    const deMidia = CHAVES_DE_MIDIA.has(chave) && !/[\r\n]/.test(valor) && !E_ENDERECO_DE_INTERNET.test(valor);
    return deMidia || PARECE_CAMINHO_DE_ARQUIVO.test(valor) ? valor.replace(/\\+/g, '/') : valor;
  }
  if (Array.isArray(valor)) return valor.map((v) => normalizarCaminhos(v, chave));
  if (valor && typeof valor === 'object') {
    const resultado = {};
    for (const [interna, v] of Object.entries(valor)) resultado[interna] = normalizarCaminhos(v, interna);
    return resultado;
  }
  return valor;
}

// Descobre em que linha o JSON quebrou, para a mensagem apontar o lugar certo.
// Versoes novas do Node nem sempre dizem a posicao; entao, sem ela, le o texto linha a linha
// e para na primeira linha em que o que ja foi lido deixa de ser "um JSON ainda incompleto".
function descobrirLinhaDoErro(textoDoJson, erro) {
  const mensagem = String(erro && erro.message);
  const dizLinha = mensagem.match(/\(line (\d+) column/);
  if (dizLinha) return Number(dizLinha[1]);
  const dizPosicao = mensagem.match(/at position (\d+)/);
  if (dizPosicao) return textoDoJson.slice(0, Number(dizPosicao[1])).split('\n').length;

  const linhas = textoDoJson.split('\n');
  for (let quantas = 1; quantas <= linhas.length; quantas++) {
    const trecho = linhas.slice(0, quantas).join('\n');
    try {
      JSON.parse(trecho);
    } catch (erroParcial) {
      const textoDoErro = String(erroParcial.message);
      const posicao = textoDoErro.match(/at position (\d+)/);
      const acabouOTexto = /end of JSON input|unterminated/i.test(textoDoErro)
        || (posicao && Number(posicao[1]) >= trecho.length);
      if (!acabouOTexto) return quantas;
    }
  }
  return linhas.length;
}

function lerFicha(pastaDoCaso) {
  const ficha = {};
  const problemas = [];
  const pastaDaFicha = path.join(pastaDoCaso, 'quadro');

  for (const peca of PECAS) {
    ficha[peca] = {};
    const arquivo = path.join(pastaDaFicha, `${peca}.json`);
    if (!fs.existsSync(arquivo)) continue;

    let texto;
    try {
      texto = fs.readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, '');
    } catch (erro) {
      problemas.push(`${peca}.json não pôde ser lido: ${erro.message}`);
      continue;
    }

    try {
      const lido = JSON.parse(texto);
      if (lido === null || typeof lido !== 'object' || Array.isArray(lido)) {
        problemas.push(`${peca}.json precisa ser um objeto { ... }`);
        continue;
      }
      ficha[peca] = normalizarCaminhos(lido);
    } catch (erro) {
      problemas.push(`${peca}.json não é um JSON válido (linha ${descobrirLinhaDoErro(texto, erro)}): ${erro.message}`);
    }
  }

  return { ficha, problemas };
}

module.exports = { lerFicha, PECAS, EXTENSOES_DE_ARQUIVO, TERMINA_EM_ARQUIVO, CHAVES_DE_MIDIA, E_ENDERECO_DE_INTERNET };
