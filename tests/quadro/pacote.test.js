// Confere que o pacote do motor do quadro infinito esta completo dentro da skill.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..', '..');
const PACOTE = path.join(RAIZ, 'assets', 'quadro-infinito');
const caminho = (...partes) => path.join(PACOTE, ...partes);

const ARQUIVOS_OBRIGATORIOS = [
  'motor/quadro.js', 'motor/quadro.css', 'motor/quadro-infinito.html',
  'motor/casos.js', 'motor/casos.css', 'motor/casos-hackeados.html',
  'marcas/marcas-a-mao.js', 'marcas/marcas-a-mao.css', 'marcas/bibliotecas-das-marcas.js',
  'marcas/peel.css', 'marcas/REGRAS-DAS-MARCAS.md',
  'fontes/fontes.css', 'fontes/OFL.txt',
  'icones/font-awesome-free.json', 'icones/LICENSE-font-awesome.txt',
  'vendor/web-awesome.min.js', 'vendor/web-awesome.min.css', 'vendor/LICENSE-web-awesome.txt',
  'logo-hackers-do-marketing.png', 'LICENCAS.md',
];

test('todos os arquivos do pacote existem e nao estao vazios', () => {
  for (const relativo of ARQUIVOS_OBRIGATORIOS) {
    const alvo = caminho(...relativo.split('/'));
    assert.ok(fs.existsSync(alvo), 'faltando: ' + relativo);
    assert.ok(fs.statSync(alvo).size > 0, 'vazio: ' + relativo);
  }
});

test('o script de empacotamento (so para quem mantem a skill) existe', () => {
  assert.ok(fs.existsSync(path.join(RAIZ, 'ferramentas-de-desenvolvimento', 'empacotar-web-awesome.js')));
});

test('web-awesome.min.js nao contem a versao Pro', () => {
  const js = fs.readFileSync(caminho('vendor', 'web-awesome.min.js'), 'utf8');
  assert.ok(!js.includes('@awesome.me/webawesome-pro'));
  const css = fs.readFileSync(caminho('vendor', 'web-awesome.min.css'), 'utf8');
  assert.ok(!css.includes('@awesome.me/webawesome-pro'));
});

test('icones tem os nomes que o quadro usa (inclui os extras mesclados)', () => {
  const icones = JSON.parse(fs.readFileSync(caminho('icones', 'font-awesome-free.json'), 'utf8'));
  // chevron-up, angle-left e angle-right nao existem no conjunto de sistema da Web Awesome 3.15
  // (o prototipo tambem nao os tinha, e o motor nao os usa), por isso nao sao exigidos.
  for (const nome of ['image', 'play', 'chevron-down', 'chevron-left', 'chevron-right',
    'bars', 'clock', 'thumbtack', 'star', 'user', 'film', 'arrow-up', 'gauge',
    'user-tie', 'circle-play', 'magnifying-glass']) {
    assert.ok(icones[nome], 'icone faltando: ' + nome);
    assert.ok(Array.isArray(icones[nome]) && icones[nome].length === 3, 'formato errado: ' + nome);
  }
});

test('fontes: existe woff2 ou ttf para cada uma das 6 familias', () => {
  const arquivos = fs.readdirSync(caminho('fontes'));
  const familias = {
    'Archivo': /^archivo-.*\.woff2$/,
    'Work Sans': /^work-sans-.*\.woff2$/,
    'Oswald': /^oswald-.*\.(woff2|ttf)$/i,
    'Covered By Your Grace': /^covered-by-your-grace-.*\.woff2$/,
    'Architects Daughter': /^architects-daughter-.*\.woff2$/,
    'Nothing You Could Do': /^nothing-you-could-do-.*\.woff2$/,
  };
  for (const [nome, padrao] of Object.entries(familias)) {
    assert.ok(arquivos.some((a) => padrao.test(a)), 'fonte faltando: ' + nome);
  }
  const css = fs.readFileSync(caminho('fontes', 'fontes.css'), 'utf8');
  for (const nome of Object.keys(familias)) assert.ok(css.includes("'" + nome + "'"), 'fontes.css sem ' + nome);
});

test('todo arquivo citado em fontes.css existe', () => {
  const css = fs.readFileSync(caminho('fontes', 'fontes.css'), 'utf8');
  const citados = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(citados.length >= 8);
  for (const c of citados) assert.ok(fs.existsSync(caminho('fontes', c)), 'fonte citada nao existe: ' + c);
});

test('LICENCAS.md lista cada peca de terceiros', () => {
  const texto = fs.readFileSync(caminho('LICENCAS.md'), 'utf8');
  for (const nome of ['Web Awesome', 'Font Awesome', 'Rough.js', 'Perfect Arrows', 'Peel.js', 'Archivo',
    'Work Sans', 'Oswald', 'Covered By Your Grace', 'Architects Daughter', 'Nothing You Could Do']) {
    assert.ok(texto.includes(nome), 'LICENCAS.md sem ' + nome);
  }
});
