#!/usr/bin/env node
/**
 * Screenshot Page — fotografa uma pagina inteira (de cima ate embaixo) via Playwright
 *
 * Regra de prints da skill: toda pagina descoberta e fotografada em COMPUTADOR e CELULAR, pagina inteira.
 *
 * Uso (modo da skill — dois prints):
 *   node screenshot-page.js --url="https://example.com" --ambos --output="[pasta]/screenshots/01-pagina-de-vendas"
 *     → [pasta]/screenshots/01-pagina-de-vendas-desktop.png  (computador: tela 1440x900, pagina inteira)
 *     → [pasta]/screenshots/01-pagina-de-vendas-celular.png  (celular: tela 390x844, densidade 2, pagina inteira)
 *
 * Uso antigo (um print so, mantido para compatibilidade):
 *   node screenshot-page.js --url="https://example.com" --output="./screenshot.png" [--width=1920]
 *   node screenshot-page.js --url="https://example.com" --download --download-output="./downloads"
 *
 * Opcoes:
 *   --url            URL da pagina (obrigatorio)
 *   --output         Modo duplo: o comeco do nome (sem .png) ou uma pasta. Modo antigo: arquivo .png ou pasta.
 *   --ambos          Tira os dois prints (computador + celular). Ligado sozinho quando --output nao termina em .png
 *                    e nao ha --download nem --width. Use --ambos=false para forcar o modo antigo.
 *   --width          (modo antigo) Largura da tela (default: 1920)
 *   --full-page      (modo antigo) Pagina inteira (default: true)
 *   --download       (modo antigo) Baixa arquivos linkados (PDFs, etc.)
 *   --download-output  Pasta dos downloads (default: ./downloads)
 *   --wait           Espera extra em ms depois de abrir (default: 2000)
 *   --tempo-limite   Tempo maximo para abrir a pagina, em ms (default: 30000)
 *
 * Nunca envia formularios: so rola a pagina e, se houver aviso de cookies, clica em "aceitar".
 * Se a pagina demorar demais, fotografa o que carregou e avisa ("parcial").
 * Funciona no Mac e no Windows (caminhos montados com path.join).
 *
 * Primeira vez: na pasta da skill, rode `npm install` e depois `npx playwright install chromium`.
 */

const fs = require('fs');
const path = require('path');

const PASTA_DA_SKILL = path.join(__dirname, '..');

const USER_AGENT_COMPUTADOR = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const USER_AGENT_CELULAR = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

const APARELHOS = {
  desktop: {
    nome: 'desktop',
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
    userAgent: USER_AGENT_COMPUTADOR,
  },
  celular: {
    nome: 'celular',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: USER_AGENT_CELULAR,
  },
};

// Botoes comuns de "aceitar cookies" (Mac/Windows indiferente: roda dentro da pagina)
const SELETORES_DE_COOKIES = [
  '#onetrust-accept-btn-handler',
  '#accept-recommended-btn-handler',
  '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',
  '#CybotCookiebotDialogBodyButtonAccept',
  '.cc-allow', '.cc-accept', '.cc-dismiss',
  '#cookie-accept', '#accept-cookies', '#acceptCookies',
  '[data-testid="cookie-policy-manage-dialog-accept-button"]',
  '.cmplz-accept', '.cky-btn-accept', '.cookie-notice-accept', '#cn-accept-cookie',
];
// Seletores genericos (servem para qualquer botao "aceitar"): so clica se o botao estiver DENTRO de um aviso de cookies/consentimento.
// Sem isso, um botao "Aceitar e continuar" de quiz ou de formulario seria clicado e mudaria a pagina.
const SELETORES_GENERICOS_DE_ACEITAR = ['[aria-label*="aceitar" i]', '[aria-label*="accept" i]'];
// Caixa de aviso de cookies/consentimento (o proprio botao conta: aria-label "Aceitar cookies")
const CAIXA_DE_COOKIES = '[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i], [id*="lgpd" i], [class*="lgpd" i], [id*="gdpr" i], [class*="gdpr" i], [aria-label*="cookie" i]';
const TEXTOS_DE_COOKIES = '^(aceitar( todos( os cookies)?| cookies| e fechar)?|aceito|concordo|entendi|ok,? entendi|permitir( todos)?|accept( all)?( cookies)?|allow( all)?( cookies)?|agree|i agree|got it|ok)$';

