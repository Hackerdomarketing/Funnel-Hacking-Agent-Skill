// Gera miniaturas JPEG (480 px de largura, qualidade 70) de imagens e de um quadro de video.
// Imagens: Playwright, depois ffmpeg. Videos: ffmpeg, depois Playwright. O que nenhum caminho resolver vai para `falhas`
// e o painel usa os originais. Retorno sempre { gerou, falhas, motivo? }.
// Nunca altera os arquivos originais e nunca lanca erro.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawnSync } = require('child_process');

const LARGURA_DA_MINIATURA = 480;
const QUALIDADE_JPEG = 70;
const SEGUNDO_DO_QUADRO_DO_VIDEO = 1;
const ESPERA_MAXIMA_MS = 15000;

// segundo do video usado na miniatura: o item pode pedir outro (o montador pede 2 s para criativo e 8 s para VSL,
// como no quadro aprovado: o comeco da VSL costuma ser tela de abertura); padrao 1 s
function segundoDo(item) {
  const s = Number(item && item.segundo);
  return Number.isFinite(s) && s >= 0 ? s : SEGUNDO_DO_QUADRO_DO_VIDEO;
}

// REGRA UNICA do quadro do video (ffmpeg e Playwright): o segundo pedido, mas nunca depois da metade do video
// (video curto: um quadro do meio, igual nos dois caminhos). Sem duracao conhecida: o segundo pedido.
function segundoDoQuadro(pedido, duracao) {
  return Number.isFinite(duracao) && duracao > 0 ? Math.min(pedido, duracao / 2) : pedido;
}

// Duracao lida do proprio ffmpeg ("Duration: 00:00:03.00" na saida de erro): nao depende do ffprobe.
function duracaoPeloFfmpeg(comando, origem) {
  try {
    const r = spawnSync(comando, ['-hide_banner', '-i', origem], { encoding: 'utf8', timeout: 30000, windowsHide: true });
    const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(String(r.stderr || ''));
    return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : NaN;
  } catch (erro) {
    return NaN;
  }
}

