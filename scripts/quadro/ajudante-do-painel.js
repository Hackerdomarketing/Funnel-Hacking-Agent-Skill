#!/usr/bin/env node
// Ajudante do painel: serve a pasta Funnel Hacking SO para este computador (127.0.0.1) e atende o botao
// "Excluir caso" da lista CASOS-HACKEADOS.html, mandando a pasta do caso para a LIXEIRA do sistema.
// Por que existe: aberto por dois cliques (file://), o navegador proibe a pagina de mexer em pastas. Pelo ajudante,
// a lista abre em http://127.0.0.1:<porta>/ e o "Excluir" funciona; o resto do painel continua igual.
//
// Uso:
//   node scripts/quadro/ajudante-do-painel.js --abrir        liga o ajudante (se ja nao estiver ligado) e abre a lista
//   node scripts/quadro/ajudante-do-painel.js                so liga (e imprime o endereco)
//   node scripts/quadro/ajudante-do-painel.js --excluir <id>  manda o caso para a Lixeira pelo terminal (pedido feito no chat)
//   opcoes: --raiz <pasta> (padrao: Documentos/Funnel Hacking) · --porta <n> (padrao: 47815)
//
// Seguranca: so aceita pedidos de 127.0.0.1; a exclusao exige a senha que o ajudante poe na lista quando a serve e
// a origem exata do proprio ajudante (um site da internet nao consegue pedir); so exclui pastas que a lista mostra
// como caso, dentro da raiz; nunca apaga de vez (vai para a Lixeira; se a Lixeira falhar, nada e apagado).
// Desliga sozinho depois de 8 horas sem uso.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { pastaDoFunnelHacking } = require('./caminhos');
const { montarListaDeCasos, descobrirCasos, NOME_DA_LISTA } = require('./montar-lista-de-casos');
const { comandoParaAbrir } = require('./montar-quadro');

const PORTA_PADRAO = 47815;
const HORAS_SEM_USO_ATE_DESLIGAR = 8;
const CAMINHO_DA_SAUDE = '/__ajudante/saude';
const CAMINHO_DE_EXCLUIR = '/__ajudante/excluir-caso';
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf',
};

// ---------------------------------------------------------------- Lixeira de cada sistema (nunca apaga de vez)
// O caminho vai sempre como argumento separado (nunca colado num texto de shell).
function comandosDaLixeira(pasta, plataforma = process.platform) {
  if (plataforma === 'darwin') {
    return [
      { comando: '/usr/bin/trash', argumentos: [pasta] },   // macOS 15 ou mais novo
      { comando: 'osascript', argumentos: ['-e', 'on run argv', '-e', 'tell application "Finder" to delete (POSIX file (item 1 of argv) as alias)', '-e', 'end run', pasta] },
    ];
  }
  if (plataforma === 'win32') {
    const script = "Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($env:PASTA_PARA_A_LIXEIRA, 'OnlyErrorDialogs', 'SendToRecycleBin')";
    return [{ comando: 'powershell.exe', argumentos: ['-NoProfile', '-NonInteractive', '-Command', script], ambiente: { PASTA_PARA_A_LIXEIRA: pasta } }];
  }
  return [{ comando: 'gio', argumentos: ['trash', pasta] }, { comando: 'kioclient5', argumentos: ['move', pasta, 'trash:/'] }];
}

function mandarParaALixeira(pasta, plataforma = process.platform, rodar = spawnSync) {
  const tentativas = [];
  for (const { comando, argumentos, ambiente } of comandosDaLixeira(pasta, plataforma)) {
    const resultado = rodar(comando, argumentos, { encoding: 'utf8', windowsHide: true, env: { ...process.env, ...(ambiente || {}) } });
    if (!resultado.error && resultado.status === 0 && !fs.existsSync(pasta)) return { ok: true };
    tentativas.push(`${path.basename(comando)}: ${resultado.error ? resultado.error.message : String(resultado.stderr || '').trim() || `saiu com ${resultado.status}`}`);
  }
  return { ok: false, motivo: tentativas.join(' · ') };
}

// ---------------------------------------------------------------- qual pasta pode ser excluida
// So um caso que a lista mostra (descobrirCasos), dentro da raiz, nunca a propria raiz.
function pastaDoCasoParaExcluir(raiz, id) {
  if (typeof id !== 'string' || !id.trim() || id.includes('\\') || id.split('/').some(parte => !parte || parte === '.' || parte === '..')) return null;
  const { visiveis } = descobrirCasos(raiz);
  if (!visiveis.includes(id)) return null;
  const pasta = path.resolve(raiz, ...id.split('/'));
  const relativo = path.relative(path.resolve(raiz), pasta);
  if (!relativo || relativo.startsWith('..') || path.isAbsolute(relativo)) return null;
  return pasta;
}