function mensagemSemNavegador(detalhe) {
  return [
    'NAO FOI POSSIVEL TIRAR OS PRINTS: o navegador que tira as fotos das paginas nao esta instalado neste computador.',
    'Para resolver (uma vez so), abra o terminal na pasta da skill:',
    `  ${PASTA_DA_SKILL}`,
    'e rode:',
    '  npm install',
    '  npx playwright install chromium',
    'Depois rode este comando de novo.',
    detalhe ? `(detalhe tecnico: ${String(detalhe).split('\n')[0]})` : '',
  ].filter(Boolean).join('\n');
}

// Carrega o Playwright; se faltar, explica em portugues como instalar e devolve null
function carregarPlaywright() {
  try {
    return require('playwright');
  } catch (erro) {
    return null;
  }
}

// Abre o Chromium; se faltar o navegador, devolve { erro } com a mensagem pronta
async function abrirNavegador() {
  const playwright = carregarPlaywright();
  if (!playwright) return { erro: mensagemSemNavegador('modulo playwright ausente') };
  try {
    const navegador = await playwright.chromium.launch({ headless: true });
    return { navegador };
  } catch (erro) {
    return { erro: mensagemSemNavegador(erro.message) };
  }
}

function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  argv.forEach(arg => {
    const [key, ...valueParts] = arg.replace(/^--/, '').split('=');
    args[key] = valueParts.length ? valueParts.join('=') : true;
  });
  return args;
}

// Nome curto e seguro a partir da URL (sem barras, valido no Mac e no Windows)
function slugDaUrl(url) {
  let texto = String(url || 'pagina');
  try {
    const endereco = new URL(texto);
    let caminho = endereco.pathname;
    try { caminho = decodeURIComponent(caminho); } catch (erro) { /* mantem como veio */ }
    texto = endereco.hostname.replace(/^www\./, '') + caminho;
  } catch (e) { /* usa o texto como veio */ }
  const slug = texto
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 60)
    .replace(/-+$/g, '');
  return slug || 'pagina';
}

function terminaComSeparador(caminho) {
  return /[\\/]$/.test(caminho);
}

// Base do nome dos dois prints: tira o ".png" do fim; se for pasta, usa o nome da URL
function baseDosPrints(saida, url) {
  let base = saida || path.join('.', slugDaUrl(url));
  if (terminaComSeparador(base) || (fs.existsSync(base) && fs.statSync(base).isDirectory())) {
    base = path.join(base, slugDaUrl(url));
  }
  base = base.replace(/\.png$/i, '').replace(/-(desktop|celular)$/i, '');
  return path.normalize(base);
}

function caminhosDosPrints(base) {
  return { desktop: `${base}-desktop.png`, celular: `${base}-celular.png` };
}

// Espera a rede ficar quieta: para quando passa `silencioMs` sem pedido novo, ou ao chegar em `maximoMs` (o que vier primeiro).
// Paginas com rastreio/chat que "pingam" para sempre nunca ficam quietas: depois de `maximoMs` segue sem reclamar.
async function esperarRedeQuieta(pagina, { silencioMs = 500, maximoMs = 3000 } = {}) {
  let ultimoPedido = Date.now();
  const anotarPedido = () => { ultimoPedido = Date.now(); };
  pagina.on('request', anotarPedido);
  try {
    const inicio = Date.now();
    while (Date.now() - inicio < maximoMs && Date.now() - ultimoPedido < silencioMs) {
      await pagina.waitForTimeout(100);
    }
  } catch (erro) { /* pagina fechou ou navegou: segue */ } finally {
    pagina.off('request', anotarPedido);
  }
}

