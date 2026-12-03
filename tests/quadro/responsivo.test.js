// Telas pequenas: o dock cabe na tela, o cartao do mapa nao fica escondido atras dele, a faixa vazia da esquerda some,
// o menu do celular tem os nomes escritos, o modo claro e legivel e o balao do dock nunca fica cortado nem preso ao toque.
// O exemplo e montado UMA vez numa COPIA temporaria (a do repositorio nunca e tocada) e aberto pelo file:// em cada tamanho.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { montarQuadro } = require('../../scripts/quadro/montar-quadro');

const RAIZ_DO_EXEMPLO = path.join(__dirname, '..', '..', 'assets', 'quadro-infinito', 'exemplo', 'funnel-hacking');
const TAMANHOS = [[1920, 1080], [1280, 800], [1024, 768], [768, 1024], [390, 844], [360, 740]];

let tmp; let arquivo; let navegador;
test.before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'responsivo-quadro-'));
  const raiz = path.join(tmp, 'funnel-hacking');
  fs.cpSync(RAIZ_DO_EXEMPLO, raiz, { recursive: true });
  const resultado = await montarQuadro({ caso: path.join(raiz, 'clinica-sorriso-exemplo') });
  assert.deepStrictEqual(resultado.erros, []);
  arquivo = resultado.arquivo;
  navegador = await require('playwright').chromium.launch();
});
test.after(async () => {
  if (navegador) await navegador.close();
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

// Abre o quadro e espera de verdade: o motor avisa com data-pronto="1" e as fontes terminam de carregar (nada de pausa fixa).
async function abrir(largura, altura, opcoes = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, ...opcoes });
  const pagina = await contexto.newPage();
  pagina.errosDaPagina = [];
  pagina.on('pageerror', (e) => pagina.errosDaPagina.push(String(e)));
  await pagina.goto(pathToFileURL(arquivo).href);
  await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1', null, { timeout: 30000 });
  await pagina.evaluate(() => document.fonts.ready);
  await pagina.waitForSelector('.dock .item-dock');
  return { pagina, fechar: () => contexto.close() };
}

test('o dock cabe na tela e o mapa nao fica atras dele em todos os tamanhos', async () => {
  for (const [largura, altura] of TAMANHOS) {
    const { pagina, fechar } = await abrir(largura, altura);
    try {
      const m = await pagina.evaluate(() => {
        const ret = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
        return { dock: ret(document.querySelector('.dock')), mapa: ret(document.querySelector('wa-card.minimapa')),
          area: ret(document.getElementById('area-do-quadro')), vw: document.documentElement.clientWidth,
          rolagemDaPagina: document.documentElement.scrollWidth > document.documentElement.clientWidth };
      });
      const rotulo = `${largura}px`;
      assert.ok(m.dock.l >= -0.5 && m.dock.r <= m.vw + 0.5, `${rotulo}: o dock sai da tela (${m.dock.l}..${m.dock.r})`);
      assert.ok(!m.rolagemDaPagina, `${rotulo}: a pagina rola de lado`);
      const sobrepoe = !(m.mapa.r <= m.dock.l || m.mapa.l >= m.dock.r || m.mapa.b <= m.dock.t || m.mapa.t >= m.dock.b);
      assert.ok(!sobrepoe, `${rotulo}: o mapa esta atras do dock`);
      assert.ok(m.area.l <= 1, `${rotulo}: sobrou uma faixa vazia de ${m.area.l}px na esquerda`);
      assert.deepStrictEqual(pagina.errosDaPagina, [], `${rotulo}: erros na pagina`);
    } finally { await fechar(); }
  }
});

test('no celular, o menu dos tres riscos mostra o nome de cada item (nao so icones)', async () => {
  const { pagina, fechar } = await abrir(390, 844);
  try {
    assert.ok(!(await pagina.evaluate(() => document.querySelector('wa-page').classList.contains('menu-recolhido'))), 'o menu do celular ficou recolhido (so icones)');
    // o botao de tres riscos fica dentro da wa-page (shadow DOM): clica pelo seletor da parte, nao por coordenada
    await pagina.locator('wa-page').locator('[part~="navigation-toggle"]').click();
    await pagina.waitForFunction(() => document.querySelector('wa-page').hasAttribute('nav-open'));
    const visivel = await pagina.locator('wa-button.item-menu').first().evaluate((botao) => {
      const rotulo = botao.shadowRoot.querySelector('[part~=label]');
      return { largura: rotulo.getBoundingClientRect().width, texto: botao.textContent.trim() };
    });
    assert.ok(visivel.largura > 20 && visivel.texto.length > 2, `o item do menu esta sem nome (${JSON.stringify(visivel)})`);
  } finally { await fechar(); }
});

