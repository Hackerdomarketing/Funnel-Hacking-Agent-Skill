#!/usr/bin/env node
/**
 * Funnel Crawler — Navegacao automatizada de funis via Playwright
 *
 * Uso:
 *   node funnel-crawler.js --url="https://example.com/lp" --output="./funil-infiltrado"
 *   node funnel-crawler.js --url="https://example.com/lp" --output="./funil-infiltrado" --max-pages=10 --fill-forms
 *   node funnel-crawler.js --url="https://example.com/lp" --output="[caso]/funil-infiltrado" --prints="[caso]/screenshots"
 *   node funnel-crawler.js --url="https://example.com/lp" --output="./funil-infiltrado" --download --download-output="./ativos"
 *
 * Funcionalidades:
 *   - Navega paginas sequencialmente
 *   - Tira DOIS prints de pagina inteira de cada pagina (regra da skill):
 *       screenshots/NN-<slug>-desktop.png  (computador, tela 1440x900)
 *       screenshots/NN-<slug>-celular.png  (celular, tela 390x844, densidade 2)
 *     O print do celular reabre a MESMA URL num celular (com os mesmos cookies), sem reenviar formulario.
 *   - Preenche formularios com dados ficticios (e-mail: --email=seu@teste.com ou env FUNNEL_HACKING_EMAIL)
 *   - Salva dados de cada pagina em JSON
 *   - Gera mapa Mermaid automaticamente
 *   - Pode baixar arquivos (PDFs, etc.) encontrados na pagina
 *
 * Dependencias: na pasta da skill, `npm install` e `npx playwright install chromium` (primeira execucao)
 */

const {
  APARELHOS,
  slugDaUrl,
  carregarPagina,
  prepararEFotografar,
  capturarEmUmAparelho,
  abrirNavegador,
} = require('./screenshot-page');
const fs = require('fs');
const path = require('path');

// Dados ficticios padrao para preenchimento de formularios
// O e-mail pode ser trocado com --email=seu@teste.com ou a variavel FUNNEL_HACKING_EMAIL
// (alguns formularios recusam example.com). Sem nada, continua pesquisa@example.com.
const EMAIL_PADRAO = 'pesquisa@example.com';
const FAKE_DATA = {
  name: 'Pesquisa Mercado',
  first_name: 'Pesquisa',
  last_name: 'Mercado',
  email: EMAIL_PADRAO,
  phone: '11999999999',
  tel: '11999999999',
  whatsapp: '11999999999',
  company: 'Pesquisa de Mercado Ltda',
  empresa: 'Pesquisa de Mercado Ltda',
  city: 'Sao Paulo',
  cidade: 'Sao Paulo',
  state: 'SP',
  website: 'https://example.com',
  message: 'Pesquisa de mercado e benchmarking',
  mensagem: 'Pesquisa de mercado e benchmarking',
  revenue: '10000-50000',
  faturamento: '10000-50000',
};

// Parse argumentos CLI
function parseArgs() {
  const args = {};
  process.argv.slice(2).forEach(arg => {
    const [key, ...valueParts] = arg.replace(/^--/, '').split('=');
    args[key] = valueParts.length ? valueParts.join('=') : true;
  });
  return args;
}

// Criar diretorios de output
function ensureOutputDirs(outputDir) {
  const dirs = [
    outputDir,
    path.join(outputDir, 'screenshots'),
    path.join(outputDir, 'dados'),
  ];
  dirs.forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
}

// Determinar valor para um campo de formulario baseado no tipo e label
function getFieldValue(field) {
  const { type, name, placeholder, label } = field;
  const hint = (name + ' ' + (placeholder || '') + ' ' + (label || '')).toLowerCase();

  if (type === 'email' || hint.includes('email') || hint.includes('e-mail')) return FAKE_DATA.email;
  if (hint.includes('whatsapp') || hint.includes('wpp') || hint.includes('zap')) return FAKE_DATA.whatsapp;
  if (type === 'tel' || hint.includes('telefone') || hint.includes('phone') || hint.includes('celular')) return FAKE_DATA.phone;
  if (hint.includes('empresa') || hint.includes('company')) return FAKE_DATA.company;
  if (hint.includes('cidade') || hint.includes('city')) return FAKE_DATA.city;
  if (hint.includes('estado') || hint.includes('state') || hint.includes('uf')) return FAKE_DATA.state;
  if (hint.includes('site') || hint.includes('website') || hint.includes('url')) return FAKE_DATA.website;
  if (hint.includes('faturamento') || hint.includes('revenue') || hint.includes('receita')) return FAKE_DATA.revenue;
  if (hint.includes('sobrenome') || hint.includes('last')) return FAKE_DATA.last_name;
  if (hint.includes('nome') || hint.includes('name') || hint.includes('first')) return FAKE_DATA.name;
  if (type === 'textarea' || hint.includes('mensagem') || hint.includes('message') || hint.includes('desafio') || hint.includes('objetivo')) return FAKE_DATA.message;
  if (type === 'number') return '30';
  if (type === 'url') return FAKE_DATA.website;

  return FAKE_DATA.name;
}