// Abre a pagina. Devolve 'completo' (o evento "load" aconteceu), 'parcial' ("load" nao veio a tempo: segue com o que carregou)
// ou 'falhou'. Nao espera a rede parar de vez (networkidle): rastreio e chat ao vivo nunca param e a pagina pronta viraria PARCIAL.
async function carregarPagina(pagina, url, tempoLimite = 30000) {
  try {
    await pagina.goto(url, { waitUntil: 'load', timeout: tempoLimite });
    await esperarRedeQuieta(pagina);
    return { status: 'completo' };
  } catch (erroDoLoad) {
    const enderecoAtual = pagina.url();
    const temAlgo = enderecoAtual && !enderecoAtual.startsWith('about:blank') && !enderecoAtual.startsWith('chrome-error');
    if (!temAlgo) {
      try {
        await pagina.goto(url, { waitUntil: 'domcontentloaded', timeout: Math.max(5000, Math.round(tempoLimite / 2)) });
        return { status: 'parcial', aviso: `pagina lenta (${String(erroDoLoad.message).split('\n')[0]})` };
      } catch (erroDoDomContentLoaded) {
        const enderecoDepois = pagina.url();
        if (enderecoDepois && !enderecoDepois.startsWith('about:blank') && !enderecoDepois.startsWith('chrome-error')) {
          return { status: 'parcial', aviso: `pagina nao terminou de carregar (${String(erroDoDomContentLoaded.message).split('\n')[0]})` };
        }
        return { status: 'falhou', aviso: String(erroDoDomContentLoaded.message).split('\n')[0] };
      }
    }
    return { status: 'parcial', aviso: `pagina lenta (${String(erroDoLoad.message).split('\n')[0]})` };
  }
}

// Clica em "aceitar cookies" se houver. Nunca clica em botao de formulario com campos de digitar.
async function aceitarCookies(pagina) {
  for (const quadro of pagina.frames()) {
    try {
      const clicou = await quadro.evaluate(({ seletores, seletoresGenericos, textos, caixaDeCookies }) => {
        const visivel = (elemento) => {
          const retangulo = elemento.getBoundingClientRect();
          const estilo = getComputedStyle(elemento);
          return retangulo.width > 0 && retangulo.height > 0 && estilo.visibility !== 'hidden' && estilo.display !== 'none';
        };
        const dentroDeFormulario = (elemento) => {
          const formulario = elemento.closest('form');
          return !!(formulario && formulario.querySelector('input[type="text"], input[type="email"], input[type="tel"], input[type="password"], input:not([type]), textarea'));
        };
        const pode = (elemento) => elemento && visivel(elemento) && !dentroDeFormulario(elemento);
        const dentroDoAvisoDeCookies = (elemento) => !!elemento.closest(caixaDeCookies);
        const primeiroQueCasa = (seletor) => { try { return document.querySelector(seletor); } catch (erro) { return null; } };
        for (const seletor of seletores) {
          const botao = primeiroQueCasa(seletor);
          if (pode(botao)) { botao.click(); return true; }
        }
        for (const seletor of seletoresGenericos) {
          let botoes = [];
          try { botoes = document.querySelectorAll(seletor); } catch (erro) { botoes = []; }
          for (const botao of botoes) {
            if (pode(botao) && dentroDoAvisoDeCookies(botao)) { botao.click(); return true; }
          }
        }
        const textoDeAceitar = new RegExp(textos, 'i');
        const candidatos = document.querySelectorAll('button, [role="button"], a, input[type="button"]');
        for (const botao of candidatos) {
          const texto = (botao.innerText || botao.value || '').trim().replace(/\s+/g, ' ');
          if (texto && texto.length <= 40 && textoDeAceitar.test(texto) && pode(botao) && dentroDoAvisoDeCookies(botao)) { botao.click(); return true; }
        }
        return false;
      }, { seletores: SELETORES_DE_COOKIES, seletoresGenericos: SELETORES_GENERICOS_DE_ACEITAR, textos: TEXTOS_DE_COOKIES, caixaDeCookies: CAIXA_DE_COOKIES });
      if (clicou) {
        await pagina.waitForTimeout(500);
        return true;
      }
    } catch (e) { /* quadro sem acesso: segue */ }
  }
  return false;
}

