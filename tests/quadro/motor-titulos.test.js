// Garante que o motor do quadro carrega os 3 ajustes de layout aprovados no prototipo (nome do funil de longe).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const MOTOR = path.join(__dirname, '..', '..', 'assets', 'quadro-infinito', 'motor');
const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
const css = fs.readFileSync(path.join(MOTOR, 'quadro.css'), 'utf8');

test('quadro.js: espaco entre linhas de funis 420 e primeira linha comeca em 260', () => {
  assert.ok(js.includes('ESPACO_ENTRE_LINHAS_DE_FUNIS = 420;'));
  assert.ok(!js.includes('ESPACO_ENTRE_LINHAS_DE_FUNIS = 220'));
  assert.ok(js.includes("let topoDaLinha = 260, larguraMaxima = 0, caminhos = '';"));
});

test('quadro.js: calcula --maximo-titulo por .titulo-funil logo apos a altura do palco', () => {
  const altura = "palco.style.height = (topoDaLinha - ESPACO_ENTRE_LINHAS_DE_FUNIS) + 'px';";
  const iAltura = js.indexOf(altura);
  const iBloco = js.indexOf('NOME DE CADA FUNIL DE LONGE');
  assert.ok(iAltura >= 0 && iBloco > iAltura, 'bloco NOME DE CADA FUNIL DE LONGE nao vem depois da altura do palco');
  assert.ok(js.includes("palco.querySelectorAll('.titulo-funil')"));
  assert.ok(js.includes("t.style.setProperty('--maximo-titulo'"));
});

test('quadro.css: titulo do funil e pilula comprida crescem de longe', () => {
  assert.ok(css.includes('.titulo-funil{transform-origin:0 100%;transform:scale(clamp(1, calc(.366 / var(--zoom,1)), var(--maximo-titulo,1.7)))}'));
  assert.ok(css.includes('.no-pilula > .pilula-ascensao:not(.curta){transform:scale(clamp(1, calc(.61 / var(--zoom,1)), 1.5));transform-origin:50% 50%}'));
});