// Extrair dados de uma pagina
async function extractPageData(page, step, screenshotPath) {
  return await page.evaluate(({ step, screenshotPath }) => {
    const data = {
      step,
      url: window.location.href,
      type: 'UNKNOWN',
      screenshot: screenshotPath,
      headline: '',
      subheadline: '',
      ctas: [],
      form_fields: [],
      price: null,
      timer: false,
      testimonials: 0,
      links_found: [],
    };

    // Headline
    const h1 = document.querySelector('h1');
    if (h1) data.headline = h1.innerText.trim();
    else {
      const h2 = document.querySelector('h2');
      if (h2) data.headline = h2.innerText.trim();
    }

    // Sub-headline
    const h2s = document.querySelectorAll('h2');
    if (h2s.length > 0 && h1) data.subheadline = h2s[0].innerText.trim();

    // CTAs
    document.querySelectorAll('button, input[type="submit"], a.btn, a.button, [role="button"]').forEach(el => {
      const text = (el.innerText || el.value || '').trim();
      if (text && text.length < 100) data.ctas.push(text);
    });

    // Form fields
    document.querySelectorAll('form input, form select, form textarea').forEach(el => {
      if (el.type === 'hidden' || el.type === 'submit') return;
      const label = el.labels?.[0]?.innerText?.trim() || '';
      data.form_fields.push({
        name: el.name || el.id || '',
        type: el.type || el.tagName.toLowerCase(),
        label,
        placeholder: el.placeholder || '',
        required: el.required,
      });
    });

    // Type classification
    const url = window.location.href.toLowerCase();
    const html = document.body.innerText.toLowerCase();
    if (data.form_fields.length > 0) data.type = 'FORM';
    if (url.includes('checkout') || url.includes('pay.') || url.includes('compra')) data.type = 'CK';
    if (url.includes('obrigado') || url.includes('thankyou') || url.includes('thank-you')) data.type = 'TY';
    if (url.includes('calendar') || url.includes('calendly') || url.includes('tidycal') || url.includes('agend')) data.type = 'CALENDAR';
    if (document.querySelector('video, iframe[src*="youtube"], iframe[src*="vimeo"], [class*="vturb"], vturb-smartplayer')) data.type = 'VSL';
    if (data.form_fields.length === 0 && (html.includes('comprar') || html.includes('matricul'))) data.type = 'PV';
    if (data.form_fields.length > 0 && data.form_fields.length <= 2) data.type = 'LP';

    // Price detection
    const priceMatch = document.body.innerHTML.match(/R\$\s*[\d.,]+/);
    if (priceMatch) data.price = priceMatch[0];

    // Timer/urgency
    data.timer = !!(document.querySelector('[class*="timer"], [class*="countdown"], [id*="timer"]'));

    // Testimonials
    data.testimonials = document.querySelectorAll('[class*="testimonial"], [class*="depoimento"]').length;

    // Links
    document.querySelectorAll('a[href]').forEach(a => {
      const href = a.href;
      if (href && !href.startsWith('javascript:') && !href.startsWith('#')) {
        data.links_found.push(href);
      }
    });
    data.links_found = [...new Set(data.links_found)].slice(0, 20);

    return data;
  }, { step, screenshotPath });
}

