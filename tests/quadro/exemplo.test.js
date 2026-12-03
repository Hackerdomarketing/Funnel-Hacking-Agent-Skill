// Testa o caso de exemplo ficticio (assets/quadro-infinito/exemplo/) e o caso pesquisado so em parte.
// O exemplo e montado numa COPIA temporaria: nada gerado (miniaturas, HTML, lista) entra na pasta do repositorio.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { montarQuadro } = require('../../scripts/quadro/montar-quadro');
const { MOSAICO_PADRAO, MENU_PADRAO } = require('../../assets/quadro-infinito/motor/adaptador.js');

const RAIZ_DO_EXEMPLO = path.join(__dirname, '..', '..', 'assets', 'quadro-infinito', 'exemplo', 'funnel-hacking');
const NOME_DO_CASO = 'clinica-sorriso-exemplo';
const PASTA_DO_CASO = path.join(RAIZ_DO_EXEMPLO, NOME_DO_CASO);
const PECAS = ['caso', 'funil', 'escada', 'anuncios', 'vsls', 'prints', 'produtos', 'diagnostico', 'concorrentes', 'pontas', 'anotacoes'];
const REGIOES_DO_MOSAICO = MOSAICO_PADRAO.flat(2);

function todosOsArquivos(pasta) {
  if (!fs.existsSync(pasta)) return [];
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap((d) => {
    const cheio = path.join(pasta, d.name);
    return d.isDirectory() ? todosOsArquivos(cheio) : [cheio];
  });
}

// Copia a raiz do exemplo (caso + ponta) para uma pasta temporaria e monta la.
async function montarCopiaDoExemplo() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exemplo-quadro-'));
  const raiz = path.join(tmp, 'funnel-hacking');
  fs.cpSync(RAIZ_DO_EXEMPLO, raiz, { recursive: true });
  const resultado = await montarQuadro({ caso: path.join(raiz, NOME_DO_CASO) });
  return Object.assign({ tmp, raiz }, resultado);
}

