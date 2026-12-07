// A tela da lista de casos (CASOS-HACKEADOS.html) aberta no navegador de verdade: so o ultimo caso fica em destaque,
// o resto vai em cartoes pequenos agrupados por mes (do mais novo ao mais antigo), sem borda grossa, sem ID numerico
// como empresa, sem dominio em caixa alta, botoes com a receita do quadro, sempre no modo noturno e sem rolar de lado.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { montarListaDeCasos } = require('../../scripts/quadro/montar-lista-de-casos');

function escrever(raiz, relativo, conteudo) {
  const alvo = path.join(raiz, ...relativo.split('/'));
  fs.mkdirSync(path.dirname(alvo), { recursive: true });
  fs.writeFileSync(alvo, conteudo);
}

let tmp; let arquivo; let navegador;
test.before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tela-lista-'));
  const raiz = path.join(tmp, 'Pasta Exemplo FH');
  // o mais recente de todos NAO tem quadro: fica na grade; o destaque e o mais recente COM quadro novo
  escrever(raiz, 'ultimo/_estado.md', 'Alvo: Caso Mais Novo\nNicho: teste\n[2026-12-02 10:00] x\n');
  escrever(raiz, 'ultimo/anuncios/a.mp4', 'x');
  // so o _estado.md (nada pesquisado): nao aparece
  escrever(raiz, 'vazio/_estado.md', 'Alvo: Caso Vazio\n[2026-12-03 10:00] x\n');
  escrever(raiz, 'com-quadro/_estado.md', '[2026-12-01 10:00] x\n');
  escrever(raiz, 'com-quadro/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'Pessoa Repetida', empresa: 'Página anunciante 102546286055639' } }));
  escrever(raiz, 'com-quadro/QUADRO-INFINITO-X.html', '<html></html>');
  escrever(raiz, 'com-quadro/objetivo-4-funis/screenshots/p1.png', 'x');
  escrever(raiz, 'outra-loja/_estado.md', '[2026-11-15 10:00] x\n');
  escrever(raiz, 'outra-loja/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'Pessoa Repetida', empresa: 'Loja Exemplo' } }));
  escrever(raiz, 'dominio/_estado.md', '[2026-10-03 10:00] x\n');
  escrever(raiz, 'dominio/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'site-example.com.br', empresa: 'Site-Example.COM.br' } }));
  escrever(raiz, 'dominio/QUADRO-INFINITO-D.html', '<html></html>');
  // nomes e empresa compridos (quebram linha dentro do cartao pequeno; o cartao nao pode alargar a coluna no celular)
  escrever(raiz, 'longo/_estado.md', '[2026-10-01 10:00] x\n');
  escrever(raiz, 'longo/quadro/caso.json', JSON.stringify({ identidade: { pessoa: 'siteexampledenomecomprido.com.br', empresa: 'Produtos Estrangeiros Exemplares (PEE)', descricao: 'Produtos estrangeiros exemplares (infoproduto de dropshipping e importacao)' } }));
  arquivo = montarListaDeCasos(raiz).arquivo;
  navegador = await require('playwright').chromium.launch();
});
test.after(async () => {
  if (navegador) await navegador.close();
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

async function abrir(largura, altura) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura } });
  const pagina = await contexto.newPage();
  pagina.erros = [];
  pagina.on('pageerror', (e) => pagina.erros.push(String(e)));
  await pagina.goto(pathToFileURL(arquivo).href);
  await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1', null, { timeout: 30000 });
  return { pagina, fechar: () => contexto.close() };
}