function escaparParaHtml(texto) {
  return String(texto).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function paginaDaImagem(urlDaOrigem) {
  return `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">
<img id="alvo" src="${escaparParaHtml(urlDaOrigem)}" style="display:block;width:${LARGURA_DA_MINIATURA}px;height:auto">`;
}

function paginaDoVideo(urlDaOrigem) {
  return `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000">
<video id="video" src="${escaparParaHtml(urlDaOrigem)}" muted preload="auto" style="display:block;width:${LARGURA_DA_MINIATURA}px;height:auto"></video>
<canvas id="alvo" style="display:block"></canvas>`;
}

async function prepararImagem(pagina) {
  await pagina.waitForFunction(() => {
    const imagem = document.getElementById('alvo');
    return imagem.complete;
  }, null, { timeout: ESPERA_MAXIMA_MS });
  const carregou = await pagina.evaluate(() => document.getElementById('alvo').naturalWidth > 0);
  if (!carregou) throw new Error('imagem nao pode ser decodificada');
}

async function prepararVideo(pagina, segundoDoQuadro) {
  const resultado = await pagina.evaluate(({ segundo, espera, LARGURA }) => new Promise((resolver) => {
    const video = document.getElementById('video');
    const limite = setTimeout(() => resolver('tempo esgotado'), espera);
    const terminar = (valor) => { clearTimeout(limite); resolver(valor); };
    video.addEventListener('error', () => terminar('video nao pode ser decodificado'));
    /* A foto NAO e do <video> na tela: com a maquina ocupada, a tela ainda mostrava o quadro antigo na hora da foto
       (o compositor pinta depois do 'seeked'). O quadro buscado e DESENHADO num <canvas> (drawImage usa o quadro
       decodificado na posicao atual, sem depender da pintura) e a foto e do canvas, que nao muda mais. */
    let desenhou = false;
    const desenhar = () => {
      if (desenhou) return;
      desenhou = true;
      /* qualquer erro do canvas (quadro sem dados, canvas "sujo"...) sai JA: o montador cai para o ffmpeg ou o original */
      try {
        if (!(video.videoWidth > 0)) return terminar('video sem imagem');
        const canvas = document.getElementById('alvo');
        canvas.width = LARGURA; canvas.height = Math.max(1, Math.round(LARGURA * video.videoHeight / video.videoWidth));
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
        video.style.display = 'none';
        requestAnimationFrame(() => requestAnimationFrame(() => terminar('ok')));
      } catch (erro) {
        terminar(String((erro && erro.message) || erro || 'canvas falhou'));
      }
    };
    /* depois do 'seeked': espera o quadro buscado de verdade. Com requestVideoFrameCallback, o quadro novo apresentado
       (com uma reserva curta: buscar o mesmo segundo nao apresenta quadro novo); sem ele, 'canplay' se ainda faltam dados. */
    const quandoOQuadroChegar = () => {
      if (video.readyState < 2) { video.addEventListener('canplay', quandoOQuadroChegar, { once: true }); return; }
      if (typeof video.requestVideoFrameCallback === 'function') {
        video.requestVideoFrameCallback(() => desenhar());
        setTimeout(desenhar, 1000);
      } else {
        desenhar();
      }
    };
    const buscarQuadro = () => {
      const duracao = Number.isFinite(video.duration) ? video.duration : 0;
      const alvo = duracao > 0 ? Math.min(segundo, duracao / 2) : segundo;   /* mesma regra de segundoDoQuadro (scripts/quadro/miniaturas.js) */
      video.addEventListener('seeked', quandoOQuadroChegar, { once: true });
      video.currentTime = alvo;
    };
    // Os metadados podem ja ter chegado antes deste codigo rodar.
    if (video.error) terminar('video nao pode ser decodificado');
    else if (video.readyState >= 1) buscarQuadro();
    else video.addEventListener('loadedmetadata', buscarQuadro, { once: true });
  }), { segundo: segundoDoQuadro, espera: ESPERA_MAXIMA_MS, LARGURA: LARGURA_DA_MINIATURA });
  if (resultado !== 'ok') throw new Error(resultado);
}

async function gerarUma(navegador, item, pastaTemporaria, numero) {
  const pagina = await navegador.newPage({ viewport: { width: LARGURA_DA_MINIATURA, height: 800 } });
  try {
    const urlDaOrigem = pathToFileURL(path.resolve(item.origem)).href;
    const ehVideo = item.tipo === 'video';
    // A pagina vive no disco (file://) para o Chromium poder abrir imagem e video locais.
    const arquivoDaPagina = path.join(pastaTemporaria, `pagina-${numero}.html`);
    fs.writeFileSync(arquivoDaPagina, ehVideo ? paginaDoVideo(urlDaOrigem) : paginaDaImagem(urlDaOrigem));
    await pagina.goto(pathToFileURL(arquivoDaPagina).href);
    if (ehVideo) await prepararVideo(pagina, segundoDo(item)); else await prepararImagem(pagina);
    const buffer = await pagina.locator('#alvo').screenshot({ type: 'jpeg', quality: QUALIDADE_JPEG });
    fs.mkdirSync(path.dirname(item.destino), { recursive: true });
    fs.writeFileSync(item.destino, buffer);
  } finally {
    await pagina.close().catch(() => {});
  }
}

function ffmpegDisponivel(comando) {
  try {
    const resultado = spawnSync(comando, ['-version'], { encoding: 'utf8', timeout: 10000, windowsHide: true });
    return !resultado.error && resultado.status === 0;
  } catch (erro) {
    return false;
  }
}

function apagarSemErro(caminho) {
  try { fs.rmSync(caminho, { force: true }); } catch (erro) { /* nada a apagar ou caminho impossivel */ }
}

function apagarPastaSemErro(caminho) {
  try { fs.rmSync(caminho, { recursive: true, force: true }); } catch (erro) { /* ja nao existe */ }
}

function rodarFfmpeg(comando, argumentos, destino) {
  try {
    const resultado = spawnSync(comando, argumentos, { timeout: 60000, windowsHide: true });
    const deuCerto = !resultado.error && resultado.status === 0 && fs.existsSync(destino) && fs.statSync(destino).size > 0;
    if (!deuCerto) apagarSemErro(destino);
    return deuCerto;
  } catch (erro) {
    return false;
  }
}

// Redimensiona imagem ou tira um quadro de video com o ffmpeg (argumentos em lista, sem shell).
// Nunca lanca erro: qualquer problema (inclusive pasta de destino impossivel de criar) vira false.
function gerarComFfmpeg(comando, item) {
  try {
    fs.mkdirSync(path.dirname(item.destino), { recursive: true });
    const origem = path.resolve(item.origem);
    const filtro = `scale=${LARGURA_DA_MINIATURA}:-2`;
    const base = ['-nostdin', '-loglevel', 'error', '-y'];
    const saida = ['-frames:v', '1', '-vf', filtro, '-q:v', '4', item.destino];
    if (item.tipo !== 'video') return rodarFfmpeg(comando, [...base, '-i', origem, ...saida], item.destino);
    const segundo = segundoDoQuadro(segundoDo(item), duracaoPeloFfmpeg(comando, origem));
    // Se ainda assim nao sair quadro: tenta o primeiro.
    return rodarFfmpeg(comando, [...base, '-ss', String(segundo), '-i', origem, ...saida], item.destino)
      || rodarFfmpeg(comando, [...base, '-ss', '0', '-i', origem, ...saida], item.destino);
  } catch (erro) {
    return false;
  }
}

// itens: [{ origem, destino, tipo: 'imagem' | 'video', segundo?: numero (so video) }]
// opcoes.resolver: substitui require.resolve (os testes simulam playwright ausente com ele)
// opcoes.pastaTemporariaBase: pasta onde nasce a pasta temporaria (padrao os.tmpdir(); os testes usam uma so deles)
// opcoes.lancarNavegador: substitui chromium.launch (os testes simulam falha ao abrir o navegador)
// opcoes.ffmpeg: nome do programa ffmpeg (padrao 'ffmpeg'; os testes simulam ausencia com um nome falso)
async function gerarMiniaturas(itens, opcoes = {}) {
  const resolver = opcoes.resolver || ((nome) => require.resolve(nome));
  const comandoFfmpeg = opcoes.ffmpeg || 'ffmpeg';
  let temPlaywright = true;
  try {
    resolver('playwright');
  } catch (erro) {
    temPlaywright = false;
  }

  const pendentes = (itens || []).filter((item) => !fs.existsSync(item.destino));
  const resposta = { gerou: 0, falhas: [] };
  if (!temPlaywright) resposta.motivo = 'sem playwright';
  if (pendentes.length === 0) return resposta;

  const temFfmpeg = ffmpegDisponivel(comandoFfmpeg);
  let navegador = null;
  let navegadorTentado = false;
  let lancamentoFalhou = false;
  let pastaTemporaria = null;
  // Um unico navegador por chamada, aberto so quando algum item precisar dele.
  const obterNavegador = async () => {
    if (!temPlaywright) return null;
    if (!navegadorTentado) {
      navegadorTentado = true;
      try {
        // A pasta temporaria nasce ANTES do navegador: se ela falhar, nenhum processo fica solto.
        pastaTemporaria = fs.mkdtempSync(path.join(opcoes.pastaTemporariaBase || os.tmpdir(), 'miniaturas-quadro-'));
      } catch (erro) {
        pastaTemporaria = null; // sem pasta de trabalho: so o ffmpeg pode ajudar; nao e falha do navegador
        return null;
      }
      try {
        const lancar = opcoes.lancarNavegador || (() => require('playwright').chromium.launch());
        navegador = await lancar();
      } catch (erro) {
        navegador = null;
        lancamentoFalhou = true;
        apagarPastaSemErro(pastaTemporaria);
        pastaTemporaria = null;
      }
    }
    return navegador;
  };
  const tentarPlaywright = async (item, numero) => {
    const aberto = await obterNavegador();
    if (!aberto) return false;
    try {
      await gerarUma(aberto, item, pastaTemporaria, numero);
      return true;
    } catch (erro) {
      apagarSemErro(item.destino);
      return false;
    }
  };
  const tentarFfmpeg = (item) => temFfmpeg && gerarComFfmpeg(comandoFfmpeg, item);

  try {
    for (let numero = 0; numero < pendentes.length; numero++) {
      const item = pendentes[numero];
      const deuCerto = item.tipo === 'video'
        ? tentarFfmpeg(item) || await tentarPlaywright(item, numero)
        : await tentarPlaywright(item, numero) || tentarFfmpeg(item);
      if (deuCerto) resposta.gerou++; else resposta.falhas.push(item.origem);
    }
    if (resposta.falhas.length > 0 && lancamentoFalhou && !resposta.motivo) resposta.motivo = 'sem navegador';
    return resposta;
  } finally {
    if (navegador) await navegador.close().catch(() => {});
    if (pastaTemporaria) apagarPastaSemErro(pastaTemporaria);
  }
}

module.exports = { segundoDoQuadro, gerarMiniaturas };
