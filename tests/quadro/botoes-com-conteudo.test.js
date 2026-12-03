// Botoes com icone e/ou duas linhas (ex.: "VER NO FUNIL" + nome da etapa, na gaveta): o botao cresce com o conteudo,
// o texto fica centrado na altura (mesma folga em cima e embaixo), o icone fica centrado com o texto e nada sai do botao.
// Confere TODO botao que aparece na gaveta (abrindo a gaveta de cada cartao do quadro) com a gaveta de 400 e 480 px,
// e os botoes do dock (icone e nome dentro do botao). O exemplo e montado numa COPIA temporaria.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { montarQuadro } = require('../../scripts/quadro/montar-quadro');

const RAIZ_DO_EXEMPLO = path.join(__dirname, '..', '..', 'assets', 'quadro-infinito', 'exemplo', 'funnel-hacking');

let tmp; let arquivo; let navegador;
test.before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'botoes-conteudo-'));
  const raiz = path.join(tmp, 'funnel-hacking');
  fs.cpSync(RAIZ_DO_EXEMPLO, raiz, { recursive: true });
  const resultado = await montarQuadro({ caso: path.join(raiz, 'clinica-sorriso-exemplo') });
  arquivo = resultado.arquivo;
  assert.ok(fs.existsSync(arquivo), `o quadro do exemplo nao foi montado: ${JSON.stringify(resultado.erros)}`);
  navegador = await require('playwright').chromium.launch();
});
test.after(async () => {
  if (navegador) await navegador.close();
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

// Espera a tela parar: nenhuma animacao finita rodando (deslize do quadro, gaveta abrindo/fechando) e os wa-button
// da gaveta ja desenhados. As animacoes infinitas (leads ao vivo) nao contam. Nada de pausa fixa.
async function esperarQuieto(pagina, condicao = '') {
  await pagina.waitForFunction(new Function(`
    const quieto = document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity);
    const desenhados = [...document.querySelectorAll('#gaveta wa-button')].every((b) => b.shadowRoot && b.shadowRoot.querySelector('[part~="button"]'));
    return quieto && desenhados && (${condicao || 'true'});`), null, { timeout: 15000 });
  await pagina.evaluate(() => Promise.all([...document.querySelectorAll('#gaveta, #gaveta wa-button')].map((e) => e.updateComplete)));
}

// Mede um botao (wa-button pela parte "button" da sombra; botao comum por ele mesmo). Devolve os problemas achados.
function medirBotoes(seletor) {
  const problemas = [];
  const caixa = (e) => e.getBoundingClientRect();
  const textoDe = (b) => b.textContent.trim().replace(/\s+/g, ' ').slice(0, 50);
  for (const b of document.querySelectorAll(seletor)) {
    const parte = b.shadowRoot ? b.shadowRoot.querySelector('[part~="button"]') : b;
    if (!parte) continue;
    const p = caixa(parte);
    if (!p.width || !p.height) continue;
    const nome = textoDe(b);
    if (parte.scrollWidth > parte.clientWidth + 1 || parte.scrollHeight > parte.clientHeight + 1) problemas.push(`${nome}: conteudo maior que o botao`);
    // caixa do texto (todas as linhas) e do icone
    const faixa = document.createRange();
    faixa.selectNodeContents(b);
    const linhas = [...faixa.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!linhas.length) continue;
    const topo = Math.min(...linhas.map((r) => r.top)); const base = Math.max(...linhas.map((r) => r.bottom));
    const esquerda = Math.min(...linhas.map((r) => r.left)); const direita = Math.max(...linhas.map((r) => r.right));
    if (topo < p.top - 0.5 || base > p.bottom + 0.5 || esquerda < p.left - 0.5 || direita > p.right + 0.5) problemas.push(`${nome}: texto sai do botao`);
    const folgaDeCima = topo - p.top; const folgaDeBaixo = p.bottom - base;
    const duasLinhas = new Set(linhas.map((r) => Math.round(r.top))).size > 1;
    if (duasLinhas && (folgaDeBaixo < 3 || Math.abs(folgaDeCima - folgaDeBaixo) > 4)) {
      problemas.push(`${nome}: texto fora do centro (folga em cima ${folgaDeCima.toFixed(1)}px, embaixo ${folgaDeBaixo.toFixed(1)}px)`);
    }
    const icone = b.querySelector('wa-icon[slot="start"]');
    if (icone && duasLinhas) {
      const i = caixa(icone);
      if (Math.abs((i.top + i.bottom) / 2 - (topo + base) / 2) > 3) problemas.push(`${nome}: icone fora do centro do texto`);
    }
  }
  return problemas;
}

test('gaveta (400 e 480 px) e dock: todo botao cresce com o conteudo, centrado, nada sai dele', async () => {
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 } });
  const pagina = await contexto.newPage();
  try {
    await pagina.goto(pathToFileURL(arquivo).href);
    await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1', null, { timeout: 30000 });
    await pagina.evaluate(() => document.fonts.ready);
    await esperarQuieto(pagina);
    const todos = [];
    // dock: icone em cima, nome embaixo; os dois inteiros dentro do botao (o selo NOVO no canto e o balao sao de proposito)
    todos.push(...(await pagina.evaluate(() => [...document.querySelectorAll('.dock .item-dock')].flatMap((b) => {
      const c = b.getBoundingClientRect();
      return [...b.querySelectorAll('wa-icon, .nome-dock')].filter((e) => { const r = e.getBoundingClientRect();
        return r.width && (r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5); })
        .map(() => `dock: ${b.textContent.trim()}: icone ou nome sai do botao`);
    }))));
    // botoes do proprio quadro (Transcricao, abas das pilhas, botoes dos cartoes), vistos de perto
    /* global centralizarNo */
    const regioes = await pagina.evaluate(() => [...document.querySelectorAll('section.regiao[data-regiao]')].map((r) => r.dataset.regiao));
    assert.ok(regioes.length > 3, `poucas regioes: ${regioes}`);
    for (const regiao of regioes) {
      await pagina.evaluate((id) => centralizarNo(id, 0.9), regiao);
      await esperarQuieto(pagina);
      todos.push(...(await pagina.evaluate(medirBotoes, `section.regiao[data-regiao="${regiao}"] wa-button`)).map((p) => `quadro ${regiao}: ${p}`));
    }
    const quantos = await pagina.evaluate(() => document.querySelectorAll('.botao-degrau, .botao-cartao, .botao-ponta').length);
    let gavetasAbertas = 0;
    for (const largura of [400, 480]) {
      for (let i = 0; i < quantos; i++) {
        await pagina.evaluate((px) => { const g = document.getElementById('gaveta'); g.style.setProperty('--size', `${px}px`); g.open = false; }, largura);
        await esperarQuieto(pagina, "!document.getElementById('gaveta').open");
        const abriu = await pagina.evaluate((indice) => {
          document.querySelectorAll('.botao-degrau, .botao-cartao, .botao-ponta')[indice].click();
          return document.getElementById('gaveta').open;
        }, i);
        if (!abriu) continue;
        gavetasAbertas++;
        await esperarQuieto(pagina, "document.getElementById('gaveta').open");
        todos.push(...(await pagina.evaluate(medirBotoes, '#gaveta wa-button')).map((p) => `gaveta ${largura}px (cartao ${i}): ${p}`));
      }
    }
    assert.ok(gavetasAbertas > 4, `poucas gavetas abertas (${gavetasAbertas}): o teste nao esta clicando nos cartoes`);
    assert.deepStrictEqual([...new Set(todos)], []);
  } finally { await contexto.close(); }
});
