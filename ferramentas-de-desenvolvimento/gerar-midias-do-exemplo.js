#!/usr/bin/env node
// FERRAMENTA DE DESENVOLVIMENTO (nao roda no computador do usuario).
// Gera as midias FICTICIAS do caso de exemplo (assets/quadro-infinito/exemplo/funnel-hacking/):
// prints de paginas inventadas (PNG, desenhados pelo Playwright a partir de HTML simples) e dois videos curtos
// (gravados pelo Playwright e convertidos para MP4 pelo ffmpeg, para ficarem iguais aos videos que a pesquisa salva).
// Uso:  node ferramentas-de-desenvolvimento/gerar-midias-do-exemplo.js
// Refaz tudo do zero (sobrescreve as midias). Os textos da ficha (quadro/*.json, .md, .txt) sao escritos a mao.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..', 'assets', 'quadro-infinito', 'exemplo', 'funnel-hacking');
const CASO = path.join(RAIZ, 'clinica-sorriso-exemplo');
const PONTA = path.join(RAIZ, 'laboratorio-exemplo');

const CELULAR = { width: 390, height: 780 };
const COMPUTADOR = { width: 1280, height: 760 };

// ---------- fotos realistas (geradas por IA, pessoas e lugares ficticios) usadas nas paginas ----------
// Ficam em ferramentas-de-desenvolvimento/fotos-do-exemplo/ (JPEG leve). Cada pagina as recebe embutidas (data URI).
const PASTA_DAS_FOTOS = path.join(__dirname, 'fotos-do-exemplo');
const cacheDeFotos = {};
function foto(nome) {
  if (!cacheDeFotos[nome]) cacheDeFotos[nome] = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(PASTA_DAS_FOTOS, `${nome}.jpg`)).toString('base64');
  return cacheDeFotos[nome];
}
const img = (nome, classe = 'foto', extra = '') => `<img class="${classe}" src="${foto(nome)}" alt="" ${extra}>`;

