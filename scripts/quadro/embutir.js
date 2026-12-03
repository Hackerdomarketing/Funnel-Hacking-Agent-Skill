// Pecas compartilhadas que juntam o pacote da skill (Web Awesome, fontes, icones, logo) num HTML unico.
// Usado pelo montador do quadro de um caso e pela lista de casos: tudo vai DENTRO do HTML,
// para abrir com dois cliques (file://), sem internet e sem arquivo solto.
const fs = require('node:fs');
const path = require('node:path');
const { textoSeguroParaScript } = require('./caminhos');

const PASTA_DO_PACOTE = path.join(__dirname, '..', '..', 'assets', 'quadro-infinito');

const TIPO_DE_FONTE = { '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' };

function caminhoDoPacote(...partes) {
  return path.join(PASTA_DO_PACOTE, ...partes);
}

function lerArquivoDoPacote(...partes) {
  return fs.readFileSync(caminhoDoPacote(...partes), 'utf8');
}

function dataUrlDeArquivo(caminho, tipo) {
  return `data:${tipo};base64,${fs.readFileSync(caminho).toString('base64')}`;
}

// Troca cada /*__NOME__*/ do modelo pelo valor, numa unica passada. Usa funcao para trocar: "$&", "$1" e "$$"
// dentro do valor (comuns em codigo e em textos com preco) ficam exatamente como estao. Como e uma passada so,
// um valor que por acaso contenha outro marcador (ex.: um texto do caso) nao e trocado de novo.
// Marcador sem valor informado fica como esta.
function preencherModelo(html, valores) {
  return html.replace(/\/\*__([A-Z0-9_]+)__\*\//g, (inteiro, nome) =>
    (Object.prototype.hasOwnProperty.call(valores, nome) ? String(valores[nome]) : inteiro));
}

// JSON que pode ir dentro de um <script> (o escape unico fica em caminhos.js: textoSeguroParaScript).
function jsonSeguroParaScript(valor) {
  return textoSeguroParaScript(JSON.stringify(valor));
}

// Codigo JavaScript que vai dentro de <script>: "</script" fecharia o <script> do HTML e "<!--" abre o estado de
// comentario do parser; ambos so aparecem dentro de textos e expressoes, onde "<\/script" e "<\x21--" valem o mesmo.
function jsSeguroParaScript(codigo) {
  return String(codigo)
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\x21--');
}

// Data de geracao mostrada nos HTMLs: dd/mm/aaaa hh:mm.
function formatarGeradoEm(data) {
  const dois = (n) => String(n).padStart(2, '0');
  return `${dois(data.getDate())}/${dois(data.getMonth() + 1)}/${data.getFullYear()} ${dois(data.getHours())}:${dois(data.getMinutes())}`;
}

function lerWebAwesomeJs() {
  return jsSeguroParaScript(lerArquivoDoPacote('vendor', 'web-awesome.min.js'));
}

function lerWebAwesomeCss() {
  return lerArquivoDoPacote('vendor', 'web-awesome.min.css');
}

function lerIcones() {
  return JSON.parse(lerArquivoDoPacote('icones', 'font-awesome-free.json'));
}

function textoDosIcones() {
  return `const ICONES = ${jsonSeguroParaScript(lerIcones())};`;
}

// fontes.css do pacote, com cada url(arquivo) trocada pelo proprio arquivo em base64.
function cssDasFontes() {
  const pasta = caminhoDoPacote('fontes');
  return lerArquivoDoPacote('fontes', 'fontes.css').replace(/url\(([^)]+)\)/g, (_inteiro, arquivo) => {
    const nome = arquivo.trim().replace(/^['"]|['"]$/g, '');
    const tipo = TIPO_DE_FONTE[path.extname(nome).toLowerCase()];
    if (!tipo) throw new Error(`Fonte com tipo desconhecido em fontes.css: ${nome}`);
    return `url(${dataUrlDeArquivo(path.join(pasta, nome), tipo)})`;
  });
}

function logoComoDataUrl() {
  return dataUrlDeArquivo(caminhoDoPacote('logo-hackers-do-marketing.png'), 'image/png');
}

module.exports = {
  PASTA_DO_PACOTE,
  caminhoDoPacote,
  lerArquivoDoPacote,
  dataUrlDeArquivo,
  preencherModelo,
  jsonSeguroParaScript,
  jsSeguroParaScript,
  formatarGeradoEm,
  lerWebAwesomeJs,
  lerWebAwesomeCss,
  lerIcones,
  textoDosIcones,
  cssDasFontes,
  logoComoDataUrl,
};