async function abrirNoNavegador(navegador, arquivo, hash = '') {
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  const errosDaPagina = [];
  const pedidosDeRede = [];
  pagina.on('pageerror', (e) => errosDaPagina.push(String(e)));
  await pagina.route(/^https?:\/\//, (rota) => { pedidosDeRede.push(rota.request().url()); return rota.abort(); });
  await pagina.goto(pathToFileURL(arquivo).href + hash);
  await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1', null, { timeout: 30000 });
  return { pagina, errosDaPagina, pedidosDeRede };
}

// ---------- o exemplo no disco (sem navegador) ----------

test('exemplo: as 11 pecas da ficha, pasta de pesquisa com midias geradas e uma ponta ao lado', () => {
  for (const peca of PECAS) assert.ok(fs.existsSync(path.join(PASTA_DO_CASO, 'quadro', `${peca}.json`)), `falta quadro/${peca}.json`);
  assert.ok(fs.existsSync(path.join(PASTA_DO_CASO, '_estado.md')));
  const arquivos = todosOsArquivos(PASTA_DO_CASO);
  const prints = arquivos.filter((a) => /\.png$/i.test(a));
  const videos = arquivos.filter((a) => /\.(mp4|webm)$/i.test(a));
  const transcricoes = arquivos.filter((a) => /\.txt$/i.test(a));
  const mapas = arquivos.filter((a) => /[\\/]funil-[^\\/]+\.md$/i.test(a));
  assert.ok(prints.length >= 8, `${prints.length} prints`);
  assert.strictEqual(videos.length, 2, videos.join('\n'));
  assert.strictEqual(transcricoes.length, 2, transcricoes.join('\n'));
  assert.strictEqual(mapas.length, 1, mapas.join('\n'));

  // a ponta e uma pasta irma, citada no pontas.json
  const pontas = JSON.parse(fs.readFileSync(path.join(PASTA_DO_CASO, 'quadro', 'pontas.json'), 'utf8'));
  const comPasta = pontas.lista.filter((p) => p.pasta);
  assert.ok(comPasta.length >= 1);
  for (const p of comPasta) {
    assert.match(p.pasta, /^\.\.\//);
    assert.ok(fs.statSync(path.resolve(PASTA_DO_CASO, p.pasta)).isDirectory(), p.pasta);
  }

  // nada gerado pelo montador dentro do repositorio
  const pastasDoExemplo = fs.readdirSync(RAIZ_DO_EXEMPLO);
  assert.ok(!pastasDoExemplo.includes('CASOS-HACKEADOS.html'), 'lista de casos gerada dentro do repositorio');
  for (const nome of pastasDoExemplo) {
    const pasta = path.join(RAIZ_DO_EXEMPLO, nome);
    if (!fs.statSync(pasta).isDirectory()) continue;
    assert.ok(!fs.existsSync(path.join(pasta, 'quadro', 'miniaturas')), `${nome}/quadro/miniaturas gerada no repositorio`);
    assert.ok(!fs.readdirSync(pasta).some((a) => /^QUADRO-INFINITO-.*\.html$/.test(a)), `${nome}: HTML gerado no repositorio`);
  }

  // leve: o exemplo vai junto com a skill
  const bytes = todosOsArquivos(RAIZ_DO_EXEMPLO).filter((a) => /\.(png|jpe?g|mp4|webm)$/i.test(a)).reduce((s, a) => s + fs.statSync(a).size, 0);
  assert.ok(bytes < 3 * 1024 * 1024, `midias do exemplo com ${(bytes / 1048576).toFixed(2)} MB (limite 3 MB)`);
});

test('exemplo: so dados ficticios (enderecos example.com/.org), sem sugestao de copiar e sem numero de pixel/GTM', () => {
  const textos = todosOsArquivos(RAIZ_DO_EXEMPLO).filter((a) => /\.(json|md|txt)$/i.test(a)).map((a) => [path.relative(RAIZ_DO_EXEMPLO, a), fs.readFileSync(a, 'utf8')]);
  assert.ok(textos.length > 12);
  for (const [nome, texto] of textos) {
    // todo dominio citado termina em example.com / example.org (subdominios valem)
    const dominios = texto.match(/\b(?:[a-z0-9-]+\.)+(?:com|org|net|br|io)(?:\.br)?\b/gi) || [];
    const reais = dominios.filter((d) => !/(^|\.)example\.(com|org)$/i.test(d));
    assert.deepStrictEqual(reais, [], `${nome} cita dominio que nao e de exemplo`);
    assert.ok(!/promessa quebrada/i.test(texto), `${nome}: "promessa quebrada"`);
    assert.ok(!/\b(copi(e|ar|em)|modele|modelar|modelável)\b/i.test(texto), `${nome}: sugere copiar/modelar`);
    assert.ok(!/GTM-[A-Z0-9]{4,}/.test(texto) && !/pixels?[\s\S]{0,24}?\d{12,17}/i.test(texto), `${nome}: numero de pixel/GTM`);
  }
});

// ---------- o exemplo montado e aberto no navegador ----------

test('exemplo monta sem erro e abre pelo file:// com todas as regioes, fontes, imagens, gaveta e leads', async (t) => {
  const montado = await montarCopiaDoExemplo();
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  t.after(async () => { await navegador.close(); fs.rmSync(montado.tmp, { recursive: true, force: true }); });

  assert.deepStrictEqual(montado.erros, []);
  assert.ok(fs.existsSync(montado.arquivo));
  assert.ok(fs.existsSync(path.join(montado.raiz, 'CASOS-HACKEADOS.html')));

  const { pagina, errosDaPagina, pedidosDeRede } = await abrirNoNavegador(navegador, montado.arquivo);

  await t.test('todas as regioes do mosaico existem e o dock tem os 13 itens', async () => {
    const regioes = await pagina.evaluate(() => [...document.querySelectorAll('#mundo .regiao[data-regiao]')].map((r) => r.dataset.regiao));
    for (const chave of REGIOES_DO_MOSAICO) assert.ok(regioes.includes(chave), `falta a regiao ${chave}`);
    const dock = await pagina.evaluate(() => [...document.querySelectorAll('.item-dock')].map((b) => b.dataset.regiao));
    assert.deepStrictEqual(dock.sort(), MENU_PADRAO.map((m) => m.regiao).sort());
  });

  await t.test('legenda dos prints de uma etapa traz o nome do arquivo (caminho inteiro na ficha)', async () => {
    const legendas = await pagina.evaluate(() => [...document.querySelectorAll('.regiao[data-regiao="funis"] wa-lightbox-item')].map((i) => i.getAttribute('caption') || ''));
    assert.ok(legendas.some((l) => l.includes('print 05-vsl-celular')), legendas.join(' | '));
    assert.ok(!legendas.some((l) => / print obj\b/.test(l)), 'legenda com "print obj"');
  });

  await t.test('funis: 2 linhas, 3 funis, pilula de ascensao, quebra tecnica e ficha hackeada nos cartoes', async () => {
    const r = await pagina.evaluate(() => ({
      titulos: [...document.querySelectorAll('.titulo-funil')].map((x) => ({ texto: x.querySelector('h3').textContent, top: parseFloat(x.style.top) })),
      ascensao: document.querySelectorAll('.no-pilula .pilula-ascensao').length,
      quebradas: document.querySelectorAll('.cartao-pagina.quebrada').length,
      selosFicha: document.querySelectorAll('.cartao-pagina .selo-ficha').length,
      anotacoes: document.querySelectorAll('.regiao [class*="marca"], .regiao svg').length,
    }));
    assert.ok(r.titulos.length >= 3, JSON.stringify(r.titulos));
    assert.ok(new Set(r.titulos.map((x) => x.top)).size >= 2, 'os funis ocupam pelo menos 2 linhas');
    assert.ok(r.ascensao >= 1, 'pilula de ascensao');
    assert.ok(r.quebradas >= 1, 'quebra tecnica');
    assert.ok(r.selosFicha >= 1, 'selo "Ficha hackeada" em cartao');
  });

  await t.test('icones desenhados, fontes carregadas e toda imagem visivel carregada', async () => {
    await pagina.waitForFunction(() => [...document.querySelectorAll('wa-icon')].every((i) => i.shadowRoot && i.shadowRoot.querySelector('svg')), null, { timeout: 15000 }).catch(() => {});
    const semDesenho = await pagina.evaluate(() => [...document.querySelectorAll('wa-icon')].filter((i) => !(i.shadowRoot && i.shadowRoot.querySelector('svg'))).map((i) => i.getAttribute('name')));
    assert.deepStrictEqual(semDesenho, []);
    assert.ok(await pagina.evaluate(() => document.fonts.check("20px 'Covered By Your Grace'")));
    assert.ok(await pagina.evaluate(() => document.fonts.check("900 20px 'Archivo'")));
    const quebradas = await pagina.evaluate(async () => {
      const imagens = [...document.querySelectorAll('img')].filter((i) => i.getClientRects().length);
      await Promise.all(imagens.map((i) => (i.complete ? null : new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))));
      return imagens.filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => (i.getAttribute('src') || '').slice(0, 90));
    });
    assert.deepStrictEqual(quebradas, []);
    assert.ok(await pagina.evaluate(() => document.querySelectorAll('img').length) > 10);
  });

  await t.test('transcricao abre na gaveta com o texto embutido', async () => {
    await pagina.evaluate(() => document.querySelector('.regiao[data-regiao="criativos"] [data-transcricao]').click());
    const texto = await pagina.evaluate(() => document.getElementById('gaveta-conteudo').textContent);
    assert.ok(!texto.includes('Texto não encontrado'), texto.slice(0, 200));
    assert.ok(texto.length > 200, texto);
    await pagina.evaluate(() => { document.getElementById('gaveta').open = false; });
    await pagina.evaluate(() => document.querySelector('.regiao[data-regiao="vsls"] [data-transcricao]').click());
    const daVsl = await pagina.evaluate(() => document.getElementById('gaveta-conteudo').textContent);
    assert.ok(!daVsl.includes('Texto não encontrado') && daVsl.length > 200, daVsl.slice(0, 200));
    await pagina.evaluate(() => { document.getElementById('gaveta').open = false; });
  });

  // poucos criativos (menos que os 5 que cabem na janela): a faixa fica parada, sem a copia repetida ao lado;
  // criativos em imagem nao sao contados como "videos"
  await t.test('criativos: faixa curta fica parada (sem repeticao) e o numero-chave diz "criativos"', async () => {
    const r = await pagina.evaluate(() => {
      const bloco = document.querySelector('.regiao[data-regiao="criativos"]');
      return {
        faixas: [...bloco.querySelectorAll('.janela-faixa')].map((j) => ({ itens: j.querySelectorAll('.tile:not(.copia)').length, copias: j.querySelectorAll('.tile.copia').length, parada: j.classList.contains('parada') })),
        chave: bloco.querySelector('.numero-chave').textContent,
      };
    });
    assert.ok(r.faixas.length >= 2, JSON.stringify(r));
    for (const f of r.faixas) if (f.itens < 5) assert.deepStrictEqual({ copias: f.copias, parada: f.parada }, { copias: 0, parada: true }, JSON.stringify(r.faixas));
    assert.match(r.chave, /3\s*criativos/);
  });

  // a historia do exemplo bate com as midias medidas: VSL de 12:40 e escada que sobe de R$ 97 a R$ 12.000
  await t.test('historia coerente: VSL medida em 12:40 e escada de R$ 97 a R$ 12.000', async () => {
    const r = await pagina.evaluate(() => ({
      vsl: document.querySelector('.regiao[data-regiao="vsls"] .tile-vsl .duracao').textContent.trim(),
      escada: document.querySelector('.regiao[data-regiao="escada"] .numero-chave').textContent.replace(/\s+/g, ' '),
    }));
    assert.strictEqual(r.vsl, '12:40');
    assert.match(r.escada, /R\$ 97 → R\$ 12\.000/);
  });

  await t.test('clicar num degrau mostra a ficha hackeada; a ponta abre com o mapa do funil', async () => {
    await pagina.evaluate(() => document.querySelector('.botao-degrau').click());
    assert.ok(await pagina.evaluate(() => !!document.querySelector('#gaveta-conteudo .ficha-hackeada')));
    await pagina.evaluate(() => { document.getElementById('gaveta').open = false; });
    await pagina.evaluate(() => document.querySelector('[data-ponta]').click());
    const ponta = await pagina.evaluate(() => document.getElementById('gaveta-conteudo').textContent);
    assert.ok(/Mapa do funil/.test(ponta) && !ponta.includes('Texto não encontrado'), ponta.slice(0, 300));
    await pagina.evaluate(() => { document.getElementById('gaveta').open = false; });
  });

  await t.test('leads animados (canvas) e marcas a mao desenhadas', async () => {
    assert.ok(await pagina.evaluate(() => !!document.querySelector('canvas.camada-leads')));
    const marcas = await pagina.evaluate(() => ({
      notas: document.querySelectorAll('.regiao .nota-a-mao').length,
      conclusao: document.querySelectorAll('.regiao .nota-a-mao .rotulo-conclusao').length,
      desenhos: document.querySelectorAll('.regiao svg.marcas-a-mao path').length,
    }));
    assert.ok(marcas.notas >= 3, JSON.stringify(marcas));
    assert.strictEqual(marcas.conclusao, 1);
    assert.ok(marcas.desenhos > 0, 'circulo/sublinhado nao desenhado');
  });

  await t.test('de longe (7% e 12%) o nome de um funil nao cobre outro nome, cabecalho, fase ou cartao', async () => {
    for (const zoom of [0.07, 0.12]) {
      const colisoes = await pagina.evaluate(async (z) => {
        /* global zoomEm, vista */
        zoomEm(z, vista.clientWidth / 2, vista.clientHeight / 2, false);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const caixa = (el) => el.getBoundingClientRect();
        const cruza = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        const funis = document.querySelector('.regiao[data-regiao="funis"]');
        const titulos = [...funis.querySelectorAll('.titulo-funil')];
        const outros = [...funis.querySelectorAll('.titulo-regiao, .faixa-fase, .cartao-pagina')];
        const achadas = [];
        titulos.forEach((t, i) => {
          const a = caixa(t);
          titulos.slice(i + 1).forEach((o) => { if (cruza(a, caixa(o))) achadas.push(`${t.querySelector('h3').textContent} x ${o.querySelector('h3').textContent}`); });
          outros.forEach((o) => { if (cruza(a, caixa(o))) achadas.push(`${t.querySelector('h3').textContent} x ${o.className}`); });
        });
        return achadas;
      }, zoom);
      assert.deepStrictEqual(colisoes, [], `zoom ${zoom}`);
    }
  });

  await t.test('zero erro de pagina e zero pedido de rede', () => {
    assert.deepStrictEqual(errosDaPagina, []);
    assert.deepStrictEqual(pedidosDeRede, []);
  });
});