// Gerar mapa Mermaid a partir dos dados de paginas
function generateMermaidMap(pagesData) {
  let mermaid = 'graph TD\n';
  const colors = {
    LP: '#4CAF50', FORM: '#2196F3', CALENDAR: '#FF9800', VSL: '#E91E63',
    PV: '#9C27B0', CK: '#F44336', TY: '#00BCD4', UNKNOWN: '#607D8B',
  };

  pagesData.forEach((page, i) => {
    const id = `P${i + 1}`;
    const label = `${i + 1}. ${page.type}: ${(page.headline || 'Sem titulo').substring(0, 40)}`;
    mermaid += `    ${id}["${label.replace(/"/g, "'")}"]\n`;
  });

  pagesData.forEach((page, i) => {
    if (i < pagesData.length - 1) {
      const from = `P${i + 1}`;
      const to = `P${i + 2}`;
      const action = page.type === 'FORM' || page.type === 'LP' ? 'Preenche form' :
                     page.type === 'CALENDAR' ? 'Agenda' :
                     page.type === 'VSL' ? 'Assiste' : 'Navega';
      mermaid += `    ${from} -->|"${action}"| ${to}\n`;
    }
  });

  mermaid += '\n';
  pagesData.forEach((page, i) => {
    const id = `P${i + 1}`;
    const color = colors[page.type] || colors.UNKNOWN;
    mermaid += `    style ${id} fill:${color},color:#fff\n`;
  });

  return mermaid;
}

