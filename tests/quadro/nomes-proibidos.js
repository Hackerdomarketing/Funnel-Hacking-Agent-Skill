// Nomes de casos reais que NUNCA podem aparecer no repositorio publico. A lista mora num arquivo local, fora do git
// (tests/quadro/.nomes-proibidos.local, um nome por linha): o proprio teste nao pode citar os nomes.
// Sem o arquivo (outra maquina), os testes que dependem dele sao pulados.
const fs = require('node:fs');
const path = require('node:path');

const ARQUIVO_DOS_NOMES = path.join(__dirname, '.nomes-proibidos.local');

function lerNomesProibidos() {
  if (!fs.existsSync(ARQUIVO_DOS_NOMES)) return null;
  const nomes = fs.readFileSync(ARQUIVO_DOS_NOMES, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  return nomes.length ? nomes : null;
}

// expressao que acha qualquer um dos nomes como palavra (sem diferenca de maiusculas)
function expressaoDosNomes(nomes) {
  return new RegExp(`\\b(${nomes.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');
}

module.exports = { lerNomesProibidos, expressaoDosNomes, ARQUIVO_DOS_NOMES };