test('so o ultimo caso COM quadro fica em destaque; os outros em cartoes pequenos por mes; caso vazio some', async () => {
  const { pagina, fechar } = await abrir(1440, 900);
  try {
    const tela = await pagina.evaluate(() => ({
      destaques: [...document.querySelectorAll('.cartao-caso.destaque .nome-caso')].map((e) => e.firstChild.textContent.trim()),
      tituloDoDestaque: (document.querySelector('[data-grupo="destaque"] .rotulo-grupo') || {}).textContent,
      seloDoDestaque: (document.querySelector('.cartao-caso.destaque .selos wa-badge') || {}).textContent,
      grupos: [...document.querySelectorAll('.grupo:not([data-grupo="destaque"])')].map((g) => ({
        mes: g.querySelector('.rotulo-grupo').firstChild.textContent.trim(),
        nomes: [...g.querySelectorAll('.cartao-caso .nome-caso')].map((e) => e.textContent.trim()),
      })),
      pequenosComBordaGrossa: [...document.querySelectorAll('wa-card.cartao-caso')]
        .filter((c) => parseFloat(getComputedStyle(c).borderLeftWidth) > 1.5 || parseFloat(getComputedStyle(c).borderTopWidth) > 2.5).length,
      pequenos: document.querySelectorAll('.grade-casos wa-card.cartao-caso').length,
      rodape: document.getElementById('rodape').textContent,
    }));
    assert.deepStrictEqual(tela.destaques, ['Pessoa Repetida']);
    assert.strictEqual(tela.tituloDoDestaque, 'Último quadro montado');
    assert.strictEqual(tela.seloDoDestaque, 'Último quadro montado');
    assert.ok(!tela.grupos.some((g) => g.nomes.includes('CASO VAZIO') || g.nomes.includes('Caso Vazio')), 'caso sem material apareceu');
    assert.deepStrictEqual(tela.grupos.map((g) => g.mes), ['dezembro de 2026', 'novembro de 2026', 'outubro de 2026']);
    assert.deepStrictEqual(tela.grupos.map((g) => g.nomes), [['Caso Mais Novo'], ['Pessoa Repetida'], ['site-example.com.br', 'siteexampledenomecomprido.com.br']]);
    assert.strictEqual(tela.pequenos, 4);
    assert.strictEqual(tela.pequenosComBordaGrossa, 0, 'cartao com borda grossa');
    assert.ok(tela.rodape.startsWith('Lido das pastas de Pasta Exemplo FH (sem alterar nada) em '), tela.rodape);
    assert.deepStrictEqual(pagina.erros, []);
  } finally { await fechar(); }
});

test('empresa: sem ID numerico; dominio em minusculo e nome-dominio sem caixa alta; mesma pessoa com o que diferencia', async () => {
  const { pagina, fechar } = await abrir(1440, 900);
  try {
    const cartoes = await pagina.evaluate(() => [...document.querySelectorAll('wa-card.cartao-caso')].map((c) => {
      const nome = c.querySelector('.nome-caso');
      const empresa = c.querySelector('.empresa-caso');
      return { nome: nome.firstChild.textContent.trim(), caixaDoNome: getComputedStyle(nome).textTransform,
        empresa: empresa ? empresa.textContent.trim() : '', caixaDaEmpresa: empresa ? getComputedStyle(empresa).textTransform : '' };
    }));
    assert.ok(!cartoes.some((c) => /\d{10}/.test(c.empresa)), JSON.stringify(cartoes));
    const dominio = cartoes.find((c) => c.nome === 'site-example.com.br');
    assert.strictEqual(dominio.caixaDoNome, 'none');
    assert.strictEqual(dominio.empresa, 'site-example.com.br');
    assert.notStrictEqual(dominio.caixaDaEmpresa, 'uppercase');
    const repetidos = cartoes.filter((c) => c.nome === 'Pessoa Repetida');
    assert.strictEqual(repetidos.length, 2);
    assert.ok(repetidos.every((c) => c.empresa), 'os dois cartoes da mesma pessoa mostram o que os diferencia');
    assert.notStrictEqual(repetidos[0].empresa, repetidos[1].empresa);
  } finally { await fechar(); }
});

test('botoes com a receita do quadro: cantos de 8px, sem subir nem afundar, sombra interna vai para cima no clique', async () => {
  const { pagina, fechar } = await abrir(1440, 900);
  try {
    const botao = pagina.locator('.destaque wa-button.botao-entrar');
    const estilo = () => botao.evaluate((b) => { const s = getComputedStyle(b.shadowRoot.querySelector('[part~="button"]'));
      return { raio: s.borderTopLeftRadius, sombra: s.boxShadow, transform: s.transform }; });
    const repouso = await estilo();
    assert.strictEqual(repouso.raio, '8px');
    assert.ok(/inset/.test(repouso.sombra) && /-4px/.test(repouso.sombra), repouso.sombra);
    const caixa = await botao.boundingBox();
    await pagina.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await pagina.mouse.down();
    // espera o estado de clique chegar ao fim (sombra interna de cima, transicao terminada), sem pausa fixa
    await pagina.waitForFunction(() => {
      const parte = document.querySelector('.destaque wa-button.botao-entrar').shadowRoot.querySelector('[part~="button"]');
      return /^rgb\([^)]*\) 0px 4px 4px 0px inset/.test(getComputedStyle(parte).boxShadow) && !parte.getAnimations().some((a) => a.playState === 'running');
    }, null, { timeout: 5000 });
    const clique = await estilo();
    // solta FORA do botao: o botao e um link e soltar em cima abriria o quadro
    await pagina.mouse.move(2, 2);
    await pagina.mouse.up();
    assert.ok(/inset/.test(clique.sombra) && / 4px 4px/.test(clique.sombra), clique.sombra);
    assert.ok(clique.transform === 'none' || clique.transform === 'matrix(1, 0, 0, 1, 0, 0)', clique.transform);
  } finally { await fechar(); }
});

