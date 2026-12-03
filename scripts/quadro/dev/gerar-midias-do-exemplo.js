#!/usr/bin/env node
// FERRAMENTA DE DESENVOLVIMENTO (nao roda no computador do usuario).
// Gera as midias FICTICIAS do caso de exemplo (assets/quadro-infinito/exemplo/funnel-hacking/):
// prints de paginas inventadas (PNG, desenhados pelo Playwright a partir de HTML simples) e dois videos curtos
// (gravados pelo Playwright e convertidos para MP4 pelo ffmpeg, para ficarem iguais aos videos que a pesquisa salva).
// Uso:  node scripts/quadro/dev/gerar-midias-do-exemplo.js
// Refaz tudo do zero (sobrescreve as midias). Os textos da ficha (quadro/*.json, .md, .txt) sao escritos a mao.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..', '..', '..', 'assets', 'quadro-infinito', 'exemplo', 'funnel-hacking');
const CASO = path.join(RAIZ, 'clinica-sorriso-exemplo');
const PONTA = path.join(RAIZ, 'laboratorio-exemplo');

const CELULAR = { width: 390, height: 780 };
const COMPUTADOR = { width: 1280, height: 760 };

// ---------- um molde de pagina ficticia: cores da "marca" + blocos ----------
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;background:var(--fundo);color:var(--texto);}
.topo{display:flex;align-items:center;gap:10px;padding:14px 18px;background:var(--marca);color:#fff;font-weight:800;letter-spacing:.02em}
.topo .logo{width:28px;height:28px;border-radius:50%;background:#fff;display:grid;place-items:center;color:var(--marca);font-size:16px}
.topo .menu{margin-left:auto;opacity:.8;font-weight:600;font-size:13px}
.miolo{padding:22px 20px;display:flex;flex-direction:column;gap:14px}
.largo .miolo{max-width:1040px;margin:0 auto;padding:40px 24px;display:grid;grid-template-columns:1.1fr .9fr;gap:28px;align-items:start}
.selo{align-self:flex-start;background:var(--claro);color:var(--marca);font-weight:800;font-size:12px;padding:5px 10px;border-radius:99px;text-transform:uppercase;letter-spacing:.06em}
h1{font-size:26px;line-height:1.15;font-weight:900}
.largo h1{font-size:38px}
.sub{font-size:15px;line-height:1.45;opacity:.8}
.foto{height:180px;border-radius:14px;background:linear-gradient(135deg,var(--claro),var(--marca));position:relative;overflow:hidden}
.foto::after{content:"";position:absolute;left:50%;top:50%;width:120px;height:56px;margin:-28px 0 0 -60px;border-radius:0 0 60px 60px;background:#fff;opacity:.92}
.video{height:200px;border-radius:12px;background:#111;display:grid;place-items:center;color:#fff;font-size:13px;position:relative}
.video::before{content:"";width:0;height:0;border-left:30px solid #fff;border-top:18px solid transparent;border-bottom:18px solid transparent;opacity:.9}
.video span{position:absolute;bottom:10px;left:12px;opacity:.7}
.botao{background:var(--botao);color:#fff;font-weight:900;text-align:center;padding:16px;border-radius:12px;font-size:16px;text-transform:uppercase;letter-spacing:.03em}
.botao.apagado{background:#bbb}
.opcao{border:2px solid var(--claro);border-radius:12px;padding:14px;font-weight:700;font-size:15px;background:#fff}
.opcao.marcada{border-color:var(--marca);background:var(--claro)}
.barra{height:8px;border-radius:9px;background:#e6e6e6;overflow:hidden}.barra i{display:block;height:100%;background:var(--marca)}
.campo{border:1px solid #ccc;border-radius:10px;padding:13px;font-size:14px;color:#888;background:#fff}
.caixa{border:1px solid #ddd;border-radius:14px;padding:16px;background:#fff;display:flex;flex-direction:column;gap:10px}
.linha{display:flex;justify-content:space-between;font-size:14px}.linha b{font-size:16px}
.preco{font-size:34px;font-weight:900;color:var(--marca)}
.lista li{margin-left:18px;font-size:14px;line-height:1.7}
.depo{display:flex;gap:10px;align-items:center;font-size:13px}.depo i{width:38px;height:38px;border-radius:50%;background:var(--claro);flex:none}
.erro{display:grid;place-items:center;text-align:center;gap:10px;padding:60px 20px;color:#444}
.erro b{font-size:64px;color:#c0392b}
.rodape{font-size:11px;opacity:.55;text-align:center;padding:14px}
`;
const TEMAS = {
  clinica: { marca: '#0f7c8c', claro: '#d9f1f3', fundo: '#f6fbfb', texto: '#11282b', botao: '#e2632d', nome: 'Clínica Sorriso Exemplo' },
  checkout: { marca: '#3b3fb6', claro: '#e4e5fb', fundo: '#f4f5fb', texto: '#1a1b33', botao: '#1e9e57', nome: 'PagaFácil Exemplo' },
  mentoria: { marca: '#7a3fb0', claro: '#efe3fa', fundo: '#faf6fd', texto: '#241430', botao: '#e2632d', nome: 'Mentoria Consultório Cheio' },
  laboratorio: { marca: '#5a6b2f', claro: '#eef2dc', fundo: '#fbfcf6', texto: '#1f2611', botao: '#5a6b2f', nome: 'Laboratório Prótese Exemplo' },
};
function pagina(tema, blocos, { largo = false } = {}) {
  const t = TEMAS[tema];
  const vars = `--marca:${t.marca};--claro:${t.claro};--fundo:${t.fundo};--texto:${t.texto};--botao:${t.botao}`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body class="${largo ? 'largo' : ''}" style="${vars}">
    <div class="topo"><span class="logo">✦</span>${t.nome}<span class="menu">${largo ? 'Início · Tratamentos · Contato' : '☰'}</span></div>
    <div class="miolo">${blocos}</div><div class="rodape">Página fictícia criada para o exemplo da skill Funnel Hacking · example.com</div></body></html>`;
}
const opcoes = (lista, marcada) => lista.map((o, i) => `<div class="opcao${i === marcada ? ' marcada' : ''}">${o}</div>`).join('');

// ---------- os prints (nome do arquivo -> pagina) ----------
const PRINTS = [
  [CASO, 'objetivo-4-funis/screenshots/01-quiz-capa.png', CELULAR, pagina('clinica', `<span class="selo">Teste de 1 minuto</span><h1>Seu sorriso combina com lentes de contato dental?</h1><p class="sub">Responda 4 perguntas e veja o plano indicado para o seu caso.</p><div class="foto"></div><div class="botao">Começar o teste</div>`)],
  [CASO, 'objetivo-4-funis/screenshots/02-quiz-p1.png', CELULAR, pagina('clinica', `<div class="barra"><i style="width:25%"></i></div><span class="selo">Pergunta 1 de 4</span><h1>O que mais incomoda no seu sorriso?</h1>${opcoes(['Dentes amarelados', 'Dentes desalinhados', 'Espaços entre os dentes', 'Dentes desgastados'], 0)}`)],
  [CASO, 'objetivo-4-funis/screenshots/03-quiz-p2.png', CELULAR, pagina('clinica', `<div class="barra"><i style="width:50%"></i></div><span class="selo">Pergunta 2 de 4</span><h1>Há quanto tempo você pensa em resolver isso?</h1>${opcoes(['Menos de 6 meses', 'De 6 meses a 2 anos', 'Mais de 2 anos'], 2)}`)],
  [CASO, 'objetivo-4-funis/screenshots/04-quiz-fim.png', CELULAR, pagina('clinica', `<span class="selo">Seu resultado</span><h1>Ana, o seu caso é indicado para lentes de contato dental</h1><p class="sub">O primeiro passo é a avaliação com escaneamento 3D. Vagas desta semana:</p><div class="caixa"><div class="linha"><span>Avaliação completa</span><b>R$ 97</b></div><div class="linha"><span>Escaneamento 3D</span><b>incluso</b></div></div><div class="botao">Garantir minha avaliação</div>`)],
  [CASO, 'objetivo-4-funis/screenshots/05-vsl-celular.png', CELULAR, pagina('clinica', `<h1>Como ter o sorriso que você quer sem desgastar os seus dentes</h1><div class="video"><span>12:40</span></div><p class="sub">O botão para agendar aparece no fim do vídeo.</p><div class="botao apagado">Agendar avaliação · R$ 97</div><div class="depo"><i></i>“Fiz em duas consultas.” — paciente fictícia</div>`)],
  [CASO, 'objetivo-4-funis/screenshots/06-ck97-celular.png', CELULAR, pagina('checkout', `<h1>Avaliação com escaneamento 3D</h1><div class="caixa"><div class="linha"><span>Total</span><b class="preco">R$ 97</b></div><div class="linha"><span>ou 3x de</span><b>R$ 34,30</b></div></div><div class="campo">Nome completo</div><div class="campo">E-mail</div><div class="campo">WhatsApp</div><div class="caixa"><div class="linha"><span>☐ Adicionar kit de clareamento caseiro</span><b>+ R$ 147</b></div></div><div class="botao">Pagar agora</div>`)],
  [CASO, 'objetivo-4-funis/screenshots/07-ck97-desktop.png', COMPUTADOR, pagina('checkout', `<div><h1>Avaliação com escaneamento 3D</h1><p class="sub">Clínica Sorriso Exemplo · unidade Centro</p><ul class="lista"><li>Consulta de 40 minutos</li><li>Escaneamento 3D do sorriso</li><li>Plano de tratamento por escrito</li></ul></div><div class="caixa"><div class="linha"><span>Total</span><b class="preco">R$ 97</b></div><div class="campo">Nome completo</div><div class="campo">E-mail</div><div class="campo">Cartão de crédito</div><div class="caixa"><div class="linha"><span>☐ Adicionar kit de clareamento caseiro</span><b>+ R$ 147</b></div></div><div class="botao">Pagar agora</div></div>`, { largo: true })],
  [CASO, 'objetivo-4-funis/screenshots/08-obrigado.png', CELULAR, pagina('clinica', `<span class="selo">Pagamento aprovado</span><h1>Sua avaliação está garantida!</h1><p class="sub">Em até 10 minutos a nossa equipe chama você no WhatsApp para escolher o horário.</p><div class="foto"></div><div class="botao">Falar com a clínica agora</div>`)],
  [CASO, 'objetivo-4-funis/screenshots/09-aula-celular.png', CELULAR, pagina('mentoria', `<span class="selo">Aula gratuita · ao vivo</span><h1>Consultório cheio sem depender de convênio</h1><p class="sub">Terça às 20h com a Dra. Exemplo. Para dentistas.</p><div class="campo">Seu nome</div><div class="campo">Seu WhatsApp</div><div class="botao">Quero participar</div>`)],
  [CASO, 'objetivo-4-funis/screenshots/10-aula-desktop.png', COMPUTADOR, pagina('mentoria', `<div><span class="selo">3 aulas ao vivo</span><h1>Semana do Consultório Cheio</h1><p class="sub">Aulas gratuitas para dentistas. Na última aula: oferta da mentoria em grupo.</p></div><div class="caixa"><div class="campo">Seu nome</div><div class="campo">Seu e-mail</div><div class="campo">Seu WhatsApp</div><div class="botao">Garantir minha vaga</div></div>`, { largo: true })],
  [CASO, 'objetivo-4-funis/screenshots/11-ck-erro.png', CELULAR, pagina('checkout', `<div class="erro"><b>404</b><h1>Produto indisponível</h1><p class="sub">Este link de pagamento não está mais ativo.</p></div>`)],
  [CASO, 'criativos-anuncios/criativo-01-capa.png', { width: 360, height: 640 }, pagina('clinica', `<span class="selo">Anúncio · vídeo</span><h1>“Eu escondia o sorriso em todas as fotos.”</h1><div class="foto"></div><div class="botao">Fazer o teste</div>`)],
  [CASO, 'criativos-anuncios/criativo-02.png', { width: 360, height: 640 }, pagina('clinica', `<span class="selo">Anúncio · imagem</span><h1>Antes e depois em 2 consultas</h1><div class="foto"></div><div class="foto" style="height:120px;filter:saturate(.3)"></div><div class="botao">Agendar avaliação</div>`)],
  [CASO, 'criativos-anuncios/criativo-03.png', { width: 360, height: 640 }, pagina('clinica', `<span class="selo">Anúncio · imagem</span><h1>Avaliação com escaneamento 3D por R$ 97</h1><p class="sub">Só esta semana.</p><div class="foto"></div><div class="botao">Quero a minha</div>`)],
  [PONTA, 'objetivo-4-funis/screenshots/01-parceiros-celular.png', CELULAR, pagina('laboratorio', `<span class="selo">Para clínicas parceiras</span><h1>Lentes de cerâmica entregues em 7 dias</h1><p class="sub">Atendemos a Clínica Sorriso Exemplo e outras 40 clínicas.</p><div class="foto"></div><div class="botao">Quero ser parceiro</div>`)],
  [PONTA, 'objetivo-4-funis/screenshots/02-cadastro-celular.png', CELULAR, pagina('laboratorio', `<h1>Cadastro de clínica parceira</h1><div class="campo">Nome da clínica</div><div class="campo">CRO do responsável</div><div class="campo">Cidade</div><div class="botao">Enviar cadastro</div>`)],
];

// ---------- os videos (quadros que trocam; gravados e convertidos para MP4) ----------
const VIDEOS = [
  [CASO, 'criativos-anuncios/criativo-01.mp4', 'clinica', [
    '“Eu escondia o sorriso em todas as fotos.”', 'Até descobrir as lentes de contato dental.', 'Faça o teste de 1 minuto.']],
];

// A VSL tem a duracao da historia do caso (12:40, botao libera aos 10:52 = 85,8%): quadros parados a 1 quadro por
// segundo (o arquivo fica pequeno). Ate 10:52 o botao aparece apagado; depois, aceso.
const VSL = {
  base: CASO, relativo: 'vsls-capturados/vsl-sorriso-sem-medo.mp4', segundos: 12 * 60 + 40, botaoLibera: 10 * 60 + 52,
  quadro: (aceso) => pagina('clinica', `<span class="selo">VSL · Sorriso sem medo</span><h1>Como ter o sorriso que você quer sem desgastar os seus dentes</h1><div class="foto"></div><div class="botao${aceso ? '' : ' apagado'}">Agendar avaliação · R$ 97</div>`),
};

function htmlDoVideo(tema, frases) {
  const quadros = frases.map((f, i) => `<h1 class="q" style="animation-delay:${i * 1.3}s">${f}</h1>`).join('');
  return pagina(tema, `<div class="foto"></div><div style="position:relative;height:150px">${quadros}</div>`)
    .replace('</style>', '.q{position:absolute;inset:0;opacity:0;animation:aparece 1.3s linear forwards}@keyframes aparece{0%{opacity:0;transform:translateY(12px)}15%,85%{opacity:1;transform:none}100%{opacity:0}}</style>');
}

function escrever(destino, bytes) {
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, bytes);
}

async function principal() {
  const { chromium } = require('playwright');
  const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
  if (!ffmpeg) throw new Error('ffmpeg nao encontrado: os videos do exemplo sao MP4 (instale o ffmpeg e rode de novo).');
  const navegador = await chromium.launch();
  try {
    for (const [base, relativo, tela, html] of PRINTS) {
      const pagina = await navegador.newPage({ viewport: tela, deviceScaleFactor: 1 });
      await pagina.setContent(html);
      escrever(path.join(base, ...relativo.split('/')), await pagina.screenshot({ fullPage: true }));
      await pagina.close();
      console.log('print', relativo);
    }
    for (const [base, relativo, tema, frases] of VIDEOS) {
      const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'video-exemplo-'));
      try {
        const contexto = await navegador.newContext({ viewport: { width: 360, height: 640 }, recordVideo: { dir: pasta, size: { width: 360, height: 640 } } });
        const pagina = await contexto.newPage();
        await pagina.setContent(htmlDoVideo(tema, frases));
        await pagina.waitForTimeout(frases.length * 1300 + 300);
        await contexto.close();
        const webm = fs.readdirSync(pasta).find((a) => a.endsWith('.webm'));
        const destino = path.join(base, ...relativo.split('/'));
        fs.mkdirSync(path.dirname(destino), { recursive: true });
        const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(pasta, webm), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '32', '-preset', 'veryslow', '-movflags', '+faststart', '-an', destino], { encoding: 'utf8' });
        if (r.status !== 0) throw new Error(`ffmpeg falhou em ${relativo}: ${r.stderr}`);
        console.log('video', relativo);
      } finally {
        fs.rmSync(pasta, { recursive: true, force: true });
      }
    }
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'vsl-exemplo-'));
    try {
      const quadros = [];
      for (const aceso of [false, true]) {
        const p = await navegador.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 1 });
        await p.setContent(VSL.quadro(aceso));
        const arquivo = path.join(pasta, `quadro-${aceso ? 'aceso' : 'apagado'}.png`);
        fs.writeFileSync(arquivo, await p.screenshot());
        await p.close();
        quadros.push(arquivo);
      }
      const destino = path.join(VSL.base, ...VSL.relativo.split('/'));
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error',
        '-loop', '1', '-framerate', '1', '-t', String(VSL.botaoLibera), '-i', quadros[0],
        '-loop', '1', '-framerate', '1', '-t', String(VSL.segundos - VSL.botaoLibera), '-i', quadros[1],
        '-filter_complex', '[0:v][1:v]concat=n=2:v=1[v]', '-map', '[v]', '-r', '1', '-c:v', 'libx264', '-tune', 'stillimage', '-pix_fmt', 'yuv420p', '-crf', '38', '-g', '600', '-movflags', '+faststart', '-an', destino], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`ffmpeg falhou em ${VSL.relativo}: ${r.stderr}`);
      console.log('video', VSL.relativo);
    } finally {
      fs.rmSync(pasta, { recursive: true, force: true });
    }
  } finally {
    await navegador.close();
  }
}

principal().catch((erro) => { console.error(erro); process.exitCode = 1; });
