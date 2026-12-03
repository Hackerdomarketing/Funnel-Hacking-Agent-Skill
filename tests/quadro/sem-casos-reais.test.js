// O repositorio e publico: nenhum nome de caso real pode estar no que a skill entrega (motor, scripts, testes, guias).
// Os nomes vem do arquivo local tests/quadro/.nomes-proibidos.local (fora do git); sem ele, o teste e pulado.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { lerNomesProibidos, expressaoDosNomes, ARQUIVO_DOS_NOMES } = require('./nomes-proibidos');

const RAIZ = path.join(__dirname, '..', '..');
const ENTREGUE = ['assets', 'scripts', 'tests', 'references', 'SKILL.md', 'README.md', 'install.sh', 'install.ps1', 'package.json'];
const BINARIO = /\.(png|jpe?g|gif|webp|avif|mp4|webm|mov|woff2?|ttf|otf|ico|pdf|zip)$/i;

function arquivosDe(caminho) {
  if (!fs.existsSync(caminho)) return [];
  const info = fs.statSync(caminho);
  if (info.isFile()) return [caminho];
  return fs.readdirSync(caminho, { withFileTypes: true })
    .filter((d) => d.name !== 'node_modules' && d.name !== '.git')
    .flatMap((d) => arquivosDe(path.join(caminho, d.name)));
}

test('nenhum nome de caso real no que a skill entrega', (t) => {
  const nomes = lerNomesProibidos();
  if (!nomes) return t.skip('sem tests/quadro/.nomes-proibidos.local nesta maquina');
  const procura = expressaoDosNomes(nomes);
  const achados = ENTREGUE.flatMap((p) => arquivosDe(path.join(RAIZ, p)))
    .filter((a) => a !== ARQUIVO_DOS_NOMES && !BINARIO.test(a))
    .flatMap((a) => fs.readFileSync(a, 'utf8').split('\n').map((linha, i) => (procura.test(linha) ? `${path.relative(RAIZ, a)}:${i + 1}` : null)).filter(Boolean));
  assert.deepStrictEqual(achados, []);
});

test('a lista de nomes fica fora do git', () => {
  const ignorados = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8');
  assert.match(ignorados, /^tests\/quadro\/\.nomes-proibidos\.local$/m);
});