// Rola devagar ate o fim (para carregar imagens/blocos "preguicosos") e volta ao topo
async function rolarAteOFim(pagina, { limiteMs = 20000, pausaMs = 150 } = {}) {
  try {
    await pagina.evaluate(async ({ limiteMs, pausaMs }) => {
      const inicio = Date.now();
      const alturaDaTela = window.innerHeight || 800;
      let parado = 0;
      while (Date.now() - inicio < limiteMs) {
        const antes = window.scrollY;
        window.scrollBy(0, Math.round(alturaDaTela * 0.8));
        await new Promise(r => setTimeout(r, pausaMs));
        const fim = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
        if (window.scrollY === antes || fim) {
          parado += 1;
          if (parado >= 3) break; // chegou ao fim e a pagina nao cresceu mais
          await new Promise(r => setTimeout(r, pausaMs * 2));
        } else {
          parado = 0;
        }
      }
      window.scrollTo(0, 0);
    }, { limiteMs, pausaMs });
    await pagina.waitForTimeout(400);
  } catch (e) { /* pagina navegou ou fechou: segue */ }
}

// Tira o print da pagina inteira; se nao der, tira pelo menos a parte visivel
async function fotografar(pagina, arquivo) {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  try {
    await pagina.screenshot({ path: arquivo, fullPage: true, timeout: 60000 });
    return { ok: true, paginaInteira: true };
  } catch (erro) {
    try {
      await pagina.screenshot({ path: arquivo, fullPage: false, timeout: 20000 });
      return { ok: true, paginaInteira: false, aviso: `so a parte visivel (${String(erro.message).split('\n')[0]})` };
    } catch (erro2) {
      return { ok: false, aviso: String(erro2.message).split('\n')[0] };
    }
  }
}

// Prepara a pagina ja aberta (cookies + rolagem) e fotografa. Usado tambem pelo funnel-crawler.
async function prepararEFotografar(pagina, arquivo, { espera = 2000, limiteDeRolagemMs } = {}) {
  await pagina.waitForTimeout(espera);
  const cookies = await aceitarCookies(pagina);
  await rolarAteOFim(pagina, { limiteMs: limiteDeRolagemMs });
  const foto = await fotografar(pagina, arquivo);
  return { cookies, ...foto };
}

// Abre a URL num aparelho (computador ou celular) e tira o print da pagina inteira
async function capturarEmUmAparelho(navegador, url, aparelho, arquivo, opcoes = {}) {
  const { storageState, espera = 2000, tempoLimite = 30000 } = opcoes;
  const { nome, ...config } = aparelho;
  const contexto = await navegador.newContext({ ...config, ...(storageState ? { storageState } : {}) });
  const pagina = await contexto.newPage();
  const resultado = { aparelho: nome, arquivo, status: 'falhou', avisos: [] };
  try {
    const carga = await carregarPagina(pagina, url, tempoLimite);
    if (carga.aviso) resultado.avisos.push(carga.aviso);
    if (carga.status === 'falhou') return resultado;
    if (config.isMobile) {
      const semVersaoCelular = await pagina.evaluate(() => !document.querySelector('meta[name="viewport"]')
        || document.documentElement.scrollWidth > window.innerWidth + 1).catch(() => false);
      if (semVersaoCelular) resultado.avisos.push('pagina sem versao para celular (mais larga que a tela): o print sai mais largo, como o celular mostraria ao afastar o zoom');
    }
    const foto = await prepararEFotografar(pagina, arquivo, { espera });
    resultado.cookies = foto.cookies;
    if (foto.aviso) resultado.avisos.push(foto.aviso);
    if (foto.ok) {
      resultado.status = carga.status === 'completo' && foto.paginaInteira ? 'completo' : 'parcial';
    }
    return resultado;
  } catch (erro) {
    resultado.avisos.push(String(erro.message).split('\n')[0]);
    return resultado;
  } finally {
    await contexto.close().catch(() => {});
  }
}