// ---------------------------------------------------------------- servidor
function criarServidor({ raiz, porta, senha, aoUsar = () => {}, lixeira = mandarParaALixeira }) {
  const origemPermitida = `http://127.0.0.1:${porta}`;
  const responder = (res, codigo, corpo, tipo = 'application/json; charset=utf-8') => {
    res.writeHead(codigo, { 'Content-Type': tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(typeof corpo === 'string' || Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo));
  };
  return http.createServer((req, res) => {
    aoUsar();
    // so atende quem chama pelo endereco exato (um site que se passa por endereco local, com DNS trocado, e recusado)
    if (req.headers.host !== `127.0.0.1:${porta}`) return responder(res, 403, { erro: 'Endereço não permitido.' });
    const url = new URL(req.url, origemPermitida);
    if (req.method === 'GET' && url.pathname === CAMINHO_DA_SAUDE) return responder(res, 200, { ajudante: 'funnel-hacking', raiz });

    if (url.pathname === CAMINHO_DE_EXCLUIR) {
      if (req.method !== 'POST') return responder(res, 405, { erro: 'Use POST.' });
      if (req.headers.origin !== origemPermitida || req.headers['x-senha-do-ajudante'] !== senha) return responder(res, 403, { erro: 'Pedido recusado: não veio do painel aberto pelo ajudante.' });
      let corpo = '';
      req.on('data', parte => { corpo += parte; if (corpo.length > 10000) req.destroy(); });
      req.on('end', () => {
        let id;
        try { id = JSON.parse(corpo).id; } catch (_) { return responder(res, 400, { erro: 'Pedido sem o caso.' }); }
        const pasta = pastaDoCasoParaExcluir(raiz, id);
        if (!pasta) return responder(res, 404, { erro: `"${id}" não é um caso desta lista.` });
        const resultado = lixeira(pasta);
        if (!resultado.ok) return responder(res, 500, { erro: `Não consegui mandar a pasta para a Lixeira (nada foi apagado). ${resultado.motivo}` });
        try { montarListaDeCasos(raiz); } catch (erro) { return responder(res, 200, { ok: true, aviso: `A pasta foi para a Lixeira, mas a lista não foi refeita: ${erro.message}` }); }
        return responder(res, 200, { ok: true });
      });
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return responder(res, 405, { erro: 'Só leitura.' });
    let relativo;
    try { relativo = decodeURIComponent(url.pathname).replace(/^\/+/, ''); } catch (_) { return responder(res, 400, 'Endereço inválido.', 'text/plain; charset=utf-8'); }
    const alvo = path.resolve(raiz, relativo || NOME_DA_LISTA);
    const dentro = path.relative(path.resolve(raiz), alvo);
    if (dentro.startsWith('..') || path.isAbsolute(dentro)) return responder(res, 403, 'Fora da pasta do Funnel Hacking.', 'text/plain; charset=utf-8');
    let dados;
    try { dados = fs.statSync(alvo); } catch (_) { return responder(res, 404, 'Não encontrado.', 'text/plain; charset=utf-8'); }
    if (dados.isDirectory()) {
      // "Abrir a pasta do caso": lista simples dos arquivos (o navegador nao abre o Finder/Explorer a partir de http)
      const itens = fs.readdirSync(alvo, { withFileTypes: true }).filter(i => !i.name.startsWith('.')).sort((a, b) => a.name.localeCompare(b.name));
      const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const base = url.pathname.endsWith('/') ? url.pathname : url.pathname + '/';
      return responder(res, 200, `<!doctype html><meta charset="utf-8"><title>${esc(dentro || 'Funnel Hacking')}</title><body style="font:15px system-ui;background:#111;color:#eee;padding:24px"><h1 style="font-size:18px">${esc(dentro || 'Funnel Hacking')}</h1><ul>${itens.map(i => `<li><a style="color:#eee" href="${base}${encodeURIComponent(i.name)}${i.isDirectory() ? '/' : ''}">${esc(i.name)}${i.isDirectory() ? '/' : ''}</a></li>`).join('')}</ul></body>`, 'text/html; charset=utf-8');
    }
    const tipo = TIPOS[path.extname(alvo).toLowerCase()] || 'application/octet-stream';
    if (path.basename(alvo) === NOME_DA_LISTA && path.dirname(alvo) === path.resolve(raiz)) {
      const html = fs.readFileSync(alvo, 'utf8').replace('</head>', `<script>window.AJUDANTE_DO_PAINEL = ${JSON.stringify({ senha })};</script>\n</head>`);
      return responder(res, 200, html, tipo);
    }
    // videos: respeita pedidos por pedaco (Range), para o player poder avancar
    const intervalo = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (intervalo && (intervalo[1] || intervalo[2])) {
      const inicio = intervalo[1] ? Number(intervalo[1]) : Math.max(0, dados.size - Number(intervalo[2]));
      const fim = intervalo[1] && intervalo[2] ? Math.min(Number(intervalo[2]), dados.size - 1) : dados.size - 1;
      if (inicio > fim || inicio >= dados.size) { res.writeHead(416, { 'Content-Range': `bytes */${dados.size}` }); return res.end(); }
      res.writeHead(206, { 'Content-Type': tipo, 'Cache-Control': 'no-cache', 'Content-Range': `bytes ${inicio}-${fim}/${dados.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': fim - inicio + 1 });
      return req.method === 'HEAD' ? res.end() : fs.createReadStream(alvo, { start: inicio, end: fim }).pipe(res);
    }
    // no-cache: o quadro e a lista sao remontados a toda hora; o navegador sempre confere se ha versao nova
    res.writeHead(200, { 'Content-Type': tipo, 'Content-Length': dados.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', 'Last-Modified': dados.mtime.toUTCString() });
    return req.method === 'HEAD' ? res.end() : fs.createReadStream(alvo).pipe(res);
  });
}

// ---------------------------------------------------------------- ligar (ou reaproveitar o que ja esta ligado)
function perguntarSaude(porta) {
  return new Promise(resolver => {
    const pedido = http.get({ host: '127.0.0.1', port: porta, path: CAMINHO_DA_SAUDE, timeout: 800 }, res => {
      let corpo = ''; res.on('data', p => { corpo += p; });
      res.on('end', () => { try { resolver(JSON.parse(corpo)); } catch (_) { resolver({ outro: true }); } });
    });
    pedido.on('timeout', () => { pedido.destroy(); resolver(null); });
    pedido.on('error', () => resolver(null));
  });
}

function abrirNoNavegador(endereco) {
  const { comando, argumentos } = comandoParaAbrir(endereco);
  try { const p = spawn(comando, argumentos, { detached: true, stdio: 'ignore', windowsHide: true }); p.on('error', () => {}); p.unref(); } catch (_) { /* sem navegador */ }
}

function lerArgumentos(argumentos) {
  const opcoes = { abrir: false, servir: false, porta: PORTA_PADRAO };
  for (let i = 0; i < argumentos.length; i++) {
    if (argumentos[i] === '--abrir') opcoes.abrir = true;
    else if (argumentos[i] === '--servir') opcoes.servir = true;
    else if (argumentos[i] === '--raiz') opcoes.raiz = argumentos[++i];
    else if (argumentos[i] === '--porta') opcoes.porta = Number(argumentos[++i]);
    else if (argumentos[i] === '--excluir') opcoes.excluir = argumentos[++i];
  }
  return opcoes;
}

async function principal(argumentos) {
  const opcoes = lerArgumentos(argumentos);
  const raiz = path.resolve(opcoes.raiz || pastaDoFunnelHacking());
  const endereco = `http://127.0.0.1:${opcoes.porta}/${NOME_DA_LISTA}`;

  if (opcoes.servir) {   // o processo de fundo: fica ligado servindo
    let ultimoUso = Date.now();
    const servidor = criarServidor({ raiz, porta: opcoes.porta, senha: crypto.randomBytes(24).toString('hex'), aoUsar: () => { ultimoUso = Date.now(); } });
    servidor.listen(opcoes.porta, '127.0.0.1');
    setInterval(() => { if (Date.now() - ultimoUso > HORAS_SEM_USO_ATE_DESLIGAR * 3600e3) process.exit(0); }, 60e3).unref();
    return null;
  }

  if (opcoes.excluir !== undefined) {   // pedido feito no chat (a IA ja confirmou com o usuario)
    const pasta = pastaDoCasoParaExcluir(raiz, opcoes.excluir);
    if (!pasta) { console.error(`Erro: "${opcoes.excluir}" não é um caso da lista (use o nome da pasta do caso, ex.: "maria-exemplo").`); return 1; }
    const resultado = mandarParaALixeira(pasta);
    if (!resultado.ok) { console.error(`Erro: não consegui mandar para a Lixeira (nada foi apagado). ${resultado.motivo}`); return 1; }
    montarListaDeCasos(raiz);
    console.log(`✅ Caso "${opcoes.excluir}" foi para a Lixeira. Lista de casos refeita.`);
    return 0;
  }
  if (!fs.existsSync(path.join(raiz, NOME_DA_LISTA))) montarListaDeCasos(raiz);
  let saude = await perguntarSaude(opcoes.porta);
  if (saude && saude.raiz !== raiz) {
    console.error(`Erro: a porta ${opcoes.porta} já está em uso por ${saude.ajudante ? `outro ajudante (pasta ${saude.raiz})` : 'outro programa'}. Use --porta <outra>.`);
    return 1;
  }
  if (!saude) {
    const filho = spawn(process.execPath, [__filename, '--servir', '--raiz', raiz, '--porta', String(opcoes.porta)], { detached: true, stdio: 'ignore', windowsHide: true });
    filho.unref();
    for (let i = 0; i < 40 && !saude; i++) { await new Promise(r => setTimeout(r, 150)); saude = await perguntarSaude(opcoes.porta); }
    if (!saude) { console.error('Erro: o ajudante não ligou.'); return 1; }
  }
  if (opcoes.abrir) abrirNoNavegador(endereco);
  console.log(`✅ Painel: ${endereco}`);
  return 0;
}

module.exports = { criarServidor, pastaDoCasoParaExcluir, comandosDaLixeira, mandarParaALixeira, PORTA_PADRAO };

if (require.main === module) {
  principal(process.argv.slice(2)).then(codigo => { if (codigo !== null) process.exitCode = codigo; }, erro => { console.error(`Erro: ${erro.message}`); process.exitCode = 1; });
}
