// VSLs variante A/B empilhadas: os botoes de baixo ("aba da pilha") trazem nome + duracao. Com nome comprido,
// nada pode sair do botao: o nome quebra linha dentro dele e a duracao fica sempre visivel, a direita, dentro do botao.
// Vale com o botao vermelho (o selecionado) e o escuro, de perto (zoom 0,9) e do meio (zoom 0,55).
// O exemplo e montado numa COPIA temporaria, com duas VSLs "variante A/B" de nome comprido.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { montarQuadro } = require('../../scripts/quadro/montar-quadro');

const RAIZ_DO_EXEMPLO = path.join(__dirname, '..', '..', 'assets', 'quadro-infinito', 'exemplo', 'funnel-hacking');
const CASO = 'clinica-sorriso-exemplo';

let tmp; let arquivo; let navegador;
test.before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'abas-pilha-'));
  const raiz = path.join(tmp, 'funnel-hacking');
  fs.cpSync(RAIZ_DO_EXEMPLO, raiz, { recursive: true });
  const pasta = path.join(raiz, CASO);
  const vsls = JSON.parse(fs.readFileSync(path.join(pasta, 'quadro', 'vsls.json'), 'utf8'));
  const base = vsls.lista[0];
  for (const letra of ['A', 'B']) {
    const nome = `vsls-capturados/vsl-quiz-variante-${letra.toLowerCase()}.mp4`;
    fs.copyFileSync(path.join(pasta, base.arquivo), path.join(pasta, nome));
    fs.copyFileSync(path.join(pasta, base.transcricao), path.join(pasta, nome.replace(/\.mp4$/, '.txt')));
    vsls.lista.push(Object.assign({}, base, {
      rotulo: `Quiz Sorriso Escondido com nome bem comprido de exemplo variante ${letra}`,
      arquivo: nome, transcricao: nome.replace(/\.mp4$/, '.txt'), duracao: '29:52',
    }));
  }
  fs.writeFileSync(path.join(pasta, 'quadro', 'vsls.json'), JSON.stringify(vsls, null, 2));
  const resultado = await montarQuadro({ caso: pasta });
  arquivo = resultado.arquivo;
  assert.ok(fs.existsSync(arquivo), `o quadro do exemplo nao foi montado: ${JSON.stringify(resultado.erros)}`);
  navegador = await require('playwright').chromium.launch();
});
test.after(async () => {
  if (navegador) await navegador.close();
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

test('aba da pilha A/B: nome comprido nao sai do botao e a duracao fica dentro, a direita (zoom 0,55 e 0,9)', async () => {
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 } });
  const pagina = await contexto.newPage();
  try {
    await pagina.goto(pathToFileURL(arquivo).href);
    await pagina.waitForFunction(() => document.documentElement.dataset.pronto === '1', null, { timeout: 30000 });
    await pagina.evaluate(() => document.fonts.ready);
    for (const zoom of [0.55, 0.9]) {
      /* global centralizarNo */
      await pagina.evaluate((z) => centralizarNo('vsls', z), zoom);
      // espera o deslize do quadro terminar (animacoes infinitas, como os leads ao vivo, nao contam)
      await pagina.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getTiming().iterations === Infinity));
      const abas = await pagina.evaluate(() => [...document.querySelectorAll('wa-button.aba-pilha')].map((b) => {
        const parte = b.shadowRoot.querySelector('[part~="button"]');
        const caixa = parte.getBoundingClientRect();
        const duracao = b.querySelector('.duracao-aba').getBoundingClientRect();
        const nome = b.querySelector('.nome-aba');
        const caixaDoNome = nome ? nome.getBoundingClientRect() : null;
        return { variante: b.variant, sobra: parte.scrollWidth - parte.clientWidth,
          duracaoDentro: duracao.left >= caixa.left - 0.5 && duracao.right <= caixa.right + 0.5 && duracao.width > 0,
          nomeDentro: !!caixaDoNome && caixaDoNome.right <= duracao.left + 0.5 && caixaDoNome.left >= caixa.left - 0.5,
          titulo: b.getAttribute('title') || '' };
      }));
      assert.strictEqual(abas.length, 2, 'a pilha A/B deveria ter 2 abas');
      assert.deepStrictEqual(abas.map((a) => a.variante).sort(), ['brand', 'neutral']);
      for (const a of abas) {
        assert.ok(a.sobra <= 0, `zoom ${zoom}: o conteudo sai do botao (${a.sobra}px a mais)`);
        assert.ok(a.duracaoDentro, `zoom ${zoom}: a duracao ficou fora do botao`);
        assert.ok(a.nomeDentro, `zoom ${zoom}: o nome passa por cima da duracao ou sai do botao`);
        assert.ok(/variante [AB]$/.test(a.titulo), 'o nome inteiro aparece ao parar o mouse (title)');
      }
    }
  } finally { await contexto.close(); }
});