// Main
async function main() {
  const args = parseArgs();
  const emailEscolhido = (typeof args.email === 'string' && args.email.trim())
    || (process.env.FUNNEL_HACKING_EMAIL || '').trim();
  if (emailEscolhido) FAKE_DATA.email = emailEscolhido;
  const url = args.url;
  const outputDir = args.output || path.join('.', 'funil-infiltrado');
  const maxPages = parseInt(args['max-pages'] || '10');
  const fillForms = args['fill-forms'] !== undefined ? args['fill-forms'] !== 'false' : true;
  const downloadMode = args.download !== undefined;
  const downloadOutput = args['download-output'] || path.join(outputDir, 'downloads');
  const tempoLimite = parseInt(args['tempo-limite'] || '30000', 10);
  // Pasta dos prints (a skill usa [pasta-do-funnel-hacking]/[nome-do-alvo]/screenshots); default: <output>/screenshots
  const pastaDosPrints = typeof args.prints === 'string' ? args.prints : path.join(outputDir, 'screenshots');
  // caminho do print como aparece nos JSONs e no mapa: relativo a <output>, sempre com "/"
  const caminhoNoRelatorio = (arquivo) => path.relative(outputDir, arquivo).split(path.sep).join('/');

  if (!url) {
    console.error('Uso: node funnel-crawler.js --url="https://..." [--output="./dir"] [--max-pages=10] [--fill-forms] [--download]');
    process.exit(1);
  }

  console.log(`Funnel Crawler iniciado`);
  console.log(`URL: ${url}`);
  console.log(`Output: ${outputDir}`);
  console.log(`Max paginas: ${maxPages}`);
  console.log(`Preencher forms: ${fillForms}`);

  ensureOutputDirs(outputDir);
  fs.mkdirSync(pastaDosPrints, { recursive: true });
  if (downloadMode && !fs.existsSync(downloadOutput)) fs.mkdirSync(downloadOutput, { recursive: true });

  const { navegador: browser, erro: erroDoNavegador } = await abrirNavegador();
  if (erroDoNavegador) {
    console.error(erroDoNavegador);
    process.exitCode = 2;
    return;
  }
  const { nome: _nomeDoAparelho, ...configDoComputador } = APARELHOS.desktop;
  const context = await browser.newContext(configDoComputador);

  // Interceptar downloads se modo download ativo
  if (downloadMode) {
    context.on('download', async (download) => {
      const filename = download.suggestedFilename();
      const filepath = path.join(downloadOutput, filename);
      await download.saveAs(filepath);
      console.log(`  Download salvo: ${filepath}`);
    });
  }

  const page = await context.newPage();
  const visitedUrls = new Set();
  const pagesData = [];
  let currentUrl = url;
  let chegouPorFormulario = false;

  for (let step = 1; step <= maxPages; step++) {
    // Detectar loop
    if (visitedUrls.has(currentUrl)) {
      console.log(`Loop detectado (URL repetida): ${currentUrl}`);
      break;
    }
    visitedUrls.add(currentUrl);

    console.log(`\n--- Pagina ${step}: ${currentUrl} ---`);

    // A primeira pagina e aberta pela URL; as seguintes ja estao abertas (vieram de formulario ou de link)
    if (step === 1 || !chegouPorFormulario) {
      const carga = await carregarPagina(page, currentUrl, tempoLimite);
      if (carga.status === 'falhou') {
        console.log(`  Falha ao carregar pagina: ${carga.aviso}`);
        break;
      }
      if (carga.aviso) console.log(`  Aviso: ${carga.aviso} — fotografando o que carregou`);
    }
    const urlDaPagina = page.url();

    // Dois prints da pagina inteira: computador e celular
    const nomeBase = `${String(step).padStart(2, '0')}-${slugDaUrl(urlDaPagina)}`;
    const arquivoDesktop = `${nomeBase}-desktop.png`;
    const arquivoCelular = `${nomeBase}-celular.png`;
    const caminhoDesktop = path.join(pastaDosPrints, arquivoDesktop);
    const caminhoCelular = path.join(pastaDosPrints, arquivoCelular);

    const fotoDesktop = await prepararEFotografar(page, caminhoDesktop, { espera: 2000 });
    console.log(fotoDesktop.ok ? `  Print computador: ${caminhoDesktop}${fotoDesktop.aviso ? ` (PARCIAL: ${fotoDesktop.aviso})` : ''}` : `  Print computador FALHOU: ${fotoDesktop.aviso}`);

    // Celular: reabre a MESMA URL num celular, com os mesmos cookies. Nunca reenvia formulario.
    const storageState = await context.storageState().catch(() => undefined);
    const fotoCelular = await capturarEmUmAparelho(browser, urlDaPagina, APARELHOS.celular, caminhoCelular, { storageState, tempoLimite });
    let observacaoCelular = null;
    if (chegouPorFormulario) {
      observacaoCelular = 'pagina aberta depois de enviar formulario: o print do celular foi tirado so pela URL (sem reenviar o formulario), pode mostrar outra coisa';
    }
    console.log(fotoCelular.status !== 'falhou' ? `  Print celular: ${caminhoCelular}${fotoCelular.status === 'parcial' ? ` (PARCIAL: ${fotoCelular.avisos.join('; ')})` : ''}` : `  Print celular FALHOU: ${fotoCelular.avisos.join('; ')}`);
    if (observacaoCelular) console.log(`  Obs. celular: ${observacaoCelular}`);

    // Extrair dados
    const pageData = await extractPageData(page, step, fotoDesktop.ok ? caminhoNoRelatorio(caminhoDesktop) : null);
    pageData.screenshots = {
      desktop: fotoDesktop.ok ? caminhoNoRelatorio(caminhoDesktop) : null,
      celular: fotoCelular.status !== 'falhou' ? caminhoNoRelatorio(caminhoCelular) : null,
    };
    pageData.screenshots_status = {
      desktop: !fotoDesktop.ok ? 'falhou' : fotoDesktop.paginaInteira ? 'completo' : 'parcial',
      celular: fotoCelular.status,
    };
    if (observacaoCelular) pageData.screenshots_observacao = observacaoCelular;
    chegouPorFormulario = false;
    pagesData.push(pageData);
    console.log(`  Tipo: ${pageData.type} | Headline: ${(pageData.headline || '').substring(0, 60)}`);
    console.log(`  Forms: ${pageData.form_fields.length} campos | CTAs: ${pageData.ctas.length}`);
    if (pageData.price) console.log(`  Preco: ${pageData.price}`);

    // Salvar JSON
    const jsonPath = path.join(outputDir, 'dados', `pagina-${step}.json`);
    fs.writeFileSync(jsonPath, JSON.stringify(pageData, null, 2));

    // Detectar pagina terminal
    if (pageData.type === 'CK') {
      console.log(`  CHECKOUT detectado — parando (nao vamos comprar)`);
      break;
    }
    if (pageData.type === 'TY') {
      console.log(`  THANK YOU detectado — funil completo`);
      break;
    }
    if (pageData.type === 'CALENDAR') {
      console.log(`  CALENDARIO detectado — screenshot salvo, nao vamos agendar`);
      break;
    }

    // Preencher formulario se existir
    if (fillForms && pageData.form_fields.length > 0) {
      console.log(`  Preenchendo ${pageData.form_fields.length} campos...`);

      for (const field of pageData.form_fields) {
        try {
          const selector = field.name
            ? `[name="${field.name}"]`
            : field.label
            ? `input, select, textarea`
            : null;

          if (!selector) continue;

          const element = await page.$(selector.includes(',') ? `form ${selector}` : selector);
          if (!element) continue;

          const tagName = await element.evaluate(el => el.tagName.toLowerCase());

          if (tagName === 'select') {
            const options = await element.evaluate(el =>
              Array.from(el.options).filter(o => o.value).map(o => o.value)
            );
            if (options.length > 0) {
              await element.selectOption(options[Math.min(1, options.length - 1)]);
            }
          } else if (field.type === 'checkbox' || field.type === 'radio') {
            const isChecked = await element.isChecked();
            if (!isChecked) await element.check();
          } else {
            const value = getFieldValue(field);
            await element.fill(value);
          }
        } catch (e) {
          // Campo nao encontrado, seguir
        }
      }

      // Submeter formulario
      try {
        const submitBtn = await page.$('form button[type="submit"], form input[type="submit"], form button:not([type])');
        if (submitBtn) {
          console.log(`  Submetendo formulario...`);
          await Promise.all([
            page.waitForNavigation({ timeout: 15000 }).catch(() => {}),
            submitBtn.click(),
          ]);
          await page.waitForTimeout(3000);
          currentUrl = page.url();
          chegouPorFormulario = true;
          console.log(`  Redirecionado para: ${currentUrl}`);
          continue;
        }
      } catch (e) {
        console.log(`  Erro ao submeter: ${e.message}`);
      }
    }

    // Se nao tem formulario, tentar encontrar proximo link/botao principal
    const nextUrl = await page.evaluate(() => {
      const btns = document.querySelectorAll('a.btn, a.button, a[class*="cta"], a[class*="primary"]');
      for (const btn of btns) {
        const href = btn.href;
        if (href && !href.startsWith('javascript:') && !href.startsWith('#') && !href.includes('login')) {
          return href;
        }
      }
      return null;
    });

    if (nextUrl && !visitedUrls.has(nextUrl)) {
      currentUrl = nextUrl;
    } else {
      console.log(`  Sem proximo link encontrado — parando`);
      break;
    }
  }

  // Gerar mapa Mermaid
  const mermaidContent = generateMermaidMap(pagesData);
  const mapPath = path.join(outputDir, 'mapa-visual.md');
  const mapContent = `# Mapa do Funil
Data: ${new Date().toISOString().split('T')[0]}
URL de entrada: ${url}

## Diagrama de Fluxo

\`\`\`mermaid
${mermaidContent}
\`\`\`

## Detalhes por Pagina

${pagesData.map((p, i) => `### Pagina ${i + 1}: ${p.type}
- **URL:** ${p.url}
- **Print computador:** ${p.screenshots && p.screenshots.desktop ? p.screenshots.desktop : 'FALHOU'}
- **Print celular:** ${p.screenshots && p.screenshots.celular ? p.screenshots.celular : 'FALHOU'}${p.screenshots_observacao ? ` (${p.screenshots_observacao})` : ''}
- **Headline:** ${p.headline || 'N/A'}
- **Sub-headline:** ${p.subheadline || 'N/A'}
- **CTAs:** ${p.ctas.join(', ') || 'N/A'}
- **Preco:** ${p.price || 'N/A'}
- **Timer/Urgencia:** ${p.timer ? 'Sim' : 'Nao'}
- **Campos do form:** ${p.form_fields.length > 0 ? p.form_fields.map(f => `${f.label || f.name} (${f.type})`).join(', ') : 'Nenhum'}
`).join('\n')}

## Resumo
- **Total de paginas:** ${pagesData.length}
- **Tipo de funil:** ${pagesData.map(p => p.type).join(' → ')}
- **Tem VSL:** ${pagesData.some(p => p.type === 'VSL') ? 'Sim' : 'Nao'}
- **Tem formulario:** ${pagesData.some(p => p.form_fields.length > 0) ? 'Sim' : 'Nao'}
- **Tem timer:** ${pagesData.some(p => p.timer) ? 'Sim' : 'Nao'}
`;

  fs.writeFileSync(mapPath, mapContent);
  console.log(`\nMapa visual salvo: ${mapPath}`);
  console.log(`Total de paginas capturadas: ${pagesData.length}`);

  await browser.close();
}

main().catch(err => {
  console.error('Erro fatal:', err.message);
  process.exit(1);
});