// ---------- um molde de pagina ficticia: cores da "marca" + blocos ----------
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;background:var(--fundo);color:var(--texto);-webkit-font-smoothing:antialiased}
.topo{display:flex;align-items:center;gap:10px;padding:13px 18px;background:#fff;color:var(--texto);font-weight:800;letter-spacing:.01em;box-shadow:0 1px 0 rgba(0,0,0,.06)}
.topo .logo{width:30px;height:30px;border-radius:50%;background:var(--marca);display:grid;place-items:center;color:#fff;font-size:15px}
.topo .menu{margin-left:auto;opacity:.6;font-weight:600;font-size:13px}
.miolo{padding:20px 18px;display:flex;flex-direction:column;gap:14px}
.largo .miolo{max-width:1080px;margin:0 auto;padding:40px 24px;display:grid;grid-template-columns:1.1fr .9fr;gap:32px;align-items:start}
.selo{align-self:flex-start;background:var(--claro);color:var(--marca);font-weight:800;font-size:11px;padding:6px 11px;border-radius:99px;text-transform:uppercase;letter-spacing:.07em}
h1{font-size:25px;line-height:1.18;font-weight:850;letter-spacing:-.01em}
.largo h1{font-size:40px}
.sub{font-size:15px;line-height:1.5;opacity:.75}
.foto{display:block;width:100%;height:190px;object-fit:cover;border-radius:16px;box-shadow:0 10px 28px rgba(0,0,0,.12)}
.foto.alta{height:260px}
.video{position:relative;border-radius:14px;overflow:hidden;box-shadow:0 10px 28px rgba(0,0,0,.18)}
.video img{display:block;width:100%;height:200px;object-fit:cover}
.video::before{content:"";position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;background:rgba(0,0,0,.55)}
.video::after{content:"";position:absolute;left:50%;top:50%;margin:-13px 0 0 -7px;border-left:22px solid #fff;border-top:13px solid transparent;border-bottom:13px solid transparent}
.video span{position:absolute;bottom:9px;right:10px;background:rgba(0,0,0,.7);color:#fff;font-size:12px;font-weight:700;padding:3px 7px;border-radius:6px}
.video i{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.35)}.video i b{display:block;height:100%;width:8%;background:#e53935}
.botao{background:var(--botao);color:#fff;font-weight:850;text-align:center;padding:17px;border-radius:12px;font-size:16px;text-transform:uppercase;letter-spacing:.03em;box-shadow:0 6px 16px rgba(0,0,0,.16)}
.botao.apagado{background:#c9c9c9;box-shadow:none}
.opcao{border:1.5px solid #e1e5e6;border-radius:14px;padding:15px 16px;font-weight:700;font-size:15px;background:#fff;display:flex;justify-content:space-between;align-items:center}
.opcao::after{content:"";width:18px;height:18px;border-radius:50%;border:2px solid #cfd6d7}
.opcao.marcada{border-color:var(--marca);background:var(--claro)}.opcao.marcada::after{border:6px solid var(--marca)}
.barra{height:6px;border-radius:9px;background:#e6e9ea;overflow:hidden}.barra i{display:block;height:100%;background:var(--marca)}
.campo{border:1px solid #d7dcdd;border-radius:10px;padding:14px;font-size:14px;color:#8a9496;background:#fff}
.caixa{border:1px solid #e3e6e7;border-radius:16px;padding:16px;background:#fff;display:flex;flex-direction:column;gap:10px;box-shadow:0 4px 14px rgba(0,0,0,.04)}
.produto{display:flex;gap:12px;align-items:center}.produto img{width:64px;height:64px;border-radius:12px;object-fit:cover;flex:none}
.produto b{font-size:15px;line-height:1.3}.produto small{display:block;font-size:12px;opacity:.6;margin-top:3px}
.bump{border:2px dashed #e2a83d;background:#fff9ec;border-radius:14px;padding:12px;display:flex;gap:12px;align-items:center}
.bump img{width:58px;height:58px;border-radius:10px;object-fit:cover;flex:none}.bump div{font-size:13px;line-height:1.4}.bump b{color:#b3261e}
.linha{display:flex;justify-content:space-between;font-size:14px}.linha b{font-size:16px}
.preco{font-size:34px;font-weight:900;color:var(--marca)}
.lista li{margin-left:18px;font-size:15px;line-height:1.8}
.estrelas{color:#f5a623;font-size:15px;letter-spacing:2px}.estrelas span{color:var(--texto);opacity:.6;font-size:12px;letter-spacing:0;margin-left:6px}
.depo{display:flex;gap:10px;align-items:center;font-size:13px;background:#fff;border-radius:12px;padding:10px;border:1px solid #eceff0}.depo img{width:40px;height:40px;border-radius:50%;object-fit:cover;flex:none}
.seguro{display:flex;justify-content:center;gap:14px;font-size:11px;opacity:.6;font-weight:600}
.erro{display:grid;place-items:center;text-align:center;gap:10px;padding:60px 20px;color:#444}
.erro b{font-size:64px;color:#c0392b}
.rodape{font-size:11px;opacity:.5;text-align:center;padding:14px}
.anuncio{position:relative;width:360px;height:640px;overflow:hidden;color:#fff;font-family:-apple-system,"Segoe UI",Helvetica,Arial,sans-serif}
.anuncio>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.anuncio .sombra{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.45) 0%,rgba(0,0,0,0) 28%,rgba(0,0,0,0) 48%,rgba(0,0,0,.82) 100%)}
.anuncio .perfil{position:absolute;left:14px;top:14px;display:flex;gap:8px;align-items:center;font-size:13px;font-weight:700}
.anuncio .perfil i{width:30px;height:30px;border-radius:50%;background:var(--marca);display:grid;place-items:center;font-style:normal;font-size:14px;border:2px solid #fff}
.anuncio .perfil small{display:block;font-weight:500;opacity:.8;font-size:11px}
.anuncio .texto{position:absolute;left:18px;right:18px;bottom:92px;font-size:27px;line-height:1.15;font-weight:850;text-shadow:0 2px 10px rgba(0,0,0,.4)}
.anuncio .texto small{display:block;font-size:15px;font-weight:600;margin-top:8px;opacity:.92}
.anuncio .cta{position:absolute;left:18px;right:18px;bottom:24px;background:#fff;color:#111;text-align:center;font-weight:800;padding:14px;border-radius:10px;font-size:15px}
`;
const TEMAS = {
  clinica: { marca: '#0f7c8c', claro: '#e2f3f4', fundo: '#f7fafa', texto: '#11282b', botao: '#e2632d', nome: 'Clínica Sorriso Exemplo' },
  checkout: { marca: '#3b3fb6', claro: '#e7e8fb', fundo: '#f5f6fb', texto: '#1a1b33', botao: '#1e9e57', nome: 'PagaFácil Exemplo' },
  mentoria: { marca: '#7a3fb0', claro: '#f0e6fa', fundo: '#faf7fd', texto: '#241430', botao: '#e2632d', nome: 'Mentoria Consultório Cheio' },
  laboratorio: { marca: '#5a6b2f', claro: '#eef2dc', fundo: '#fbfcf6', texto: '#1f2611', botao: '#5a6b2f', nome: 'Laboratório Prótese Exemplo' },
};
const varsDoTema = (t) => `--marca:${t.marca};--claro:${t.claro};--fundo:${t.fundo};--texto:${t.texto};--botao:${t.botao}`;
function pagina(tema, blocos, { largo = false } = {}) {
  const t = TEMAS[tema];
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body class="${largo ? 'largo' : ''}" style="${varsDoTema(t)}">
    <div class="topo"><span class="logo">✦</span>${t.nome}<span class="menu">${largo ? 'Início · Tratamentos · Contato' : '☰'}</span></div>
    <div class="miolo">${blocos}</div><div class="rodape">Página fictícia criada para o exemplo da skill Funnel Hacking · example.com</div></body></html>`;
}
// anuncio de stories: foto inteira, texto por cima e botao (como os anuncios de verdade)
function anuncio(tema, nomeDaFoto, texto, cta) {
  const t = TEMAS[tema];
  return `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}body{background:#000}</style></head><body style="${varsDoTema(t)}">
    <div class="anuncio">${img(nomeDaFoto, '')}<div class="sombra"></div><div class="perfil"><i>✦</i><span>${t.nome}<small>Patrocinado · example.com</small></span></div><div class="texto">${texto}</div><div class="cta">${cta}</div></div></body></html>`;
}
const opcoes = (lista, marcada) => lista.map((o, i) => `<div class="opcao${i === marcada ? ' marcada' : ''}">${o}</div>`).join('');
const estrelas = (nota) => `<div class="estrelas">★★★★★<span>${nota}</span></div>`;
const bumpDoKit = () => `<div class="bump">${img('foto-kit-clareamento', '')}<div>☐ <b>Sim, quero o kit de clareamento caseiro</b> por + R$ 147 (só nesta página)</div></div>`;

// ---------- os prints (nome do arquivo -> pagina) ----------
const PRINTS = [
  [CASO, 'objetivo-4-funis/screenshots/01-quiz-capa.png', CELULAR, pagina('clinica', `<span class="selo">Teste de 1 minuto</span><h1>Seu sorriso combina com lentes de contato dental?</h1><p class="sub">Responda 4 perguntas e veja o plano indicado para o seu caso.</p>${img('foto-sorriso-mulher', 'foto alta')}${estrelas('4,9 · 1.200 pacientes atendidos')}<div class="botao">Começar o teste</div>`)],
  [CASO, 'objetivo-4-funis/screenshots/02-quiz-p1.png', CELULAR, pagina('clinica', `<div class="barra"><i style="width:25%"></i></div><span class="selo">Pergunta 1 de 4</span><h1>O que mais incomoda no seu sorriso?</h1>${opcoes(['Dentes amarelados', 'Dentes desalinhados', 'Espaços entre os dentes', 'Dentes desgastados'], 0)}`)],
  [CASO, 'objetivo-4-funis/screenshots/03-quiz-p2.png', CELULAR, pagina('clinica', `<div class="barra"><i style="width:50%"></i></div><span class="selo">Pergunta 2 de 4</span><h1>Há quanto tempo você pensa em resolver isso?</h1>${opcoes(['Menos de 6 meses', 'De 6 meses a 2 anos', 'Mais de 2 anos'], 2)}`)],
  [CASO, 'objetivo-4-funis/screenshots/04-quiz-fim.png', CELULAR, pagina('clinica', `<span class="selo">Seu resultado</span><h1>Ana, o seu caso é indicado para lentes de contato dental</h1><p class="sub">O primeiro passo é a avaliação com escaneamento 3D. Vagas desta semana:</p>${img('foto-escaneamento-3d')}<div class="caixa"><div class="linha"><span>Avaliação completa</span><b>R$ 97</b></div><div class="linha"><span>Escaneamento 3D</span><b>incluso</b></div></div><div class="botao">Garantir minha avaliação</div>`)],
  [CASO, 'objetivo-4-funis/screenshots/05-vsl-celular.png', CELULAR, pagina('clinica', `<h1>Como ter o sorriso que você quer sem desgastar os seus dentes</h1><div class="video">${img('foto-dra-exemplo-vsl', '')}<span>12:40</span><i><b></b></i></div><p class="sub">O botão para agendar aparece no fim do vídeo.</p><div class="botao apagado">Agendar avaliação · R$ 97</div><div class="depo">${img('foto-sorriso-mulher', '')}<span>“Fiz em duas consultas.” — paciente fictícia ${estrelas('')}</span></div>`)],
  [CASO, 'objetivo-4-funis/screenshots/06-ck97-celular.png', CELULAR, pagina('checkout', `<div class="caixa"><div class="produto">${img('foto-escaneamento-3d', '')}<div><b>Avaliação com escaneamento 3D</b><small>Clínica Sorriso Exemplo</small></div></div><div class="linha"><span>Total</span><b class="preco">R$ 97</b></div><div class="linha"><span>ou 3x de</span><b>R$ 34,30</b></div></div><div class="campo">Nome completo</div><div class="campo">E-mail</div><div class="campo">WhatsApp</div>${bumpDoKit()}<div class="botao">Pagar agora</div><div class="seguro"><span>🔒 Pagamento seguro</span><span>✓ Compra protegida</span></div>`)],
  [CASO, 'objetivo-4-funis/screenshots/07-ck97-desktop.png', COMPUTADOR, pagina('checkout', `<div><h1>Avaliação com escaneamento 3D</h1><p class="sub">Clínica Sorriso Exemplo · unidade Centro</p>${img('foto-escaneamento-3d', 'foto alta')}<ul class="lista"><li>Consulta de 40 minutos</li><li>Escaneamento 3D do sorriso</li><li>Plano de tratamento por escrito</li></ul></div><div class="caixa"><div class="linha"><span>Total</span><b class="preco">R$ 97</b></div><div class="campo">Nome completo</div><div class="campo">E-mail</div><div class="campo">Cartão de crédito</div>${bumpDoKit()}<div class="botao">Pagar agora</div><div class="seguro"><span>🔒 Pagamento seguro</span><span>✓ Compra protegida</span></div></div>`, { largo: true })],
  [CASO, 'objetivo-4-funis/screenshots/08-obrigado.png', CELULAR, pagina('clinica', `<span class="selo">Pagamento aprovado</span><h1>Sua avaliação está garantida!</h1><p class="sub">Em até 10 minutos a nossa equipe chama você no WhatsApp para escolher o horário.</p>${img('foto-recepcao-whatsapp')}<div class="botao" style="background:#1fa855">Falar com a clínica agora</div>`)],
  [CASO, 'objetivo-4-funis/screenshots/09-aula-celular.png', CELULAR, pagina('mentoria', `<span class="selo">Aula gratuita · ao vivo</span><h1>Consultório cheio sem depender de convênio</h1><p class="sub">Terça às 20h com a Dra. Exemplo. Para dentistas.</p>${img('foto-aula-mentoria')}<div class="campo">Seu nome</div><div class="campo">Seu WhatsApp</div><div class="botao">Quero participar</div>`)],
  [CASO, 'objetivo-4-funis/screenshots/10-aula-desktop.png', COMPUTADOR, pagina('mentoria', `<div><span class="selo">3 aulas ao vivo</span><h1>Semana do Consultório Cheio</h1><p class="sub">Aulas gratuitas para dentistas. Na última aula: oferta da mentoria em grupo.</p>${img('foto-aula-mentoria', 'foto alta')}</div><div class="caixa"><div class="campo">Seu nome</div><div class="campo">Seu e-mail</div><div class="campo">Seu WhatsApp</div><div class="botao">Garantir minha vaga</div></div>`, { largo: true })],
  [CASO, 'objetivo-4-funis/screenshots/11-ck-erro.png', CELULAR, pagina('checkout', `<div class="erro"><b>404</b><h1>Produto indisponível</h1><p class="sub">Este link de pagamento não está mais ativo.</p></div>`)],
  [CASO, 'criativos-anuncios/criativo-01-capa.png', { width: 360, height: 640 }, anuncio('clinica', 'foto-escondendo-sorriso', '“Eu escondia o sorriso em todas as fotos.”', 'Fazer o teste')],
  [CASO, 'criativos-anuncios/criativo-02.png', { width: 360, height: 640 }, anuncio('clinica', 'foto-antes-depois', 'Antes e depois em 2 consultas', 'Agendar avaliação')],
  [CASO, 'criativos-anuncios/criativo-03.png', { width: 360, height: 640 }, anuncio('clinica', 'foto-escaneamento-3d', 'Avaliação com escaneamento 3D por R$ 97<small>Só esta semana.</small>', 'Quero a minha')],
  [PONTA, 'objetivo-4-funis/screenshots/01-parceiros-celular.png', CELULAR, pagina('laboratorio', `<span class="selo">Para clínicas parceiras</span><h1>Lentes de cerâmica entregues em 7 dias</h1><p class="sub">Atendemos a Clínica Sorriso Exemplo e outras 40 clínicas.</p>${img('foto-laboratorio-lentes', 'foto alta')}<div class="botao">Quero ser parceiro</div>`)],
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
  quadro: (aceso) => pagina('clinica', `<span class="selo">VSL · Sorriso sem medo</span><h1>Como ter o sorriso que você quer sem desgastar os seus dentes</h1><div class="video">${img('foto-dra-exemplo-vsl', '')}<span>12:40</span><i><b></b></i></div><div class="botao${aceso ? '' : ' apagado'}">Agendar avaliação · R$ 97</div>`)
};

// o video do anuncio: a foto fica e as frases trocam por cima (como um anuncio de stories)
function htmlDoVideo(tema, frases) {
  const quadros = frases.map((f, i) => `<div class="q" style="animation-delay:${i * 1.3}s">${f}</div>`).join('');
  return anuncio(tema, 'foto-escondendo-sorriso', `<div style="position:relative;height:130px">${quadros}</div>`, 'Fazer o teste')
    .replace('</style>', '.q{position:absolute;left:0;right:0;bottom:0;opacity:0;animation:aparece 1.3s linear forwards}@keyframes aparece{0%{opacity:0;transform:translateY(12px)}15%,85%{opacity:1;transform:none}100%{opacity:0}}</style>');
}

function escrever(destino, bytes) {
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, bytes);
}

async function principal() {
  const { chromium } = require('playwright');
  const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
  if (!ffmpeg) throw new Error('ffmpeg nao encontrado: os videos do exemplo sao MP4 (instale o ffmpeg e rode de novo).');
  const temPngquant = spawnSync('pngquant', ['--version']).status === 0;
  if (!temPngquant) console.warn('aviso: pngquant nao encontrado; os prints ficam maiores (limite de 3 MB do exemplo).');
  const navegador = await chromium.launch();
  try {
    for (const [base, relativo, tela, html] of PRINTS) {
      const pagina = await navegador.newPage({ viewport: tela, deviceScaleFactor: 1 });
      await pagina.setContent(html);
      const destinoDoPrint = path.join(base, ...relativo.split('/'));
      escrever(destinoDoPrint, await pagina.screenshot({ fullPage: true }));
      // com fotos, o PNG cheio fica pesado: o pngquant reduz as cores sem mudar a aparencia (o exemplo tem limite de 3 MB)
      if (temPngquant) spawnSync('pngquant', ['--force', '--skip-if-larger', '--quality=60-85', '--output', destinoDoPrint, destinoDoPrint]);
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
