// Testa as pecas compartilhadas que embutem o pacote (Web Awesome, fontes, icones, logo) num HTML unico.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const embutir = require('../../scripts/quadro/embutir');

const PACOTE = path.join(__dirname, '..', '..', 'assets', 'quadro-infinito');

test('preencherModelo troca o marcador mesmo quando o valor tem $ (nada de padrao especial)', () => {
  const html = 'a /*__ISCA__*/ b /*__ISCA__*/ c /*__OUTRA__*/';
  const saida = embutir.preencherModelo(html, { ISCA: 'preco $& e $1 e $$ e $`', OUTRA: 'ok' });
  assert.strictEqual(saida, 'a preco $& e $1 e $$ e $` b preco $& e $1 e $$ e $` c ok');
});

test('preencherModelo nao mexe em marcadores que nao recebeu valor', () => {
  assert.strictEqual(embutir.preencherModelo('x /*__A__*/ y', { B: '1' }), 'x /*__A__*/ y');
});

test('preencherModelo nao troca de novo um marcador que veio dentro de um valor', () => {
  const saida = embutir.preencherModelo('/*__A__*/|/*__B__*/', { A: 'texto /*__B__*/ do caso', B: 'B' });
  assert.strictEqual(saida, 'texto /*__B__*/ do caso|B');
});

test('jsonSeguroParaScript escapa < e os separadores U+2028/U+2029', () => {
  const texto = embutir.jsonSeguroParaScript({ t: '</script><!--', l: 'a b c' });
  assert.ok(!texto.includes('<'), 'sobrou <');
  assert.ok(!texto.includes(' ') && !texto.includes(' '));
  assert.deepStrictEqual(JSON.parse(texto), { t: '</script><!--', l: 'a b c' });
});

test('Web Awesome em JS e CSS vem do pacote e o JS nao fecha o <script> sozinho', () => {
  const js = embutir.lerWebAwesomeJs();
  const css = embutir.lerWebAwesomeCss();
  assert.ok(js.length > 100000 && css.length > 10000);
  assert.ok(!/<\/script/i.test(js));
});

test('lerIcones devolve o JSON do pacote e textoDosIcones vira uma constante ICONES', () => {
  const icones = embutir.lerIcones();
  assert.ok(Array.isArray(icones['right-to-bracket']) || Array.isArray(icones.image));
  const texto = embutir.textoDosIcones();
  assert.ok(texto.startsWith('const ICONES = '));
  assert.ok(texto.trim().endsWith(';'));
});

test('cssDasFontes embute as 6 familias em base64, sem arquivo solto nem internet', () => {
  const css = embutir.cssDasFontes();
  for (const familia of ['Archivo', 'Work Sans', 'Oswald', 'Covered By Your Grace', 'Architects Daughter', 'Nothing You Could Do']) {
    assert.ok(css.includes(`'${familia}'`), 'sem ' + familia);
  }
  assert.ok(!/url\((?!data:)/.test(css), 'sobrou url() que nao e data:');
  assert.ok(css.includes('url(data:font/woff2;base64,'));
  assert.ok(css.includes('url(data:font/ttf;base64,'));
  assert.ok(!css.includes('fonts.googleapis'));
  // o primeiro arquivo do pacote aparece de verdade (base64 do conteudo)
  const bytes = fs.readFileSync(path.join(PACOTE, 'fontes', 'work-sans-latin.woff2')).toString('base64');
  assert.ok(css.includes(bytes));
});

test('logoComoDataUrl devolve o PNG do pacote como data URL', () => {
  const url = embutir.logoComoDataUrl();
  assert.ok(url.startsWith('data:image/png;base64,'));
  const bytes = fs.readFileSync(path.join(PACOTE, 'logo-hackers-do-marketing.png')).toString('base64');
  assert.ok(url.endsWith(bytes));
});

test('o JS da Web Awesome nao traz "<!--" nem "</script" (nao quebra o <script> do HTML)', () => {
  const js = embutir.lerWebAwesomeJs();
  assert.ok(!js.includes('<!--'));
  assert.ok(!/<\/script/i.test(js));
  // o resto do conteudo continua la (comentarios SVG viraram o mesmo texto, so escrito de outro jeito)
  assert.ok(js.includes('Font Awesome Free'));
});

test('textoDosIcones usa o escape seguro (nenhum < solto)', () => {
  assert.ok(!embutir.textoDosIcones().includes('<'));
});