test('sempre abre no modo noturno; o modo claro vale so na visita', async () => {
  const { pagina, fechar } = await abrir(1440, 900);
  try {
    await pagina.evaluate(() => localStorage.setItem('quadro-modo-claro', '1'));
    await pagina.reload();
    await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1');
    assert.ok(await pagina.evaluate(() => document.documentElement.classList.contains('wa-dark')));
    await pagina.click('#botao-tema');
    assert.ok(await pagina.evaluate(() => document.documentElement.classList.contains('modo-claro') && document.documentElement.classList.contains('wa-light')));
    await pagina.reload();
    await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1');
    assert.deepStrictEqual(await pagina.evaluate(() => [document.documentElement.classList.contains('wa-dark'), localStorage.getItem('quadro-modo-claro')]), [true, null]);
  } finally { await fechar(); }
});

test('1440, 1024 e 390: nada rola de lado e nenhum cartao sai da tela; no celular, uma coluna', async () => {
  for (const [largura, altura] of [[1440, 900], [1024, 800], [390, 844]]) {
    const { pagina, fechar } = await abrir(largura, altura);
    try {
      const m = await pagina.evaluate(() => ({
        rola: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        fora: [...document.querySelectorAll('wa-card.cartao-caso, wa-button')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.left < -0.5 || b.right > innerWidth + 0.5); }).length,
        colunas: getComputedStyle(document.querySelector('.grade-casos')).gridTemplateColumns.split(' ').length,
        // cabecalho: o titulo nao passa por cima do botao de tema nem do logo
        tituloInvade: document.querySelector('.pessoa-do-caso').getBoundingClientRect().right > document.getElementById('botao-tema').getBoundingClientRect().left,
      }));
      assert.ok(!m.rola, `${largura}px: a pagina rola de lado`);
      assert.strictEqual(m.fora, 0, `${largura}px: algo saiu da tela`);
      if (largura === 390) assert.strictEqual(m.colunas, 1);
      assert.ok(!m.tituloInvade, `${largura}px: o titulo passa por cima do botao de tema`);
      assert.deepStrictEqual(pagina.erros, []);
    } finally { await fechar(); }
  }
});

test('o botao so faz uma coisa: "Entrar no quadro" (link direto, sem menu nem seta); caso sem quadro nao tem botao; o unico menu e o dos tres pontinhos (Excluir caso)', async () => {
  const { pagina, fechar } = await abrir(1440, 900);
  try {
    const cartoes = await pagina.evaluate(() => [...document.querySelectorAll('wa-card.cartao-caso')].map((c) => ({
      nome: c.querySelector('.nome-caso').textContent.trim(),
      botoes: [...c.querySelectorAll('wa-button')].filter((b) => !b.closest('.menu-do-caso')).map((b) => ({ texto: b.textContent.trim(), href: b.getAttribute('href') || '', seta: b.hasAttribute('with-caret') })),
      menus: c.querySelectorAll('wa-dropdown:not(.menu-do-caso)').length,
      opcoes: [...c.querySelectorAll('.menu-do-caso wa-dropdown-item')].map((i) => i.textContent.trim()),
      nota: (c.textContent.match(/quadro novo ainda não montado/) || [''])[0],
    })));
    assert.ok(cartoes.every((c) => c.menus === 0), 'sobrou menu de opcoes');
    assert.ok(cartoes.every((c) => c.opcoes.length === 1 && c.opcoes[0] === 'Excluir caso'), 'tres pontinhos com uma opcao so: Excluir caso');
    const comQuadro = cartoes.find((c) => c.nome === 'site-example.com.br');
    assert.deepStrictEqual(comQuadro.botoes, [{ texto: 'Entrar no quadro', href: 'dominio/QUADRO-INFINITO-D.html', seta: false }]);
    const semQuadro = cartoes.find((c) => c.nome === 'Caso Mais Novo');
    assert.deepStrictEqual(semQuadro.botoes, []);
    assert.strictEqual(semQuadro.nota, 'quadro novo ainda não montado');
  } finally { await fechar(); }
});