// Os dois prints da mesma URL: <base>-desktop.png e <base>-celular.png
async function capturarAmbos(navegador, url, base, opcoes = {}) {
  const arquivos = caminhosDosPrints(base);
  const desktop = await capturarEmUmAparelho(navegador, url, APARELHOS.desktop, arquivos.desktop, opcoes);
  const celular = await capturarEmUmAparelho(navegador, url, APARELHOS.celular, arquivos.celular, opcoes);
  return { url, desktop, celular };
}

function relatarAparelho(resultadoDoAparelho) {
  const rotulo = resultadoDoAparelho.aparelho === 'desktop' ? 'Computador' : 'Celular';
  if (resultadoDoAparelho.status === 'falhou') return `${rotulo}: FALHOU — ${resultadoDoAparelho.avisos.join('; ') || 'sem detalhe'}`;
  const extra = resultadoDoAparelho.status === 'parcial' ? ` (PARCIAL: ${resultadoDoAparelho.avisos.join('; ')})` : '';
  return `${rotulo}: ${resultadoDoAparelho.arquivo}${extra}`;
}

async function modoDuplo(args) {
  const url = args.url;
  const base = baseDosPrints(args.output, url);
  const espera = parseInt(args.wait || '2000', 10);
  const tempoLimite = parseInt(args['tempo-limite'] || '30000', 10);

  const { navegador, erro } = await abrirNavegador();
  if (erro) {
    console.error(erro);
    return 2;
  }
  try {
    console.log(`Prints (computador + celular): ${url}`);
    const resultado = await capturarAmbos(navegador, url, base, { espera, tempoLimite });
    console.log(relatarAparelho(resultado.desktop));
    console.log(relatarAparelho(resultado.celular));
    console.log(`RESULTADO_JSON: ${JSON.stringify(resultado)}`);
    return resultado.desktop.status === 'falhou' && resultado.celular.status === 'falhou' ? 1 : 0;
  } finally {
    await navegador.close().catch(() => {});
  }
}