// ---------- caso pesquisado so em parte ----------

test('caso parcial (so caso.json + anuncios.json): so as regioes com dados, dock so com elas, zero erro', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exemplo-parcial-'));
  const caso = path.join(tmp, 'funnel-hacking', 'caso-parcial');
  fs.mkdirSync(path.join(caso, 'quadro'), { recursive: true });
  for (const peca of ['caso', 'anuncios']) fs.copyFileSync(path.join(PASTA_DO_CASO, 'quadro', `${peca}.json`), path.join(caso, 'quadro', `${peca}.json`));
  fs.cpSync(path.join(PASTA_DO_CASO, 'criativos-anuncios'), path.join(caso, 'criativos-anuncios'), { recursive: true });
  fs.writeFileSync(path.join(caso, '_estado.md'), 'Alvo: Caso parcial\nNicho: teste\n[2026-12-02 10:00] so anuncios\n');
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  t.after(async () => { await navegador.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

  const { arquivo, erros } = await montarQuadro({ caso });
  assert.deepStrictEqual(erros, []);
  const { pagina, errosDaPagina, pedidosDeRede } = await abrirNoNavegador(navegador, arquivo);
  const regioes = await pagina.evaluate(() => [...document.querySelectorAll('#mundo .regiao[data-regiao]')].map((r) => r.dataset.regiao).sort());
  assert.deepStrictEqual(regioes, ['criativos', 'numeros']);
  const dock = await pagina.evaluate(() => [...document.querySelectorAll('.item-dock')].map((b) => b.dataset.regiao));
  assert.deepStrictEqual(dock, ['criativos']);
  assert.deepStrictEqual(errosDaPagina, []);
  assert.deepStrictEqual(pedidosDeRede, []);
});

// Sem contagem de anuncios nos criativos, o quadro nao pode dizer que estao "Parados": uma faixa so, neutra.
test('criativos sem contagem (sem anuncios/ativos): uma faixa neutra "contagem não vista", sem No ar/Parados', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exemplo-sem-contagem-'));
  const caso = path.join(tmp, 'funnel-hacking', 'caso-sem-contagem');
  fs.mkdirSync(path.join(caso, 'quadro'), { recursive: true });
  fs.copyFileSync(path.join(PASTA_DO_CASO, 'quadro', 'caso.json'), path.join(caso, 'quadro', 'caso.json'));
  const original = JSON.parse(fs.readFileSync(path.join(PASTA_DO_CASO, 'quadro', 'anuncios.json'), 'utf8'));
  const semContagem = { criativos: original.criativos.map(({ numero, arquivo, transcricao, imagem, gancho }) => ({ numero, arquivo, transcricao, imagem, gancho })) };
  fs.writeFileSync(path.join(caso, 'quadro', 'anuncios.json'), JSON.stringify(semContagem));
  fs.cpSync(path.join(PASTA_DO_CASO, 'criativos-anuncios'), path.join(caso, 'criativos-anuncios'), { recursive: true });
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  t.after(async () => { await navegador.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

  const { arquivo, erros } = await montarQuadro({ caso });
  assert.deepStrictEqual(erros, []);
  const { pagina, errosDaPagina } = await abrirNoNavegador(navegador, arquivo);
  const faixas = await pagina.evaluate(() => [...document.querySelectorAll('.regiao[data-regiao="criativos"] .faixa-criativos h3')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()));
  assert.strictEqual(faixas.length, 1, faixas.join(' | '));
  assert.match(faixas[0], /contagem não vista/);
  assert.ok(!faixas.some((f) => /^(No ar|Parados)/.test(f)), faixas.join(' | '));
  const tiles = await pagina.evaluate(() => document.querySelectorAll('.regiao[data-regiao="criativos"] .tile-criativo:not(.copia)').length);
  assert.strictEqual(tiles, 3);
  const cabecalho = await pagina.evaluate(() => document.querySelector('.regiao[data-regiao="criativos"] .titulo-regiao').textContent.replace(/\s+/g, ' '));
  assert.ok(!/0 anúncios no ar/.test(cabecalho), cabecalho);
  assert.deepStrictEqual(errosDaPagina, []);
});

test('exemplo com contagem continua com as faixas No ar e Parados', async (t) => {
  const montado = await montarCopiaDoExemplo();
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  t.after(async () => { await navegador.close(); fs.rmSync(montado.tmp, { recursive: true, force: true }); });
  const { pagina } = await abrirNoNavegador(navegador, montado.arquivo);
  const faixas = await pagina.evaluate(() => [...document.querySelectorAll('.regiao[data-regiao="criativos"] .faixa-criativos h3')].map((h) => h.textContent.trim()));
  assert.ok(faixas.some((f) => f.startsWith('No ar')) && faixas.some((f) => f.startsWith('Parados')), faixas.join(' | '));
});