test('modo claro: nome do caso, marca e titulo do funil tem contraste legivel (>= 4.5) em 1920, 1440, 1024 e 390', async () => {
  for (const [largura, altura] of [[1920, 1080], [1440, 900], [1024, 768], [390, 844]]) {
    const { pagina, fechar } = await abrir(largura, altura);
    try {
      await pagina.evaluate(() => document.getElementById('botao-tema').click());
      await pagina.waitForFunction(() => document.documentElement.classList.contains('wa-light'));
      await pagina.evaluate(() => document.fonts.ready);
      const medidas = await pagina.evaluate(() => {
        const tela = document.createElement('canvas'); tela.width = tela.height = 1; const pincel = tela.getContext('2d', { willReadFrequently: true });
        const analisar = (c) => { pincel.clearRect(0, 0, 1, 1); pincel.fillStyle = '#000'; pincel.fillStyle = c; pincel.fillRect(0, 0, 1, 1); const [r, g, b, a] = pincel.getImageData(0, 0, 1, 1).data; return { r, g, b, a: a / 255 }; };
        const luz = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const fundoDe = (el) => { for (let e = el; e; e = e.parentElement) { const c = analisar(getComputedStyle(e).backgroundColor); if (c.a > 0.5) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
        const opacidadeDe = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
        const alvos = { 'nome do caso': '.pessoa-do-caso', 'marca': '.nome-marca', 'titulo do funil': '.titulo-funil' };
        return Object.entries(alvos).map(([nome, seletor]) => {
          const el = [...document.querySelectorAll(seletor)].find((e) => e.getBoundingClientRect().width > 0);
          if (!el) return { nome, ausente: true };
          const [claro, escuro] = [luz(analisar(getComputedStyle(el).color)), luz(fundoDe(el))].sort((a, b) => b - a);
          return { nome, contraste: (claro + 0.05) / (escuro + 0.05), opacidade: opacidadeDe(el) };
        });
      });
      for (const m of medidas) {
        if (m.ausente) continue; // a marca some no celular de proposito
        assert.ok(m.opacidade > 0.95, `${largura}px: "${m.nome}" ainda semi-transparente (${m.opacidade})`);
        assert.ok(m.contraste >= 4.5, `${largura}px, modo claro: "${m.nome}" com contraste ${m.contraste.toFixed(2)} (< 4.5)`);
      }
      assert.ok(medidas.filter((m) => !m.ausente).length >= 2, `${largura}px: achei poucos textos para medir`);
    } finally { await fechar(); }
  }
});

const lerBalao = (pagina) => pagina.evaluate(() => {
  const d = document.querySelector('.dica-do-dock'); const b = d.getBoundingClientRect(); const a = document.getElementById('area-do-quadro').getBoundingClientRect();
  return { opacidade: Number(getComputedStyle(d).opacity), texto: d.textContent, l: b.left, r: b.right, t: b.top, areaL: a.left, areaR: a.right, areaT: a.top, vw: document.documentElement.clientWidth };
});

test('o balao com o nome do botao do dock nunca fica cortado, mesmo com o dock rolando de lado', async () => {
  for (const [largura, altura] of [[1024, 768], [768, 1024], [390, 844]]) {
    const { pagina, fechar } = await abrir(largura, altura);
    try {
      for (const posicao of ['primeiro', 'ultimo']) {
        await pagina.evaluate((p) => { const d = document.querySelector('.dock'); d.scrollLeft = p === 'ultimo' ? d.scrollWidth : 0; }, posicao);
        const botao = pagina.locator('.dock .item-dock')[posicao === 'primeiro' ? 'first' : 'last']();
        await botao.hover();
        await pagina.waitForFunction(() => Number(getComputedStyle(document.querySelector('.dica-do-dock')).opacity) > 0.9);
        const r = await lerBalao(pagina);
        const rotulo = `${largura}px, botao ${posicao}`;
        assert.ok(r.texto.length > 2, `${rotulo}: o balao esta vazio`);
        assert.ok(r.l >= r.areaL - 0.5 && r.r <= Math.min(r.areaR, r.vw) + 0.5 && r.t >= r.areaT - 0.5, `${rotulo}: o balao sai da area visivel (${JSON.stringify(r)})`);
      }
    } finally { await fechar(); }
  }
});

test('toque num botao do dock nao deixa o balao preso; o teclado (Tab) continua mostrando', async () => {
  const { pagina, fechar } = await abrir(390, 844, { hasTouch: true, isMobile: true });
  try {
    const opacidade = () => pagina.evaluate(() => Number(getComputedStyle(document.querySelector('.dica-do-dock')).opacity));
    await pagina.locator('.dock .item-dock').nth(1).tap();
    await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1');
    await pagina.waitForTimeout(400); // a transicao de 0,15 s do balao termina (so se espera o tempo da propria animacao)
    assert.strictEqual(await opacidade(), 0, 'depois do toque o balao ficou visivel');
    // teclado: foco por Tab no primeiro botao do dock
    await pagina.evaluate(() => { document.activeElement && document.activeElement.blur(); });
    await pagina.locator('.dock .item-dock').first().focus();
    await pagina.keyboard.press('Tab');
    await pagina.keyboard.press('Shift+Tab');
    await pagina.waitForFunction(() => Number(getComputedStyle(document.querySelector('.dica-do-dock')).opacity) > 0.9);
    const r = await lerBalao(pagina);
    assert.ok(r.texto.length > 2, 'o balao do teclado esta vazio');
  } finally { await fechar(); }
});

test('o quadro sempre abre no modo noturno: o modo claro vale so durante a visita (nada fica lembrado)', async () => {
  const { pagina, fechar } = await abrir(1440, 900);
  try {
    await pagina.evaluate(() => document.getElementById('botao-tema').click());
    await pagina.waitForFunction(() => document.documentElement.classList.contains('modo-claro'));
    await pagina.reload();
    await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1', null, { timeout: 30000 });
    const depois = await pagina.evaluate(() => ({ escuro: document.documentElement.classList.contains('wa-dark'),
      claro: document.documentElement.classList.contains('modo-claro'), lembrado: localStorage.getItem('quadro-modo-claro') }));
    assert.deepStrictEqual(depois, { escuro: true, claro: false, lembrado: null });
    // memoria velha de versoes anteriores e apagada ao abrir
    await pagina.evaluate(() => localStorage.setItem('quadro-modo-claro', '1'));
    await pagina.reload();
    await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1', null, { timeout: 30000 });
    assert.deepStrictEqual(await pagina.evaluate(() => [document.documentElement.classList.contains('modo-claro'), localStorage.getItem('quadro-modo-claro')]), [false, null]);
  } finally { await fechar(); }
});