// Modo antigo: um print so (mantido como era, com a mesma rolagem e aviso de cookies)
async function modoUnico(args) {
  const url = args.url;
  const width = parseInt(args.width || '1920', 10);
  const fullPage = args['full-page'] !== 'false';
  const waitTime = parseInt(args.wait || '2000', 10);
  const tempoLimite = parseInt(args['tempo-limite'] || '30000', 10);
  const downloadMode = args.download !== undefined;
  const downloadOutput = args['download-output'] || path.join('.', 'downloads');

  let outputPath = args.output || path.join('.', 'screenshot.png');
  if (terminaComSeparador(outputPath) || (fs.existsSync(outputPath) && fs.statSync(outputPath).isDirectory())) {
    outputPath = path.join(outputPath, slugDaUrl(url) + '.png');
  }
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  if (downloadMode) fs.mkdirSync(downloadOutput, { recursive: true });

  console.log(`Screenshot: ${url}`);
  console.log(`Output: ${outputPath}`);
  console.log(`Viewport: ${width}x1080`);

  const { navegador: browser, erro } = await abrirNavegador();
  if (erro) {
    console.error(erro);
    return 2;
  }
  const context = await browser.newContext({ viewport: { width, height: 1080 }, userAgent: USER_AGENT_COMPUTADOR });

  if (downloadMode) {
    context.on('download', async (download) => {
      const filepath = path.join(downloadOutput, download.suggestedFilename());
      await download.saveAs(filepath);
      console.log(`Download salvo: ${filepath}`);
    });
  }

  const page = await context.newPage();
  try {
    const carga = await carregarPagina(page, url, tempoLimite);
    if (carga.status === 'falhou') {
      console.error(`Falha ao carregar: ${carga.aviso}`);
      return 1;
    }
    if (carga.aviso) console.log(`Aviso: ${carga.aviso}`);
    await page.waitForTimeout(waitTime);
    await aceitarCookies(page);

    if (downloadMode) {
      const downloadLinks = await page.evaluate(() => {
        const links = [];
        document.querySelectorAll('a[href]').forEach(a => {
          const href = a.href.toLowerCase();
          const text = (a.innerText || '').toLowerCase();
          if (href.endsWith('.pdf') || href.endsWith('.zip') || href.endsWith('.epub') ||
              text.includes('download') || text.includes('baixar')) {
            links.push(a.href);
          }
        });
        return links;
      });
      if (downloadLinks.length > 0) {
        console.log(`Encontrados ${downloadLinks.length} links de download`);
        for (const link of downloadLinks) {
          try {
            const [download] = await Promise.all([
              page.waitForEvent('download', { timeout: 10000 }).catch(() => null),
              page.evaluate(href => {
                const linkDeDownload = document.createElement('a');
                linkDeDownload.href = href;
                linkDeDownload.download = '';
                document.body.appendChild(linkDeDownload);
                linkDeDownload.click();
                linkDeDownload.remove();
              }, link),
            ]);
            if (download) {
              const filepath = path.join(downloadOutput, download.suggestedFilename());
              await download.saveAs(filepath);
              console.log(`Baixado: ${filepath}`);
            }
          } catch (e) {
            console.log(`Falha ao baixar ${link}: ${e.message}`);
          }
        }
      }
    }

    if (fullPage) await rolarAteOFim(page);
    await page.screenshot({ path: outputPath, fullPage });
    console.log(`Screenshot salvo: ${outputPath}`);

    const info = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      return {
        title: document.title,
        headline: h1 ? h1.innerText.trim() : null,
        hasForm: document.querySelectorAll('form').length > 0,
        hasVideo: document.querySelectorAll('video, iframe[src*="youtube"], iframe[src*="vimeo"]').length > 0,
      };
    });
    console.log(`Titulo: ${info.title}`);
    if (info.headline) console.log(`Headline: ${info.headline}`);
    console.log(`Form: ${info.hasForm ? 'Sim' : 'Nao'} | Video: ${info.hasVideo ? 'Sim' : 'Nao'}`);
    return 0;
  } finally {
    await browser.close().catch(() => {});
  }
}

// --ambos ligado sozinho, a nao ser que o pedido seja claramente do modo antigo
function querAmbos(args) {
  if (args.ambos !== undefined) return args.ambos !== 'false';
  if (args.download !== undefined || args.width !== undefined) return false;
  if (typeof args.output === 'string' && /\.png$/i.test(args.output)) return false;
  return true;
}

async function main() {
  const args = parseArgs();
  if (!args.url || args.url === true) {
    console.error('Uso: node screenshot-page.js --url="https://..." --ambos --output="[pasta]/screenshots/NN-nome"');
    return 1;
  }
  return querAmbos(args) ? modoDuplo(args) : modoUnico(args);
}

module.exports = {
  APARELHOS,
  slugDaUrl,
  baseDosPrints,
  caminhosDosPrints,
  carregarPagina,
  aceitarCookies,
  rolarAteOFim,
  fotografar,
  prepararEFotografar,
  capturarEmUmAparelho,
  capturarAmbos,
  abrirNavegador,
  mensagemSemNavegador,
  querAmbos,
};

if (require.main === module) {
  main().then(codigo => process.exit(codigo || 0)).catch(err => {
    console.error('Erro fatal:', err.message);
    process.exit(1);
  });
}
