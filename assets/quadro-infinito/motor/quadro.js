/* =====================================================================
   QUADRO INFINITO — programa de montagem (so leitura)
   Le uma constante so, QUADRO_DO_CASO (a ficha do caso + medidas + textos, embutida pelo montador),
   e o adaptador (adaptador.js) a transforma nas constantes que este programa ja usava:
     DADOS            (etapas, ligacoes, caminhos do lead, faixas)
     ROTEIRO          (o que a IA decidiu: quais etapas formam cada funil, ordem das regioes, menu, rotulos)
     MATERIAL_EXTRA   (anuncios, VSLs, prints, portas, cadencia...)
     TEXTOS           (transcricoes e mapas embutidos: nada e buscado fora do arquivo)
   Nenhuma coordenada e digitada: funis = camadas da esquerda para a direita; regioes = prateleiras.
   ===================================================================== */
'use strict';
const { DADOS: D, ROTEIRO: R, MATERIAL_EXTRA: X, FICHAS_DE_PRODUTO, PONTAS_DO_CASO, TEXTOS, MIDIAS } = adaptarFicha(QUADRO_DO_CASO);
/* textos fixos que dependem do caso: vem de caso.json "rotulos"; sem eles, rotulos genericos */
const ROTULOS = R.rotulos || {};
const rotuloDoCaso = (grupo, chave, padrao) => { const g = ROTULOS[grupo]; return g && g[chave] != null && g[chave] !== '' ? g[chave] : padrao; };
/* trocas de nome (apelidos internos do concorrente -> nomes claros), aplicadas em todos os textos dos dados */
(function aplicarTrocasDeNome(trocas) {
  if (!trocas || !trocas.length) return;
  const trocar = t => trocas.reduce((acc, [de, para, modo]) => modo === 'texto inteiro' ? (acc === de ? para : acc) : acc.split(de).join(para), t);
  const andar = o => { if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string') o[k] = trocar(v); else andar(v); } };
  andar(D); andar(X); andar(R.funis); andar(R.escadaDeValor);
})(R.trocasDeNome);
const BASE = R.pastaDoCaso;
const ETAPA = {}; D.etapas.forEach(e => { ETAPA[e.id] = e; });
/* ANEXOS DE UMA ETAPA: o que aparece DENTRO de uma pagina e nao e um passo seguinte. Ficam pendurados embaixo do
   cartao da etapa onde a pesquisa os viu, na mesma coluna e na mesma fase. etapas[].dentroDe = "<id dessa etapa>".
   - ORDER BUMP (forma "bump"): a caixa "adicionar ao pedido". Mora onde apareceu: checkout de qualquer nivel
     (frontend, backend, highend) ou a pagina de um upsell. Sem seta.
   - POP-UP (forma "popup"): janela que abre por cima da pagina. tipo "saida" (intencao de saida: texto e botao),
     "captura" (pede nome, e-mail...) ou "outro". O de saida fica ACIMA da pagina; os outros, abaixo. A seta de SAIDA
     dele (para onde o botao leva) parte do proprio pop-up. */
const ehBump = e => !!(e && e.forma === 'bump');
const ehPopup = e => !!(e && e.forma === 'popup');
const ehAnexo = e => ehBump(e) || ehPopup(e);
const ANEXOS_DA_ETAPA = {};   // id da etapa -> { bumps: [], popups: [] }
D.etapas.forEach(e => {
  if (!ehAnexo(e) || !ETAPA[e.dentroDe] || ehAnexo(ETAPA[e.dentroDe])) return;
  const anexos = ANEXOS_DA_ETAPA[e.dentroDe] = ANEXOS_DA_ETAPA[e.dentroDe] || { bumps: [], popups: [] };
  (ehBump(e) ? anexos.bumps : anexos.popups).push(e);
});
const bumpsDa = id => (ANEXOS_DA_ETAPA[id] || {}).bumps || [];
const popupsDa = id => (ANEXOS_DA_ETAPA[id] || {}).popups || [];
/* na arrumacao das colunas, a seta que sai de um anexo conta como saindo da etapa onde ele aparece */
const etapaDona = id => ehAnexo(ETAPA[id]) && ETAPA[ETAPA[id].dentroDe] ? ETAPA[id].dentroDe : id;
const LARGURA_CARTAO = 360, ESPACO_COLUNA = 170, ESPACO_VERTICAL = 56;
/* NIVEIS DE ZOOM (dois relogios separados: os blocos do mosaico e os funis trocam de camada em pontos diferentes)
   - blocos (todas as regioes menos os funis): abaixo de 15% so o titulo GRANDE + numero-chave (placa de longe);
     de 15% a 18% a placa some e o conteudo do bloco aparece; de 18% em diante o conteudo fica inteiro.
   - funis: abaixo de 30% os cartoes "de longe" (nome e preco grandes); de 30% a 34% troca; de 34% em diante
     a camada do meio (miniatura, nome, preco, pilulas) fica inteira.
   - de perto (promessas): 85%. */
const ZOOM_BLOCOS_LONGE = 0.165, ZOOM_LONGE = 0.2, ZOOM_PERTO = 0.85;   /* a 24% os elementos ja aparecem */

/* ---------- icones: <wa-icon> com a biblioteca "default" trocada por uma que le os desenhos embutidos ----------
   A Web Awesome buscaria cada icone na internet; aqui ela le o Font Awesome Free que ja vem dentro do arquivo. */
const CACHE_DE_ICONES = {};
function enderecoDoIcone(nome) {
  if (CACHE_DE_ICONES[nome]) return CACHE_DE_ICONES[nome];
  let i = ICONES[nome];
  if (!i) { console.warn('Icone nao embutido, usando o de reserva:', nome); i = ICONES['circle-question']; }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${i[0]} ${i[1]}" fill="currentColor"><path d="${i[2]}"/></svg>`;
  return (CACHE_DE_ICONES[nome] = 'data:image/svg+xml,' + encodeURIComponent(svg));
}
window.registerIconLibrary('default', { resolver: nome => enderecoDoIcone(nome) });
/* os icones fixos da pagina so ganham nome AGORA (com a biblioteca embutida ja registrada): nenhum icone e buscado na internet */
document.querySelectorAll('wa-icon[data-icone]').forEach(i => { i.name = i.dataset.icone; });
/* icone decorativo (sem label, a biblioteca ja o esconde do leitor de tela); com "nomeParaLeitor" vira icone com nome */
function icone(nome, classe, slot, nomeParaLeitor) {
  return `<wa-icon name="${nome}" class="icone ${classe || ''}"${slot ? ` slot="${slot}"` : ''}${nomeParaLeitor ? ` label="${esc(nomeParaLeitor)}"` : ''}></wa-icon>`;
}
let contadorDeIds = 0;
const novoId = prefixo => prefixo + '-' + (++contadorDeIds);
/* PROIBIDO mostrar o NUMERO do pixel da Meta e do GTM (regra 16a da skill).
   semIdsDeRastreio vem do adaptador.js (a MESMA regra que o montador usa antes de embutir os textos);
   aqui ela continua valendo na hora de mostrar, como segunda barreira. */
function esc(t) { return semIdsDeRastreio(String(t == null ? '' : t)).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
/* atributo que guarda um caminho ou uma chave de busca (data-transcricao, data-vsl, href...): so escapa o HTML.
   Sem semIdsDeRastreio: esconder numeros mudaria a chave e o texto embutido nao seria achado (o que aparece na tela continua com esc). */
function attr(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function endereco(caminho) { return encodeURI(caminho).replace(/#/g, '%23'); }
function data(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : ''; }
function duracao(seg) { seg = Math.round(seg || 0); return Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0'); }
function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
function valorDoPreco(p) { return p ? parseFloat(p.replace(/[^\d,]/g, '').replace(',', '.')) || 0 : 0; }

const TIPOS = {
  anuncio: { rotulo: 'Anúncios', icone: 'bullhorn', desenho: 'anuncios' },
  link: { rotulo: 'Link direto', icone: 'link', desenho: 'inscricao' },
  rotador: { rotulo: 'Sorteio de página', icone: 'code-branch' },
  quiz: { rotulo: 'Quiz', icone: 'clipboard-list', desenho: 'formulario' },
  pagina: { rotulo: 'Página', icone: 'file-lines', desenho: 'video' },
  video: { rotulo: 'VSL', icone: 'circle-play', desenho: 'video' },
  checkout: { rotulo: 'Checkout', icone: 'cart-shopping', desenho: 'checkout' },
  bump: { rotulo: 'Order bump', icone: 'cart-shopping', desenho: 'checkout' },
  popup: { rotulo: 'Pop-up', icone: 'expand', desenho: 'inscricao' },
  whatsapp: { rotulo: 'WhatsApp', icone: 'whatsapp', desenho: 'conversa' },
  aula: { rotulo: 'Aula ao vivo', icone: 'chalkboard-user', desenho: 'webinar' },
  formulario: { rotulo: 'Formulário', icone: 'clipboard-list', desenho: 'formulario' },
  consultor: { rotulo: 'Reunião com consultor', icone: 'user-tie', desenho: 'ligacao' },
  cota: { rotulo: 'Produto final', icone: 'crown', desenho: 'oferta' },
  perfil: { rotulo: 'Perfil no Instagram', icone: 'users', desenho: 'perfil' },
  instagram: { rotulo: 'Instagram orgânico', icone: 'users', desenho: 'perfil' },
  obrigado: { rotulo: 'Página de obrigado', icone: 'circle-check', desenho: 'obrigado' },
  zoom: { rotulo: 'Evento ao vivo', icone: 'video', desenho: 'webinar' },
};
const tipoDa = e => TIPOS[e.forma] || { rotulo: e.forma, icone: 'file-lines', desenho: 'video' };

/* preco: o do checkout; se a etapa nao tem, o que aparece no proprio nome (ex.: "Quiz ... (oferta R$ 27)") */
function precoDa(e) {
  if (e.preco) return { valor: e.preco, origem: 'preço da etapa' };
  const m = (e.nome || '').match(/R\$\s?[\d.,]+/);
  return m ? { valor: m[0].replace(/R\$\s?/, 'R$ '), origem: 'preço citado no nome da etapa' } : null;
}
function confiancaDa(e) {
  if (e.status === 'inferido') return { texto: 'Inferido', classe: 'inferido' };
  if (e.status === 'quebrado') return { texto: 'Quebrado', classe: 'alerta' };
  if (e.status === 'parado') return { texto: 'Parado', classe: 'apagado' };
  return { texto: 'Confirmado', classe: 'confirmado' };
}
/* QUEBRA = so o que esta TECNICAMENTE quebrado (checkout morto, pagina fora do ar ou desatualizada, video removido).
   A Funnel Hacking e para benchmarking, nao para analise de copy: o painel nao julga promessa.
   O roteiro lista as etapas com quebra tecnica (R.quebrasTecnicas); o texto vem dos dados do caso. */
const quebraDa = e => (e && (R.quebrasTecnicas || {})[e.id] && e.promessa && e.promessa.quebra) || '';
const textoFicha = f => Array.isArray(f) ? f[0] : f;

/* ---------- midia de cada etapa (tela cheia: wa-lightbox) ---------- */
const criativoPorNumero = {}; X.criativos.forEach(c => { criativoPorNumero[c.numero] = c; });
const vslPorArquivo = {}; X.vsls.forEach(v => { vslPorArquivo[v.arquivo] = v; });
const tamanhoDoPrint = {}; Object.values(X.prints).flat().forEach(p => { if (p.tamanho) tamanhoDoPrint[p.arquivo] = p.tamanho; });

/* caminhos das midias: o adaptador ja resolveu (pasta do caso + miniatura gerada pelo montador) */
function itemCriativo(c) {
  if (!c.midia) return null;   /* criativo so com texto (sem video nem imagem na ficha) */
  return { tipo: c.midia.tipo, src: BASE + c.midia.src, mini: BASE + c.midia.mini,
    legenda: `Criativo ${c.numero}${c.midia.tipo === 'video' ? ' · ' + duracao(c.video.segundos) : ''} · “${c.gancho}”`, w: c.video.largura, h: c.video.altura };
}
function itemVsl(v) {
  return { tipo: 'video', src: BASE + v.midia.src, mini: BASE + v.midia.mini,
    legenda: [`VSL ${v.rotulo}`, v.duracao, v.origem].filter(Boolean).join(' · '), w: v.video && v.video.largura, h: v.video && v.video.altura };
}
function itemPrint(arquivo, legenda) {
  const m = MIDIAS.print(arquivo), t = tamanhoDoPrint[arquivo] || m.tamanho;
  return { tipo: 'imagem', src: BASE + m.src, mini: BASE + m.mini, legenda: legenda || arquivo, w: t && t[0], h: t && t[1] };
}
function midiasDa(e) {
  const itens = [];
  if (e.anuncio && criativoPorNumero[e.anuncio.criativo] && criativoPorNumero[e.anuncio.criativo].midia) itens.push(itemCriativo(criativoPorNumero[e.anuncio.criativo]));
  if (R.videoDaEtapa[e.id] && vslPorArquivo[R.videoDaEtapa[e.id]]) itens.push(itemVsl(vslPorArquivo[R.videoDaEtapa[e.id]]));
  (e.imagens || []).forEach(f => itens.push(itemPrint(f, `${e.nome} · print ${nomeDoPrint(f)}${/desktop/.test(f) ? ' (computador)' : /celular/.test(f) ? ' (celular)' : ''}`)));
  return itens;
}
/* um item de tela cheia; "visivel" = com miniatura na pagina; os outros so aparecem dentro da tela cheia */
function htmlItem(it, visivel) {
  const tamanho = it.w && it.h ? ` width="${it.w}" height="${it.h}"` : '';
  return `<wa-lightbox-item${it.tipo === 'video' ? ' type="video"' : ''} src="${endereco(it.src)}" caption="${esc(it.legenda)}"${tamanho}${visivel ? '' : ` thumbnail="${endereco(it.mini)}"`}>${
    visivel ? `<img src="${endereco(it.mini)}" alt="${esc(it.legenda)}" draggable="false" decoding="async">` : ''}</wa-lightbox-item>`;
}

/* miniatura desenhada para etapas sem print (Versao A) */
function desenharMiniatura(desenho, rotulo) {
  /* so a largura de cada risco vai no HTML (valor de variavel, uma vez); o resto do desenho esta no quadro.css */
  const b = (w, c) => `<div class="mb ${c || ''}" style="--w:${w}%"></div>`;
  const caixas = (n, w) => `<div class="mcol mcaixa">${Array.from({ length: n }, () => b(w || 100, 'claro')).join('')}</div>`;
  let miolo = '';
  switch (desenho) {
    case 'anuncios': miolo = `<div class="mgrade">${Array.from({ length: 8 }, () => `<div class="mcaixa">${b(100, 'forte')}${b(80)}</div>`).join('')}</div>`; break;
    case 'perfil': miolo = `<div class="m-perfil"><div class="bola"></div><div class="col">${b(70, 'titulo')}${b(50)}</div></div><div class="mgrade" style="--colunas:3;--w:80%">${Array.from({ length: 6 }, () => `<div class="mcaixa">${b(100, 'claro')}${b(100, 'claro')}</div>`).join('')}</div>`; break;
    case 'video': miolo = b(70, 'titulo') + b(48) + `<div class="mvideo">${icone('circle-play')}</div>` + b(36, 'forte'); break;
    case 'checkout': miolo = `<div class="mlinha"><div class="mcol mcaixa">${b(60, 'titulo')}${b(100, 'claro')}${b(100, 'claro')}${b(100, 'forte')}</div><div class="mcol mcaixa">${b(70)}${b(50)}${b(80)}</div></div>`; break;
    case 'oferta': miolo = b(30, 'forte') + b(76, 'titulo') + b(58) + `<div class="mlinha">${caixas(2)}${caixas(2)}</div>`; break;
    case 'obrigado': miolo = `<div class="m-icone-grande">${icone('circle-check')}</div>` + b(56, 'titulo') + b(40); break;
    case 'conversa': miolo = `<div class="mbolha" style="--w:60%"></div><div class="mbolha direita" style="--w:50%"></div><div class="mbolha" style="--w:70%"></div><div class="mbolha direita" style="--w:40%"></div><div class="mbolha" style="--w:45%"></div>`; break;
    case 'inscricao': miolo = b(64, 'titulo') + b(44) + `<div class="mlinha">${caixas(3)}</div>`; break;
    case 'webinar': miolo = `<div class="mlinha"><div class="mvideo">${icone('chalkboard-user')}</div>${caixas(5)}</div>`; break;
    case 'formulario': miolo = b(56, 'titulo') + Array.from({ length: 4 }, () => `<div class="mlinha">${b(30)}${b(70, 'claro')}</div>`).join(''); break;
    case 'ligacao': miolo = `<div class="m-icone-grande">${icone('user-tie')}${icone('phone')}</div>`; break;
  }
  return `<div class="miniatura desenhada">${miolo}<span class="legenda-captura">${esc(rotulo)}</span></div>`;
}

/* ---------- ANOTACOES: o que a IA escreve, sempre tirado dos dados ---------- */
const TIPOS_DE_NOTA = {
  alerta: { rotulo: 'Quebrado', icone: 'triangle-exclamation' },
  fraco: { rotulo: 'Ponto fraco', icone: 'triangle-exclamation' },
  insight: { rotulo: 'Insight', icone: 'bolt' },
  forte: { rotulo: 'Ponto forte', icone: 'circle-check' },
  lacuna: { rotulo: 'Lacuna', icone: 'circle-question' },
};
function htmlNota(tipo, texto, fonte, titulo) {
  const t = TIPOS_DE_NOTA[tipo];
  const vermelha = tipo === 'alerta' || tipo === 'fraco';
  /* post-it = wa-callout nativo: neutro; "danger" para promessa quebrada e ponto fraco */
  return `<wa-callout class="anotacao${vermelha ? ' alerta' : ''}" variant="${vermelha ? 'danger' : 'neutral'}">${icone(t.icone, '', 'icon')}<div class="tipo-anotacao"><span class="texto-tipo">${esc(titulo || t.rotulo)}</span></div><p>${texto}</p>${fonte ? `<div class="fonte">Fonte: ${esc(fonte)}</div>` : ''}</wa-callout>`;
}
/* ---------- CARTAO de etapa (3 camadas: de longe, no meio, de perto) ---------- */
function htmlCartao(e) {
  const t = tipoDa(e), preco = precoDa(e), quebra = quebraDa(e), p = e.promessa || {};
  const midias = midiasDa(e);
  /* selo so na EXCECAO (regra 4): quebra (vermelho), parado, deduzida. "Confirmado" e o normal e nao ganha selo. */
  const estado = (camada) => {
    if (quebra) { const id = novoId('quebra-' + camada); return `<wa-badge class="selo selo-quebra" id="${id}" variant="danger" appearance="accent" pill>${icone('triangle-exclamation', '', 'start')}Quebra</wa-badge><wa-tooltip for="${id}">Quebrado: ${esc(quebra.replace(/^\[INFERIDO\]\s*/, ''))}</wa-tooltip>`; }
    if (e.status === 'parado') return '<wa-badge class="selo" variant="neutral" appearance="outlined" pill>Parado</wa-badge>';
    if (e.status === 'quebrado') return '<wa-badge class="selo" variant="danger" appearance="accent" pill>Quebrado</wa-badge>';
    if (e.status === 'inferido') return '<wa-badge class="selo" variant="neutral" appearance="outlined" pill>Deduzida</wa-badge>';
    return '';
  };
  const seloCloaker = paginaFalsa(e) ? `<wa-badge class="selo selo-falsa" variant="danger" appearance="accent" pill>${icone('triangle-exclamation', '', 'start')}PÁGINA FALSA · cloaker</wa-badge>`
    : paginaReal(e) ? '<wa-badge class="selo selo-real" variant="success" appearance="outlined" pill>Página real · cloaker</wa-badge>' : '';
  const quemVe = (paginaFalsa(e) || paginaReal(e)) && e.cloaker.quemVe ? `<div class="aviso-cloaker${paginaFalsa(e) ? ' falsa' : ''}">${icone(paginaFalsa(e) ? 'user-secret' : 'users')}<span>${esc(e.cloaker.quemVe)}</span></div>` : '';
  const blocoCloaker = seloCloaker ? `<div class="linha-cloaker">${seloCloaker}</div>${quemVe}` : '';
  const contagem = midias.length > 1 ? `${midias.length} mídias` : midias.length && midias[0].tipo === 'video' ? 'vídeo' : '';
  const miniatura = midias.length
    ? `<div class="miniatura"><wa-lightbox label="${esc('Mídia da etapa: ' + e.nome)}">${midias.map((it, i) => htmlItem(it, i === 0)).join('')}</wa-lightbox>${
        contagem ? `<wa-badge class="contagem-midia" variant="neutral" appearance="filled-outlined">${icone(midias.some(m => m.tipo === 'video') ? 'film' : 'image', '', 'start')}${contagem}</wa-badge>` : ''}</div>`
    : desenharMiniatura(t.desenho, e.status === 'inferido' ? 'etapa deduzida' : 'sem print');
  /* rodape: so o numero que importa (preco, ou anuncios do anuncio). Cota sem preco visto = "Preço não visto" (dado honesto). */
  const numeros = [];
  if (e.forma === 'anuncio') numeros.push(`<div class="numero"><div class="valor">${esc(e.selo || '—')}</div><div class="nome-numero">Anúncios</div></div>`);
  else if (preco) numeros.push(`<div class="numero preco"><div class="valor">${esc(preco.valor)}</div><div class="nome-numero">Preço</div></div>`);
  else if (e.forma === 'cota' || e.forma === 'checkout') numeros.push(`<div class="numero apagado"><div class="valor quieto">Preço não visto</div><div class="nome-numero">Preço</div></div>`);
  const fichas = (e.fichas || []).length ? `<div class="fichas">${e.fichas.map(f => `<wa-tag class="ficha" size="s">${esc(textoFicha(f))}</wa-tag>`).join('')}</div>` : '';
  const barra = e.player ? `<div class="barra-video">${e.player.pontoDoBotaoEmPorcento ? `<i style="--ponto:${e.player.pontoDoBotaoEmPorcento}%"></i>` : ''}</div><div class="legenda-video"><span>${e.player.rotuloDoBotao ? esc(e.player.rotuloDoBotao) : 'duração'}</span><b>${esc(e.player.duracao)}</b></div>` : '';
  /* o aviso de promessa quebrada tem nome para o leitor de tela; a dica (wa-tooltip) explica a quem passa o mouse */
  const cabecalho = (camada) => `<div class="cabecalho-cartao"><span class="rotulo">${icone(t.icone)}${esc(t.rotulo)}</span><span class="espaco"></span>${estado(camada)}</div>`;
  /* no meio: miniatura, tipo, nome, endereco, barra do video e a grade de numeros (texto grande o bastante para ler a 50%) */
  /* cada camada e um wa-card nativo: miniatura no slot "media", tipo no "header", numeros no "footer" */
  const meio = `<div class="camada camada-meio"><wa-card appearance="outlined">${miniatura.replace(/^<div class="miniatura/, '<div slot="media" class="miniatura')}
      <div slot="header">${cabecalho('meio')}</div>
      ${blocoCloaker}<h3 class="nome-cartao">${esc(e.nome)}</h3>${fichaDoProduto(e.id) && ['checkout','bump','cota','consultor','aula','zoom'].includes(e.forma) ? `<div class="linha-selo-ficha">${seloFichaHackeada(fichaDoProduto(e.id))}</div>` : ''}
      ${e.endereco || e.dominio ? `<div class="endereco-cartao">${icone('link')}<span>${esc(e.dominio || e.endereco)}</span></div>` : ''}
      ${barra}
      ${numeros.length ? `<div slot="footer" class="grade-numeros um">${numeros.join('')}</div>` : ''}</wa-card></div>`;
  /* de perto: o resumo, as fichas e a promessa em 3 linhas (texto menor so aparece quando da para ler) */
  const perto = `<div class="camada camada-perto"><wa-card appearance="outlined"><div slot="header">${cabecalho('perto')}</div>
      ${blocoCloaker}<div class="perto-titulo">${esc(e.nome)}</div>
      ${e.resumo ? `<div class="resumo-cartao">${esc(e.resumo)}</div>` : ''}${fichas}
      <div class="tabela-promessa"><div class="chave">Promete</div><div>${esc(p.promete || '—')}</div><div class="chave">Pede em troca</div><div>${esc(p.emTroca || '—')}</div><div class="chave">Entrega</div><div>${esc(p.entrega || '—')}</div></div>
      ${p.fraseLiteral ? `<blockquote class="frase-literal"><p>“${esc(p.fraseLiteral)}”</p>${p.fonte ? `<cite>Fonte: ${esc(p.fonte)}</cite>` : ''}</blockquote>` : ''}</wa-card></div>`;
  let nomeLonge = (e.nomeCurto || e.nome).replace(/\n/g, ' ');
  if (preco) nomeLonge = nomeLonge.replace(preco.valor, '').replace(/\s{2,}/g, ' ').trim() || nomeLonge;
  const longe = `<div class="camada camada-longe" aria-hidden="true"><wa-card appearance="outlined"><div class="nome-distante">${esc(nomeLonge)}</div>${preco ? `<div class="preco-distante">${esc(preco.valor)}</div>` : ''}</wa-card></div>`;
  return meio + perto + longe;
}

/* ---------- SORTEIO DE PAGINA = PILHA DE CARTOES ----------
   Cada variante e um cartao; a da frente e a de maior porcentagem (numero grande + barra wa-progress-bar);
   as de tras aparecem como abas empilhadas com nome e porcentagem. Nenhum numero escondido (70 / 16 / 8 / 6). */
function htmlPilhaSorteio(e) {
  const variantes = (e.rotador || []).slice().sort((a, b) => b[1] - a[1]);
  const parado = e.status === 'parado';
  const [frente, ...atras] = variantes.length ? variantes : [['—', 0]];
  const selo = parado ? '<wa-badge class="selo" variant="neutral" appearance="outlined" pill>Parado</wa-badge>' : '';
  const meio = `<div class="camada camada-meio"><wa-card class="pilha-sorteio${parado ? ' parada' : ''}" appearance="outlined">
      <div slot="header" class="cabecalho-cartao"><span class="rotulo">${icone('code-branch')}Sorteio · ${variantes.length} ${variantes.length === 1 ? 'variante' : 'variantes'}</span><span class="espaco"></span>${selo}</div>
      <h3 class="nome-cartao">${esc(e.nome)}</h3>
      <div class="pilha">
        <wa-card class="variante-frente" appearance="filled-outlined"><div class="linha-variante"><span class="nome-variante">${esc(frente[0])}</span><span class="pct">${frente[1]}%</span></div>
          <wa-progress-bar value="${frente[1]}" label="${esc(frente[0] + ': ' + frente[1] + '% do tráfego')}"></wa-progress-bar></wa-card>
        ${atras.map((v, i) => `<div class="variante-atras" style="--atras:${i + 1}"><span class="nome-variante">${esc(v[0])}</span><span class="pct">${v[1]}%</span></div>`).join('')}
      </div></wa-card></div>`;
  const longe = `<div class="camada camada-longe" aria-hidden="true"><wa-card appearance="outlined"><div class="nome-distante">Sorteio</div><div class="preco-distante neutro">${variantes.map(v => v[1]).join(' · ')}${variantes.length ? '%' : ''}</div></wa-card></div>`;
  return meio + longe;
}

/* ---------- ANEXOS DE UMA ETAPA: um bloco so, pendurado embaixo do cartao dela ----------
   Pop-up: mini janela (barra com o tipo e o "x", quando aparece, o texto, os campos se for de captura, o botao).
   Order bump: imita a caixa real (quadradinho de marcar, "Adicionar", print da caixa, nome e preco, borda tracejada);
   clicar em qualquer bump abre a gaveta com TODOS os bumps daquela etapa.
   De longe o bloco vira linhas curtas: "+ pop-up de saida", "+ N order bumps" e os precos. */
const VAO_DO_BLOCO_DE_ANEXOS = 30;
const ROTULO_DO_POPUP = { saida: 'Pop-up de intenção de saída', captura: 'Pop-up de captura', outro: 'Pop-up' };
const ROTULO_CURTO_DO_POPUP = { saida: 'pop-up de saída', captura: 'pop-up de captura', outro: 'pop-up' };
const tipoDoPopup = e => ROTULO_DO_POPUP[e.tipo] ? e.tipo : 'outro';
const ondeOsBumpsAparecem = id => ETAPA[id].forma === 'checkout' ? 'no mesmo checkout' : 'na mesma página';
const nomeDoBump = e => { const p = precoDa(e); return (p ? e.nome.replace(p.valor, '') : e.nome).replace(/\(\s*adicional\s*\)/i, '').replace(/^\s*(order bump|adicional no checkout)\s*[:—-]\s*/i, '').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').replace(/[\s—-]+$/, '').trim(); };
/* pop-up de intencao de saida fica ACIMA da pagina (ele abre quando o mouse sobe para sair); o resto fica abaixo */
const popupDeSaida = e => tipoDoPopup(e) === 'saida';
const temAnexosEm = (id, lugar) => lugar === 'acima' ? popupsDa(id).some(popupDeSaida) : popupsDa(id).some(e => !popupDeSaida(e)) || bumpsDa(id).length > 0;
function htmlBlocoDeAnexos(idDaEtapa, fase, lugar) {
  const etapa = ETAPA[idDaEtapa], bumps = lugar === 'acima' ? [] : bumpsDa(idDaEtapa);
  const popups = popupsDa(idDaEtapa).filter(e => (lugar === 'acima') === popupDeSaida(e));
  /* sem print guardado, o bump nao reserva lugar para miniatura (o nome ganha a largura toda) */
  const miniatura = e => {
    const midias = midiasDa(e);
    return midias.length ? `<div class="miniatura miniatura-bump"><wa-lightbox label="${esc('Order bump: ' + e.nome)}">${midias.map((it, i) => htmlItem(it, i === 0)).join('')}</wa-lightbox></div>` : '';
  };
  const selo = e => e.status === 'inferido' ? '<wa-badge class="selo" variant="neutral" appearance="outlined" pill>Deduzido</wa-badge>'
    : quebraDa(e) || e.status === 'quebrado' ? '<wa-badge class="selo" variant="danger" appearance="accent" pill>Quebrado</wa-badge>' : '';
  const preco = e => { const p = precoDa(e); return p ? `<span class="preco-bump">${esc(p.valor)}</span>` : '<span class="preco-bump quieto">Preço não visto</span>'; };
  const contaBumps = `${bumps.length} order ${bumps.length === 1 ? 'bump' : 'bumps'}`;
  const itemPopup = e => { const tipo = tipoDoPopup(e);
    return `<div class="item-popup tipo-${tipo}${quebraDa(e) ? ' quebrada' : ''}" data-etapa="${esc(e.id)}" data-fase="${esc(fase)}" tabindex="0" role="button" aria-label="${esc(`${ROTULO_DO_POPUP[tipo]}: ${e.titulo || e.nome}. Aparece em ${etapa.nome}. Enter ou espaço abre a ficha.`)}">
      <div class="barra-popup"><span>${esc(ROTULO_DO_POPUP[tipo])}</span><span class="fechar-popup" aria-hidden="true">×</span></div>
      <div class="corpo-popup">${e.gatilho ? `<div class="gatilho-popup">${icone('clock')}<span>${esc(e.gatilho)}</span></div>` : ''}
        <div class="titulo-popup">${esc(e.titulo || e.nome)}</div>
        ${(e.campos || []).map(c => `<div class="campo-popup">${esc(c)}</div>`).join('')}
        <div class="botao-popup">${esc(e.botao || 'Botão')}</div>${selo(e)}</div></div>`; };
  const itemBump = e => `<div class="item-bump${quebraDa(e) ? ' quebrada' : ''}${midiasDa(e).length ? '' : ' sem-print'}" data-etapa="${esc(e.id)}" data-fase="${esc(fase)}" tabindex="0" role="button" aria-label="${esc(`Order bump: ${e.nome}${precoDa(e) ? ', ' + precoDa(e).valor : ''}. Aparece em ${etapa.nome}. Enter ou espaço abre os order bumps desta etapa.`)}"><div class="caixa-de-marcar" aria-hidden="true"></div>${miniatura(e)}<div class="texto-bump"><small>Adicionar</small><h4 class="nome-bump">${esc(nomeDoBump(e))}</h4><div class="linha-preco-bump">${preco(e)}${selo(e)}</div></div></div>`;
  const partes = [];
  const nomeDosPopups = lugar === 'acima' ? (popups.length === 1 ? 'Pop-up ao tentar sair' : popups.length + ' pop-ups ao tentar sair') : (popups.length === 1 ? 'Pop-up nesta página' : popups.length + ' pop-ups nesta página');
  if (popups.length) partes.push(`<div class="cabeca-bumps cabeca-popups">${nomeDosPopups}</div><div class="lista-bumps lista-popups">${popups.map(itemPopup).join('')}</div>`);
  if (bumps.length) partes.push(`<div class="cabeca-bumps">${contaBumps} ${ondeOsBumpsAparecem(idDaEtapa)}</div><div class="lista-bumps">${bumps.map(itemBump).join('')}</div>`);
  const meio = `<div class="camada camada-meio">${partes.join('<div class="entre-anexos"></div>')}</div>`;
  const linhasDeLonge = [...popups.map(e => `<span>+ ${esc(ROTULO_CURTO_DO_POPUP[tipoDoPopup(e)])}</span>`),
    ...(bumps.length ? [`<span>+ ${esc(contaBumps)}</span><b>${bumps.map(e => precoDa(e) ? precoDa(e).valor : '?').join(' · ')}</b>`] : [])];
  const longe = `<div class="camada camada-longe" aria-hidden="true"><div class="bumps-de-longe">${linhasDeLonge.join('')}</div></div>`;
  return `<div class="bloco-bumps ${lugar}" data-etapa-dona="${esc(idDaEtapa)}" data-lugar="${lugar}" style="--vao:${VAO_DO_BLOCO_DE_ANEXOS}px">${meio}${longe}</div>`;
}

/* =====================================================================
   1. FUNIS: camadas da esquerda para a direita (rank = coluna)
   ===================================================================== */
const mundo = document.getElementById('mundo');
const vista = document.getElementById('vista');
const nosDoQuadro = {};      // id -> { el, regiao, x, y, w, h } em coordenadas do mundo (preenchido depois)
const ligacoesDesenhadas = []; // para "Leva para"
const nivelDaPilula = {};      // funil de chegada -> 'backend' | 'highend' (ascensao) ou null (pilula neutra "Segue no Funil N")
const quadros = [];          // enquadramentos: { nome, caixa:{x,y,w,h} } (preenchido depois)

/* ---------- FASES: cada etapa cai numa faixa vertical, calculada pela classificacao da etapa ----------
   Regra (le so os dados: a forma da etapa e as ligacoes dentro do proprio funil):
     AQUISICAO          anuncio, link direto, perfil, Instagram organico, sorteio de pagina (distribui o trafego)
     CAPTURA            quiz, formulario, e pagina ou VSL que NAO leva direto a um checkout e nao tem preco (pede o contato)
     NUTRICAO           conversa, obrigado, aula ou evento que vem ANTES de qualquer checkout do funil
     OFERTA PRINCIPAL   primeiro checkout do caminho, pagina ou VSL que leva direto a um checkout ou tem preco proprio,
                        consultor e conversa que leva direto a um checkout ou a cota (venda conversada)
     AUMENTO DE TICKET  checkout que vem DEPOIS de outro checkout no mesmo caminho (upsell, downsell), e a pagina
                        ou VSL depois de um checkout que leva a outra oferta, que tem preco proprio ou a que se chega
                        por uma ligacao "1 clique" / upsell / downsell / recusa (pagina do upsell/downsell)
     ASCENSAO           produto final de alto valor (cota)
     ENTREGA            conversa, obrigado, aula ou evento que vem DEPOIS de um checkout (o que o comprador recebe)
   So aparecem as faixas que tem etapa naquele funil. */
const FASES = [
  { chave: 'aquisicao', nome: 'Aquisição' }, { chave: 'captura', nome: 'Captura' }, { chave: 'nutricao', nome: 'Nutrição' },
  { chave: 'oferta', nome: 'Oferta principal' }, { chave: 'aumento', nome: 'Aumento de ticket' }, { chave: 'ascensao', nome: 'Ascensão' },
  { chave: 'entrega', nome: 'Entrega' },
];
const ORDEM_DA_FASE = {}; FASES.forEach((f, i) => { ORDEM_DA_FASE[f.chave] = i; });
function classificarFases(idsDoFunil) {
  const dentro = new Set(idsDoFunil);
  const succs = {}, preds = {};
  idsDoFunil.forEach(id => { succs[id] = []; preds[id] = []; });
  /* a seta que sai de um pop-up conta como saindo da pagina onde ele aparece */
  const dona = id => (ETAPA[id] && (ETAPA[id].forma === 'bump' || ETAPA[id].forma === 'popup') && ETAPA[ETAPA[id].dentroDe]) ? ETAPA[id].dentroDe : id;
  D.ligacoes.forEach(l => { const de = dona(l.de); if (dentro.has(de) && dentro.has(l.para)) { succs[de].push(l.para); preds[l.para].push(de); } });
  const temCheckoutAntes = id => { const vistos = new Set(); const fila = [...preds[id]];
    while (fila.length) { const p = fila.shift(); if (vistos.has(p)) continue; vistos.add(p); if (ETAPA[p].forma === 'checkout') return true; fila.push(...preds[p]); } return false; };
  const levaA = (id, formas) => succs[id].some(s => formas.includes(ETAPA[s].forma));
  /* oferta depois do pagamento: a seta que chega diz "1 clique", upsell, downsell ou recusa */
  const chegaComoOferta = id => D.ligacoes.some(l => l.para === id && dentro.has(dona(l.de)) && /clique|upsell|downsell|recusa/i.test(l.rotulo || ''));
  const fase = {};
  idsDoFunil.forEach(id => {
    const f = ETAPA[id].forma;
    if (['anuncio', 'link', 'perfil', 'instagram', 'rotador'].includes(f)) fase[id] = 'aquisicao';
    else if (['quiz', 'formulario'].includes(f)) fase[id] = 'captura';
    else if (f === 'checkout') fase[id] = temCheckoutAntes(id) ? 'aumento' : 'oferta';
    /* pagina ou VSL DEPOIS de um checkout: oferta seguinte (upsell/downsell) se leva a outra oferta; senao, entrega */
    else if ((f === 'pagina' || f === 'video') && temCheckoutAntes(id)) fase[id] = levaA(id, ['checkout', 'pagina', 'video']) || ETAPA[id].preco || chegaComoOferta(id) ? 'aumento' : 'entrega';
    else if (f === 'pagina' || f === 'video') fase[id] = levaA(id, ['checkout']) || ETAPA[id].preco ? 'oferta' : 'captura';   /* com preco proprio = pagina de oferta */
    else if (f === 'consultor') fase[id] = 'oferta';
    else if (f === 'cota') fase[id] = 'ascensao';
    else if (f === 'whatsapp' && levaA(id, ['checkout', 'cota'])) fase[id] = 'oferta';
    else fase[id] = temCheckoutAntes(id) ? 'entrega' : 'nutricao';
  });
  /* CLOAKER: a pagina falsa fica na MESMA fase (coluna) da pagina real, ao lado dela, como ramo lateral */
  idsDoFunil.forEach(id => { const cloaker = ETAPA[id].cloaker; if (paginaFalsa(ETAPA[id]) && dentro.has(cloaker.real) && fase[cloaker.real]) fase[id] = fase[cloaker.real]; });
  /* ORDER BUMP e POP-UP: fazem parte da etapa onde aparecem, entao ficam na fase dela */
  idsDoFunil.forEach(id => { if (dona(id) !== id && fase[dona(id)]) fase[id] = fase[dona(id)]; });
  return fase;
}
/* CLOAKER: etapas[].cloaker = { papel: 'falsa' | 'real', real: '<id da real>' (so na falsa),
   quemVe: 'quem recebe esta pagina', fonte }. A falsa ganha alerta vermelho; a ligacao ate ela e tracejada e sem leads ao vivo. */
const paginaFalsa = e => !!(e && e.cloaker && e.cloaker.papel === 'falsa');
const paginaReal = e => !!(e && e.cloaker && e.cloaker.papel === 'real');
const ROTULO_DA_FALSA = 'o que robôs e revisores veem';

/* espera os componentes da biblioteca desenharem (senao a medida sai menor do que e) */
async function esperarComponentes(raiz) {
  const itens = [...raiz.querySelectorAll('*')].filter(n => n.tagName.startsWith('WA-') && n.updateComplete);
  await Promise.race([Promise.all(itens.map(i => i.updateComplete)), new Promise(r => setTimeout(r, 2500))]);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
}

/* medidas verticais de cada funil (mundo): titulo do funil no alto, faixa de fase comeca abaixo dele, cartoes abaixo do nome da faixa */
const TOPO_DO_TITULO_DO_FUNIL = 30, TOPO_DAS_FAIXAS = 210, TOPO_DOS_CARTOES = 380, FUNDO_DAS_FAIXAS = 60, ESPACO_ENTRE_LINHAS_DE_FUNIS = 420;   /* espaco para o nome do funil crescer de longe */

async function montarRegiaoDosFunis() {
  const nQuebras = R.funis.flatMap(f => f.etapas).filter(id => ETAPA[id] && quebraDa(ETAPA[id])).length;
  const regiao = criarRegiao('funis', 'Objetivo 4 · Funil completo', `Os ${R.funis.length} funis do caso`,
    `Cada funil é uma linha do tempo: o trilho numera as fases e, embaixo de cada número, ficam as etapas daquela fase. ${Object.keys(D.faixas).map(k => D.faixas[k].titulo).join(' e ')}: cada linha sobe de um funil para o seguinte pelo selo de ascensão.`,
    false, { chave: [[R.funis.reduce((s, f) => s + f.etapas.filter(id => ETAPA[id]).length, 0), 'etapas'], [nQuebras, nQuebras === 1 ? 'quebra' : 'quebras', true]] });
  regiao.style.visibility = 'hidden';
  mundo.appendChild(regiao);   // precisa estar no mundo: os cartoes sao medidos com a largura real
  const palco = document.createElement('div');
  palco.className = 'palco-funis';
  palco.style.position = 'relative';
  regiao.conteudo.appendChild(palco);
  const camadaFases = document.createElement('div');
  palco.appendChild(camadaFases);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'camada-linhas');
  palco.appendChild(svg);

  const funilDoId = {}, faseDoId = {};
  R.funis.forEach(f => { f.etapas.forEach(id => { funilDoId[id] = f.numero; }); Object.assign(faseDoId, classificarFases(f.etapas.filter(id => ETAPA[id]))); });
  const linhas = [...new Set(R.funis.map(f => f.faixa))];

  /* 1) cria tudo (cartoes e pilhas de sorteio) e espera a biblioteca desenhar; so depois mede.
     Sem post-it preso no funil: a quebra virou selo no cartao e entra na lista de alertas do Diagnostico;
     o detalhe (bumps, cota sem preco) fica na ficha da etapa. */
  const elementos = {}, blocosDeAnexos = {};
  R.funis.forEach(f => {
    f.etapas.forEach(id => {
      const e = ETAPA[id];
      if (!e || ehAnexo(e)) return;   /* order bump e pop-up entram no bloco da etapa onde aparecem (logo abaixo) */
      const fase = FASES[ORDEM_DA_FASE[faseDoId[id]]].nome;
      if (e.forma === 'rotador') {
        elementos[id] = el(`<div class="cartao-pagina cartao-pilha${e.status === 'parado' ? ' parada' : ''}" data-etapa="${esc(id)}" data-fase="${esc(faseDoId[id])}" tabindex="0" role="button" aria-label="${esc(`Sorteio de página ${e.nome}${e.status === 'parado' ? ', parado' : ''}: ${(e.rotador || []).map(v => v[0] + ' ' + v[1] + '%').join(', ')}. Fase: ${fase}. Enter ou espaço abre a ficha.`)}">${htmlPilhaSorteio(e)}</div>`);
      } else {
        elementos[id] = el(`<div class="cartao-pagina${quebraDa(e) ? ' quebrada' : ''}${paginaFalsa(e) ? ' falsa' : ''}${e.status === 'parado' ? ' parada' : ''}" data-etapa="${esc(id)}" data-fase="${esc(faseDoId[id])}" tabindex="0" role="button" aria-label="${esc(tipoDa(e).rotulo + ': ' + e.nome + (precoDa(e) ? ', ' + precoDa(e).valor : '') + (quebraDa(e) ? '. Quebrado.' : '') + ' Fase: ' + fase + '. Enter ou espaço abre a ficha.')}">${htmlCartao(e)}</div>`);
      }
      palco.appendChild(elementos[id]);
      ['acima', 'abaixo'].filter(lugar => temAnexosEm(id, lugar)).forEach(lugar => {
        const bloco = el(htmlBlocoDeAnexos(id, faseDoId[id], lugar));
        (blocosDeAnexos[id] = blocosDeAnexos[id] || {})[lugar] = bloco; palco.appendChild(bloco);
      });
    });
  });
  /* LIGACAO ENTRE FUNIS: "Ascensão" so quando sobe de nivel na escada pelo PRECO (adaptador.js: ehAscensao / nivelDaAscensao):
     frente -> backend, frente -> highend, backend -> highend. Mesmo nivel, descendo ou preco desconhecido: pilula neutra
     "Segue no Funil N" (nunca se adivinha preco). Origem = o preco da propria etapa ou do checkout/produto que vem antes
     dela no funil (o que o lead ja comprou); destino = o preco da etapa de chegada ou do primeiro checkout/produto depois dela. */
  const precoDoProduto = (id, sentido) => {
    const vistos = new Set(), fila = [id];
    while (fila.length) {
      const etapaDaVez = fila.shift();
      if (vistos.has(etapaDaVez) || !ETAPA[etapaDaVez]) continue;
      vistos.add(etapaDaVez);
      if (etapaDaVez === id || ['checkout', 'cota'].includes(ETAPA[etapaDaVez].forma)) { const precoDaEtapa = precoDa(ETAPA[etapaDaVez]); if (precoDaEtapa) return precoDaEtapa.valor; }
      D.ligacoes.forEach(ligacao => {
        const [daqui, dali] = sentido === 'depois' ? [ligacao.de, ligacao.para] : [ligacao.para, ligacao.de];
        if (daqui === etapaDaVez && funilDoId[dali] === funilDoId[id]) fila.push(dali);
      });
    }
    return null;
  };
  const pilulasDeAscensao = {};
  D.ligacoes.forEach(l => {
    const funilDeOrigem = funilDoId[etapaDona(l.de)], funilDeDestino = funilDoId[l.para];
    if (!funilDeOrigem || !funilDeDestino || funilDeOrigem === funilDeDestino) return;
    const nivel = nivelDaAscensao(precoDoProduto(etapaDona(l.de), 'antes'), precoDoProduto(l.para, 'depois'));
    /* varias ligacoes para o mesmo funil: so e ascensao se TODAS sobem (e para o mesmo nivel) */
    nivelDaPilula[funilDeDestino] = funilDeDestino in nivelDaPilula ? (nivelDaPilula[funilDeDestino] === nivel ? nivel : null) : nivel;
  });
  Object.keys(nivelDaPilula).forEach(funilDeDestino => {
    const nivel = nivelDaPilula[funilDeDestino], destino = R.funis.find(f => String(f.numero) === String(funilDeDestino));
    const dica = attr(`Funil ${funilDeDestino}${destino ? ' · ' + destino.titulo : ''}`);
    pilulasDeAscensao[funilDeDestino] = nivel
      ? el(`<div class="no-pilula" title="${dica}"><wa-badge class="pilula pilula-ascensao" variant="danger" appearance="accent" pill>${icone('arrow-trend-up', '', 'start')}${esc(textoDaAscensao(nivel))}</wa-badge><wa-badge class="pilula pilula-ascensao curta" variant="danger" appearance="accent" pill aria-hidden="true">${icone('arrow-trend-up', '', 'start')}${/highend/.test(nivel) ? 'Highend' : 'Backend'} · Funil ${funilDeDestino}</wa-badge></div>`)
      : el(`<div class="no-pilula" title="${dica}"><wa-badge class="pilula pilula-ascensao pilula-segue" variant="neutral" appearance="filled-outlined" pill>${icone('arrow-right', '', 'start')}Segue no Funil ${funilDeDestino}</wa-badge><wa-badge class="pilula pilula-ascensao pilula-segue curta" variant="neutral" appearance="filled-outlined" pill aria-hidden="true">${icone('arrow-right', '', 'start')}Funil ${funilDeDestino}</wa-badge></div>`);
    palco.appendChild(pilulasDeAscensao[funilDeDestino]);
  });
  await esperarComponentes(palco);

  let topoDaLinha = 260, larguraMaxima = 0, caminhos = '';   /* 260: espaco acima da primeira linha para os nomes dos funis 1 e 2 crescerem de longe */
  const rotulos = [], subquadros = [], blocosDeFase = [];

  linhas.forEach(linha => {
    const funis = R.funis.filter(f => f.faixa === linha);
    /* --- nos (medidos agora) --- */
    const nos = {};
    const novoNo = (id, extra) => (nos[id] = Object.assign({ id, preds: [], succs: [], rank: 0, topo: 0 }, extra));
    funis.forEach(f => f.etapas.forEach((id, ordem) => {
      const e = ETAPA[id], c = elementos[id];
      if (!e || !c) return;
      c.classList.add('medindo');
      const alturas = [...c.querySelectorAll('.camada')].map(cam => cam.offsetHeight);
      c.classList.remove('medindo');
      const altura = Math.ceil(Math.max(...alturas));
      c.style.height = altura + 'px';
      /* etapa com anexos: o no ocupa [bloco de cima] + cartao + [bloco de baixo] (nada encosta neles), mas as linhas
         continuam entrando e saindo no meio do CARTAO (ancora = so o cartao; acima = quanto o cartao desce) */
      const blocos = blocosDeAnexos[id] || {}, alturaDe = {};
      Object.entries(blocos).forEach(([lugar, bloco]) => {
        bloco.classList.add('medindo');
        alturaDe[lugar] = Math.ceil(Math.max(...[...bloco.querySelectorAll(':scope > .camada')].map(cam => cam.offsetHeight)));
        bloco.classList.remove('medindo');
        bloco.style.height = alturaDe[lugar] + 'px';
      });
      const vao = VAO_DO_BLOCO_DE_ANEXOS;
      const acima = blocos.acima ? alturaDe.acima + vao : 0, abaixo = blocos.abaixo ? vao + alturaDe.abaixo : 0;
      novoNo(id, { tipo: 'cartao', el: c, funil: f.numero, fase: faseDoId[id], ordem, w: LARGURA_CARTAO, ancora: altura, h: acima + altura + abaixo, blocos, acima, vao });
    }));
    /* --- ligacoes (as que cruzam de um funil para o seguinte viram a pilula de ascensao) --- */
    const arestas = [], ascensoes = {};
    D.ligacoes.forEach(ligacao => {
      /* seta que sai de um pop-up: na arrumacao conta como saindo da pagina dele; o desenho parte do pop-up (saidaDe) */
      const l = Object.assign({}, ligacao, { de: etapaDona(ligacao.de) }), saidaDe = l.de !== ligacao.de ? ligacao.de : null;
      if (!nos[l.de] || !nos[l.para]) return;
      const funilDeOrigem = funilDoId[l.de], funilDeDestino = funilDoId[l.para];
      if (funilDeOrigem === funilDeDestino) {
        const falsa = paginaFalsa(ETAPA[l.para]);
        arestas.push({ de: l.de, para: l.para, rotulo: l.rotulo || (falsa ? ROTULO_DA_FALSA : ''), inferida: falsa || !!l.tracejada, falsa, saidaDe });
        return;
      }
      const destino = R.funis.find(f => f.numero === funilDeDestino);
      const idPilula = 'ascensao-' + funilDeDestino;
      if (!nos[idPilula]) {
        const pilula = pilulasDeAscensao[funilDeDestino];
        novoNo(idPilula, { tipo: 'ascensao', el: pilula, funil: funilDeOrigem, w: pilula.firstChild.offsetWidth, h: pilula.firstChild.offsetHeight, destino });
        nos[idPilula].ancora = nos[idPilula].h;
        ascensoes[funilDeDestino] = idPilula;
      }
      const sobe = !!nivelDaPilula[funilDeDestino];   /* linha vermelha so na ascensao de verdade */
      arestas.push({ de: l.de, para: idPilula, vermelha: sobe, inferida: !sobe && !!l.tracejada, saidaDe });
      arestas.push({ de: idPilula, para: l.para, vermelha: sobe, inferida: !sobe && !!l.tracejada, rotulo: l.rotulo });
    });
    arestas.forEach(a => { nos[a.de].succs.push(a.para); nos[a.para].preds.push(a.de); });

    /* --- colunas: funil por funil, fase por fase (cada fase ocupa colunas so dela); dentro da fase, o caminho mais longo --- */
    let base = 0;
    const colunasDaFase = [];   // { funil, fase, de, ate }
    funis.forEach((f, i) => {
      if (i > 0 && ascensoes[f.numero]) { nos[ascensoes[f.numero]].rank = base; base += 1; }
      FASES.forEach(fase => {
        const ids = f.etapas.filter(id => nos[id] && nos[id].fase === fase.chave);
        if (!ids.length) return;
        const pendentes = new Set(ids);
        let guarda = 0;
        while (pendentes.size && guarda++ < 500) {
          for (const id of [...pendentes]) {
            const n = nos[id];
            if (n.preds.some(p => pendentes.has(p))) continue;
            n.rank = Math.max(base, ...n.preds.filter(p => nos[p].fase === fase.chave && funilDoId[p] === f.numero).map(p => nos[p].rank + 1));
            pendentes.delete(id);
          }
        }
        // fonte sem antecessor encosta no primeiro sucessor da MESMA fase (nunca sai da sua faixa)
        ids.filter(id => !nos[id].preds.length).forEach(id => {
          const mesmas = nos[id].succs.filter(s => nos[s].fase === fase.chave && funilDoId[s] === f.numero).map(s => nos[s].rank);
          if (mesmas.length) nos[id].rank = Math.max(nos[id].rank, Math.min(...mesmas) - 1);
        });
        const ate = Math.max(...ids.map(id => nos[id].rank));
        colunasDaFase.push({ funil: f.numero, fase: fase.chave, de: base, ate });
        base = ate + 1;
      });
    });
    /* --- nos fantasmas para ligacoes que pulam colunas (a linha passa por um espaco reservado, nunca por cima de cartao) --- */
    const segmentos = [];
    arestas.forEach((a, ia) => {
      let atual = a.de;
      const cadeia = [a.de];
      for (let r = nos[a.de].rank + 1; r < nos[a.para].rank; r++) {
        const id = `fantasma-${ia}-${r}`;
        novoNo(id, { tipo: 'fantasma', rank: r, w: 0, h: 22, ancora: 22, ordem: nos[a.de].ordem || 0, funil: nos[a.de].funil });
        nos[id].preds.push(atual); nos[atual].succs.push(id);
        cadeia.push(id); atual = id;
      }
      cadeia.push(a.para);
      segmentos.push(Object.assign({ cadeia }, a));
    });
    const lista = Object.values(nos);
    const maxRank = Math.max(...lista.map(n => n.rank));
    const colunas = Array.from({ length: maxRank + 1 }, (_, r) => lista.filter(n => n.rank === r).sort((a, b) => (a.funil - b.funil) || (a.ordem - b.ordem)));
    /* --- posicao horizontal das colunas --- */
    const esquerdaDaColuna = [], direitaDaColuna = [];
    let x = ESPACO_COLUNA / 2;
    colunas.forEach((col, r) => {
      const largura = Math.max(LARGURA_CARTAO, ...col.map(n => n.w));
      esquerdaDaColuna[r] = x; direitaDaColuna[r] = x + largura;
      col.forEach(n => { n.x = x + largura / 2; });
      x += largura + ESPACO_COLUNA;
    });
    /* --- posicao vertical: baricentro dos vizinhos, sem sobrepor (varias passadas) --- */
    const centro = n => n.topo + (n.acima || 0) + n.ancora / 2;
    function arrumar(col, desejado) {
      const itens = col.map((n, i) => ({ n, alvo: desejado(n), i })).sort((a, b) => (a.alvo - b.alvo) || (a.i - b.i));
      let fim = -Infinity;
      itens.forEach(it => {
        let topo = it.alvo - (it.n.acima || 0) - it.n.ancora / 2;
        if (topo < fim) topo = fim;
        it.n.topo = topo; fim = topo + it.n.h + (it.n.tipo === 'fantasma' ? 18 : ESPACO_VERTICAL);
      });
      const desvio = itens.reduce((s, it) => s + (it.alvo - centro(it.n)), 0) / itens.length;
      itens.forEach(it => { it.n.topo += desvio; });
      col.splice(0, col.length, ...itens.map(it => it.n));
    }
    colunas.forEach(col => { let t = 0; col.forEach(n => { n.topo = t; t += n.h + ESPACO_VERTICAL; }); });
    const media = (ids, n) => ids.length ? ids.reduce((s, id) => s + centro(nos[id]), 0) / ids.length : centro(n);
    for (let volta = 0; volta < 6; volta++) {
      colunas.forEach(col => arrumar(col, n => media(n.preds, n)));
      for (let r = colunas.length - 2; r >= 0; r--) arrumar(colunas[r], n => (centro(n) + media(n.succs, n)) / 2);
    }
    colunas.forEach(col => arrumar(col, n => media(n.preds, n)));
    /* --- cada funil sobe ate o topo (os cartoes ficam logo abaixo do nome das faixas, sem um vazio enorme no meio).
       Cada coluna so tem etapas de um funil, entao subir o funil inteiro nunca encosta um cartao no outro.
       A pilula de ascensao fica onde esta: a linha vermelha so faz a curva ate o funil seguinte. --- */
    const funilDaColuna = {};
    colunasDaFase.forEach(c => { for (let r = c.de; r <= c.ate; r++) funilDaColuna[r] = c.funil; });
    const topoGeral = Math.min(...lista.map(n => n.topo));
    funis.forEach(f => {
      const doFunil = lista.filter(n => n.tipo !== 'ascensao' && funilDaColuna[n.rank] === f.numero);
      if (!doFunil.length) return;
      const subir = Math.min(...doFunil.map(n => n.topo)) - topoGeral;
      doFunil.forEach(n => { n.topo -= subir; });
    });
    /* --- coloca na tela: os cartoes comecam abaixo do nome das faixas (nunca por cima dele) --- */
    const minTopo = Math.min(...lista.map(n => n.topo));
    const desloc = topoDaLinha + TOPO_DOS_CARTOES - minTopo;
    lista.forEach(n => {
      n.topo += desloc;
      if (!n.el) return;
      n.el.style.left = (n.x - n.w / 2) + 'px';
      n.el.style.top = (n.topo + (n.acima || 0)) + 'px';
      if (n.tipo === 'ascensao') n.el.style.width = n.w + 'px';
      Object.entries(n.blocos || {}).forEach(([lugar, bloco]) => {
        bloco.style.left = (n.x - n.w / 2) + 'px';
        bloco.style.top = (lugar === 'acima' ? n.topo : n.topo + n.acima + n.ancora + n.vao) + 'px';
      });
    });
    const fundo = Math.max(...lista.map(n => n.topo + n.h));
    /* --- funil como LINHA DO TEMPO DE FASES: um trilho no alto com um marcador numerado por fase;
           embaixo de cada marcador, um painel (bloco do mosaico) com os cartoes daquela fase.
           Marcador vermelho (com alerta) so quando a fase tem promessa quebrada. --- */
    const metade = ESPACO_COLUNA / 2, FOLGA_PAINEL = 14;
    const topoPainel = topoDaLinha + TOPO_DAS_FAIXAS, alturaPainel = fundo + FUNDO_DAS_FAIXAS - topoDaLinha - TOPO_DAS_FAIXAS;
    funis.forEach(f => {
      const dasFases = colunasDaFase.filter(c => c.funil === f.numero);
      const trilho = el('<div class="trilho-fases" aria-hidden="true"></div>');
      const inicio = esquerdaDaColuna[dasFases[0].de] - metade + FOLGA_PAINEL, fim = direitaDaColuna[dasFases[dasFases.length - 1].ate] + metade - FOLGA_PAINEL;
      trilho.style.left = inicio + 'px'; trilho.style.width = (fim - inicio) + 'px'; trilho.style.top = topoPainel + 'px';
      camadaFases.appendChild(trilho);
      dasFases.forEach((c, i) => {
        const esquerda = esquerdaDaColuna[c.de] - metade + FOLGA_PAINEL, direita = direitaDaColuna[c.ate] + metade - FOLGA_PAINEL;
        const nome = FASES[ORDEM_DA_FASE[c.fase]].nome;
        const quebradas = lista.filter(n => n.tipo === 'cartao' && funilDaColuna[n.rank] === f.numero && n.fase === c.fase)
          .flatMap(n => [ETAPA[n.id], ...bumpsDa(n.id), ...popupsDa(n.id)]).filter(quebraDa).length;
        const marcador = quebradas
          ? `<wa-badge class="marcador-fase" variant="danger" appearance="accent" pill>${icone('triangle-exclamation', '', 'start')}${i + 1}</wa-badge>`
          : `<wa-badge class="marcador-fase" variant="neutral" appearance="filled-outlined" pill>${i + 1}</wa-badge>`;
        const faixa = el(`<div class="faixa-fase" data-fase="${esc(c.fase)}"><div class="cabeca-fase">${marcador}<div class="nome-fase">${esc(nome)}${quebradas ? `<small>${quebradas} ${quebradas > 1 ? 'quebras' : 'quebra'}</small>` : ''}</div></div></div>`);
        faixa.style.left = esquerda + 'px'; faixa.style.width = (direita - esquerda) + 'px';
        faixa.style.top = topoPainel + 'px'; faixa.style.height = alturaPainel + 'px';
        camadaFases.appendChild(faixa);
        // de longe: o nome cresce ate caber numa linha so dentro do painel (no maximo 2x, escala harmonica)
        const rot = faixa.querySelector('.cabeca-fase');
        const cabe = (direita - esquerda - 2 * rot.offsetLeft) / Math.max(1, rot.scrollWidth);
        faixa.style.setProperty('--escala-fase', Math.max(1, Math.min(2, cabe)).toFixed(2));
        blocosDeFase.push({ x: esquerda, y: topoPainel, w: direita - esquerda, h: alturaPainel, par: true });
      });
    });
    /* --- titulos dos funis e separador de ascensao --- */
    /* largura do titulo: nunca passa do comeco do funil seguinte na mesma linha (funil estreito quebra o titulo em
       varias linhas em vez de escrever por cima do vizinho); o ultimo da linha pode usar ate 640px */
    const inicioDoFunil = f => esquerdaDaColuna[Math.min(...colunasDaFase.filter(c => c.funil === f.numero).map(c => c.de))] - metade;
    const inicios = funis.map(inicioDoFunil).sort((a, b) => a - b);
    funis.forEach(f => {
      const doFunil = colunasDaFase.filter(c => c.funil === f.numero);
      const esquerda = esquerdaDaColuna[Math.min(...doFunil.map(c => c.de))] - metade;
      const direita = direitaDaColuna[Math.max(...doFunil.map(c => c.ate))] + metade;
      const proximo = inicios.find(x => x > esquerda + 1);
      const larguraDoTitulo = proximo === undefined ? Math.max(640, direita - esquerda - metade) : Math.max(220, proximo - esquerda - 48);
      const tit = el(`<div class="titulo-funil"><span class="numero-funil"><wa-badge class="numero-do-funil" variant="neutral" appearance="filled-outlined">Funil ${f.numero}</wa-badge><span class="faixa">${esc(D.faixas[linha].titulo)}</span>${MAIS_ESCALADOS.funil[f.numero] ? SELO_ESCALADO(`Mais escalado · ${MAIS_ESCALADOS.funil[f.numero]} anúncios até ${dataCompleta(MAIS_ESCALADOS.dataDaLeitura)}`) : ''}</span><h3>${esc(f.titulo)}</h3><p>${esc(f.explicacao)}</p></div>`);
      tit.style.left = esquerda + 'px'; tit.style.maxWidth = larguraDoTitulo + 'px'; tit.style.top = (topoDaLinha + TOPO_DO_TITULO_DO_FUNIL) + 'px';
      /* o titulo se apoia no fundo (logo acima do trilho das fases): se quebrar em mais linhas, cresce PARA CIMA e nunca cobre as fases */
      tit.dataset.linha = topoDaLinha; tit.dataset.fundo = topoDaLinha + TOPO_DAS_FAIXAS - 16;
      palco.appendChild(tit);
      subquadros.push({ nome: `Funil ${f.numero} · ${f.titulo}`, x: esquerda, y: topoDaLinha, w: direita - esquerda, h: fundo + FUNDO_DAS_FAIXAS - topoDaLinha });
    });
    lista.filter(n => n.tipo === 'ascensao').forEach(n => {
      const sep = el('<div class="separador-de-funis"></div>');
      sep.style.left = n.x + 'px'; sep.style.top = (topoDaLinha + TOPO_DAS_FAIXAS) + 'px'; sep.style.height = (fundo + FUNDO_DAS_FAIXAS - topoDaLinha - TOPO_DAS_FAIXAS) + 'px';
      palco.insertBefore(sep, svg);
    });
    /* cada anexo (order bump, pop-up) tambem e um no (ir para a etapa, anotacoes a mao, ficha, ponto de saida da seta), medido dentro do bloco */
    lista.filter(n => n.blocos).forEach(n => Object.values(n.blocos).forEach(bloco => {
      const xDoBloco = parseFloat(bloco.style.left), yDoBloco = parseFloat(bloco.style.top);
      bloco.classList.add('medindo');   /* mede com a camada do meio sempre visivel (de longe ela some) */
      bloco.querySelectorAll('.camada-meio [data-etapa]').forEach(item => {
        let dx = 0, dy = 0;
        for (let p = item; p && p !== bloco; p = p.offsetParent) { dx += p.offsetLeft; dy += p.offsetTop; }
        item.dataset.marcaId = 'etapa-' + item.dataset.etapa;
        nosDoQuadro[item.dataset.etapa] = { el: item, x: xDoBloco + dx, y: yDoBloco + dy, w: item.offsetWidth, h: item.offsetHeight, local: true, alerta: !!quebraDa(ETAPA[item.dataset.etapa]) };
      });
      bloco.classList.remove('medindo');
    }));
    /* --- linhas: curvas suaves entre colunas; reto dentro do espaco reservado --- */
    const lado = (n, saida) => n.tipo === 'fantasma' ? (saida ? direitaDaColuna[n.rank] : esquerdaDaColuna[n.rank]) : n.x + (saida ? n.w / 2 : -n.w / 2);
    segmentos.forEach(s => {
      let d = '';
      for (let i = 0; i < s.cadeia.length - 1; i++) {
        const a = nos[s.cadeia[i]], b = nos[s.cadeia[i + 1]];
        const pontoDoPopup = i === 0 && s.saidaDe && nosDoQuadro[s.saidaDe];   /* seta que sai do pop-up: parte da borda direita dele */
        const x1 = pontoDoPopup ? pontoDoPopup.x + pontoDoPopup.w : lado(a, true), y1 = pontoDoPopup ? pontoDoPopup.y + pontoDoPopup.h / 2 : centro(a);
        const x2 = lado(b, false), y2 = centro(b), dx = (x2 - x1) / 2;
        if (i === 0) d += `M${x1} ${y1}`;
        if (a.tipo === 'fantasma') d += ` L${x1} ${y1}`;
        d += ` C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`;
        if (i === s.cadeia.length - 2 && s.rotulo && !s.vermelha) rotulos.push({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, texto: s.rotulo });
        if (i === s.cadeia.length - 2 && s.rotulo && s.vermelha) rotulos.push({ x: x1 + (x2 - x1) * 0.55, y: y1 + (y2 - y1) * 0.55, texto: s.rotulo });
      }
      const a = nos[s.de], b = nos[s.para], popup = s.saidaDe && nosDoQuadro[s.saidaDe];
      const classe = (s.vermelha ? 'vermelha' : s.inferida ? 'inferida' : '') + (s.falsa ? ' falsa' : '');
      caminhos += `<path class="${classe}" d="${d}"/><circle class="${s.vermelha ? 'vermelha' : ''}" cx="${popup ? popup.x + popup.w : lado(a, true)}" cy="${popup ? popup.y + popup.h / 2 : centro(a)}" r="3.6"/><circle class="${s.vermelha ? 'vermelha' : ''}" cx="${lado(b, false)}" cy="${centro(b)}" r="3.6"/>`;
      ligacoesDesenhadas.push({ de: s.saidaDe || s.de, para: s.para, rotulo: s.rotulo });
    });
    lista.forEach(n => { if (n.el && n.id) n.el.dataset.marcaId = 'etapa-' + n.id; });   /* codigo para as anotacoes a mao */
    lista.filter(n => n.tipo === 'cartao' || n.tipo === 'pilula').forEach(n => { nosDoQuadro[n.id] = { el: n.el, x: n.x - n.w / 2, y: n.topo + (n.acima || 0), w: n.w, h: n.ancora, local: true, alerta: !!quebraDa(ETAPA[n.id]) }; });
    lista.filter(n => n.tipo === 'ascensao').forEach(n => { nosDoQuadro[n.id] = { el: n.el, x: n.x - n.w / 2, y: n.topo, w: n.w, h: n.ancora, local: true, ascensao: true }; });
    larguraMaxima = Math.max(larguraMaxima, x - metade);
    topoDaLinha = fundo + FUNDO_DAS_FAIXAS + ESPACO_ENTRE_LINHAS_DE_FUNIS;
  });
  svg.innerHTML = caminhos;
  const rotulosCriados = rotulos.map(r => { const l = el(`<wa-badge class="pilula pilula-ramo" variant="neutral" appearance="outlined" pill>${esc(r.texto)}</wa-badge>`); l.style.left = r.x + 'px'; l.style.top = r.y + 'px'; palco.appendChild(l); return l; });
  await esperarComponentes(palco);
  rotulosCriados.forEach(l => {
    // rotulo mais largo que o vao entre colunas quebra em duas linhas (nunca cobre cartao)
    if (l.offsetWidth > ESPACO_COLUNA - 10) l.classList.add('longo');
    // de longe o rotulo cresce, mas nunca passa da largura do vao entre colunas (nao cobre cartao)
    const escala = Math.min(3.4, (ESPACO_COLUNA - 10) / l.offsetWidth);
    l.style.setProperty('--escala-longe', Math.max(1, escala).toFixed(2));
    if (escala < 2) l.classList.add('some-de-longe');   // nao cresce o bastante para ser lido de longe: some aos poucos (a linha continua)
  });
  palco.style.width = larguraMaxima + 'px';
  palco.style.height = (topoDaLinha - ESPACO_ENTRE_LINHAS_DE_FUNIS) + 'px';
  /* NOME DE CADA FUNIL DE LONGE: cresce para cima ate o tamanho das pilulas "Funil 2/4".
     Cada titulo tem um teto proprio, medido no espaco livre acima dele (linha de cima ou cabecalho do bloco) e a direita (proximo titulo). */
  {
    const titulos = [...palco.querySelectorAll('.titulo-funil')];
    const escala = palco.getBoundingClientRect().height / (palco.offsetHeight || 1) || 1;
    const regiao = palco.closest('.regiao'), cab = regiao && regiao.querySelector('.titulo-regiao');
    const topoLivreDaPrimeira = cab ? (cab.getBoundingClientRect().bottom - palco.getBoundingClientRect().top) / escala + 24 : -200;
    /* apoia cada titulo no fundo: titulo de 3 linhas sobe em vez de descer sobre o trilho das fases */
    titulos.forEach(t => { if (t.dataset.fundo) t.style.top = Math.min(parseFloat(t.dataset.linha) + TOPO_DO_TITULO_DO_FUNIL, parseFloat(t.dataset.fundo) - t.offsetHeight) + 'px'; });
    const linhaDe = t => parseFloat(t.dataset.linha || t.style.top);
    const linhas = [...new Set(titulos.map(linhaDe))].sort((a, b) => a - b);
    titulos.forEach(t => {
      const top = parseFloat(t.style.top), left = parseFloat(t.style.left), h = t.offsetHeight, w = t.offsetWidth;
      const iLinha = linhas.indexOf(linhaDe(t));
      const teto = iLinha === 0 ? topoLivreDaPrimeira : linhaDe(t) - ESPACO_ENTRE_LINHAS_DE_FUNIS + 24;
      const vizinho = titulos.filter(o => o !== t && linhaDe(o) === linhaDe(t) && parseFloat(o.style.left) > left).map(o => parseFloat(o.style.left)).sort((a, b) => a - b)[0];
      const porCima = Math.max(1, (top + h - teto) / h), peloLado = vizinho ? Math.max(1, (vizinho - 60 - left) / w) : 9;
      t.style.setProperty('--maximo-titulo', Math.min(porCima, peloLado, 9).toFixed(2));
    });
  }
  regiao.subquadros = subquadros;
  regiao.blocosDeFase = blocosDeFase;
  regiao.palco = palco;
  return regiao;
}

/* =====================================================================
   2. BLOCOS DO MOSAICO (bento): cada regiao do caso e um wa-card do mosaico, com
      ladrilho de icone + sobretitulo, titulo e NUMERO-CHAVE (o que se le de longe) e o conteudo embaixo.
   ===================================================================== */
const ICONE_DA_REGIAO = { numeros: 'layer-group', diagnostico: 'triangle-exclamation' };
R.menu.forEach(m => { if (!ICONE_DA_REGIAO[m.regiao]) ICONE_DA_REGIAO[m.regiao] = m.icone; });
/* extra.chave = [[valor, rotulo, alerta?], ...]: o numero-chave do bloco. Vermelho so quando e alerta (quebra). */
function criarRegiao(chave, sobretitulo, titulo, texto, vazia, extra) {
  const r = document.createElement('section');
  r.className = 'regiao';
  r.dataset.regiao = chave;
  r.setAttribute('aria-label', titulo);
  const numeros = ((extra && extra.chave) || []).map(([valor, rotulo, alerta]) => `<span class="item-chave${alerta && Number(valor) > 0 ? ' alerta' : ''}"><b>${esc(valor)}</b> ${esc(rotulo)}</span>`).join('<span class="separador-chave" aria-hidden="true">·</span>');
  r.innerHTML = `<wa-card class="bloco-mosaico" appearance="outlined"><div class="miolo-bloco">
    <header class="titulo-regiao${vazia ? ' vazio-titulo' : ''}"><div class="cabeca-titulo">
      <span class="sobretitulo"><span class="ladrilho-icone">${icone(ICONE_DA_REGIAO[chave] || 'circle-info')}</span>${esc(sobretitulo)}</span>
      <h2>${esc(titulo)}</h2>${numeros ? `<div class="numero-chave">${numeros}</div>` : ''}</div>
      ${texto ? `<p>${esc(texto)}</p>` : ''}</header>
    <div class="conteudo-bloco"></div></div></wa-card>
    <div class="placa-de-longe" aria-hidden="true"><div class="miolo-placa">
      <span class="sobretitulo-placa">${icone(ICONE_DA_REGIAO[chave] || 'circle-info')}<span>${esc(sobretitulo)}</span></span>
      <div class="titulo-placa">${esc(titulo)}</div>${numeros ? `<div class="numeros-placa">${numeros}</div>` : ''}</div></div>`;
  r.titulo = titulo;
  r.conteudo = r.querySelector('.conteudo-bloco');
  return r;
}
const linhaComNotas = (conteudo, notas) => `<div class="linha-regiao"><div>${conteudo}</div>${notas.length ? `<div class="coluna-notas">${notas.join('')}</div>` : ''}</div>`;

/* ---------- FICHA de algo que nao e etapa (degrau, porta, marco, evento, pessoa, item do diagnostico...) ----------
   O quadro mostra so o nome e o numero; o detalhe mora aqui e abre na mesma gaveta da ficha da etapa. */
const FICHAS = {};
function registrarFicha(ficha) { const id = novoId('ficha'); FICHAS[id] = ficha; return id; }
function abrirFicha(id) {
  const f = FICHAS[id];
  if (!f) return;
  document.querySelectorAll('.selecionado').forEach(c => c.classList.remove('selecionado'));
  gaveta.label = f.tipo + ': ' + f.titulo;
  document.getElementById('gaveta-tipo').innerHTML = icone(f.icone) + `<span>${esc(f.tipo)}</span><span class="wa-visually-hidden">: ${esc(f.titulo)}</span>`;
  document.getElementById('gaveta-conteudo').innerHTML = `<h2 id="gaveta-titulo">${esc(f.titulo)}</h2>${f.selos ? `<div class="linha-selo">${f.selos}</div>` : ''}${
    f.secoes.filter(Boolean).map(s => `<wa-divider></wa-divider><div class="secao-gaveta">${s.rotulo ? `<div class="rotulo">${icone(s.icone || 'circle-info')}${esc(s.rotulo)}</div>` : ''}${s.html}</div>`).join('')}`;
  gaveta.open = true;
}
const secaoDeTexto = (rotulo, nomeDoIcone, texto) => ({ rotulo, icone: nomeDoIcone, html: `<div class="texto">${esc(texto)}</div>` });
const botaoVerNoFunil = (id, prefixo) => ETAPA[id] ? `<wa-button size="s" variant="neutral" appearance="outlined" data-ir-para="${esc(id)}">${icone('arrow-right', '', 'start')}<span class="duas-linhas"><small>${esc(prefixo)}</small><span>${esc(ETAPA[id].nome)}</span></span></wa-button>` : '';
const seloNeutro = texto => `<wa-badge class="selo" variant="neutral" appearance="outlined" pill>${esc(texto)}</wa-badge>`;
/* aviso de excecao no quadro: vermelho so quando algo esta quebrado; o resto e neutro */
const seloDeExcecao = (texto, quebrado) => `<wa-badge class="selo-excecao-regiao${quebrado ? ' quebrado' : ''}" variant="${quebrado ? 'danger' : 'neutral'}" appearance="outlined" pill>${quebrado ? icone('triangle-exclamation', '', 'start') : ''}${esc(texto)}</wa-badge>`;
/* a frase principal de um texto longo: o trecho antes dos dois-pontos; se ficar longa, corta numa palavra e marca com "…" */
function manchete(texto) {
  let m = texto.split(/:\s/)[0];
  if (m.length < 25) m = texto;
  return m.length > 95 ? m.slice(0, 90).replace(/\s+\S*$/, '') + '…' : m.replace(/\.$/, '');
}

/* ---------- ESCADA DE VALOR ----------
   Uma escada por negocio, um degrau por oferta (o roteiro diz quais etapas formam cada oferta).
   ALTURA = ORDEM do degrau (1, 2, 3...), nunca o preco: os precos vao de "Grátis" a "Preço não visto" e de R$ 97 a R$ 2.997;
   numa escala de valor o primeiro degrau sumiria e a cota precisaria de uma altura inventada. */
function precoDaOferta(oferta) {
  const etapas = oferta.etapas.map(id => ETAPA[id]).filter(Boolean);
  const comPreco = etapas.filter(e => precoDa(e));
  const precos = [...new Set(comPreco.map(e => precoDa(e).valor))].sort((a, b) => valorDoPreco(a) - valorDoPreco(b));
  if (precos.length) return { valor: precos.join(' ou '), tipo: 'preco', origem: comPreco.map(e => `${tipoDa(e).rotulo} “${e.nome}”: ${precoDa(e).valor} (${precoDa(e).origem})`) };
  const gratis = etapas.find(e => /gratuit/i.test((e.promessa || {}).promete || ''));
  if (gratis) return { valor: 'Grátis', tipo: 'gratis', origem: [`A etapa “${gratis.nome}” promete: “${gratis.promessa.promete}”`] };
  return { valor: 'Preço não visto', tipo: 'lacuna', origem: ['Nenhuma página aberta pela pesquisa mostra o valor.'] };
}
/* ---------- FICHA "HACKEANDO O PRODUTO" (references/ficha-hackeando-o-produto.md da skill) ----------
   Aparece NO TOPO da gaveta lateral do produto (degrau ou etapa). Chamariz: selo no cartao + 3 respostas a vista
   + botao "Ver a ficha completa". So o que esta no material, cada resposta com fonte. */
const PERGUNTAS_DA_FICHA = [
  ['promessa', 'Promessa do produto'], ['problema', 'Problema que resolve'], ['preco', 'Preço'],
  ['comoResolve', 'Como diz resolver'], ['comoDemonstraMetodo', 'Como demonstra o método'], ['formatoDeEntrega', 'Formato de entrega'],
  ['quantosBonus', 'Quantos bônus'], ['bonus', 'Bônus'], ['outrosMateriais', 'Outros materiais'], ['garantia', 'Garantia'],
  ['provas', 'Provas e depoimentos'], ['anunciosPrometem', 'O que os anúncios prometem'], ['estrategiaDeVendas', 'Estratégia de vendas'],
  ['pontosFortes', 'Pontos fortes'], ['pontosFracos', 'Pontos fracos'], ['maiorVantagem', 'Maior vantagem de comprar'],
  ['paginaDeVendas', 'Página de vendas'], ['instagram', 'Instagram'], ['concorrente', 'Concorrente'], ['produto', 'Produto'],
];
const FICHAS_P = FICHAS_DE_PRODUTO;
function fichaDoProduto(etapasOuId, nome) {
  const ids = [].concat(etapasOuId || []);
  return FICHAS_P.find(f => (f.etapas || []).some(id => ids.includes(id))) || (nome ? FICHAS_P.find(f => f.produto === nome) : null) || null;
}
function respostasDaFicha(f) { return PERGUNTAS_DA_FICHA.filter(([k]) => { const r = (f.respostas || {})[k]; return r && r.valor != null && !(Array.isArray(r.valor) && !r.valor.length) && r.valor !== ''; }); }
function seloFichaHackeada(f) { return f ? `<wa-badge class="selo-ficha" variant="neutral" appearance="outlined" pill>${icone('magnifying-glass')}Ficha hackeada · ${respostasDaFicha(f).length} respostas</wa-badge>` : ''; }
const EH_IMAGEM = t => typeof t === 'string' && /\.(png|jpe?g|webp|gif|mp4|webm|mov)$/i.test(t.trim());   /* midia: print ou video */
function miniaturasDaFicha(lista, prefixo) {   /* prints citados na ficha: miniaturas clicaveis (caminhos partem da pasta do caso; pontas: da pasta da ponta) */
  return `<div class="prints-ficha">${lista.map(t => { const u = endereco(BASE + (prefixo || '') + t.trim()), video = /\.(mp4|webm|mov)$/i.test(u); return `<a href="${attr(u)}" target="_blank" rel="noopener" title="${esc(t.split('/').pop())}"${video ? ' class="video-ficha"' : ''}>${video ? `${icone('circle-play')}<span>vídeo</span>` : `<img src="${attr(u)}" alt="" decoding="async">`}</a>`; }).join('')}</div>`;
}
function valorDaResposta(v) {
  if (Array.isArray(v) && v.length && v.every(EH_IMAGEM)) return miniaturasDaFicha(v);
  const ROTULO = { tem: 'Tem', quantas: 'Quantas', quantos: 'Quantos', tipos: 'Tipos', tipo: 'Tipo', texto: '', imagens: 'Prints', obs: 'Observação', nota: 'Observação' };
  const legivel = y => y === true ? 'sim' : y === false ? 'não' : y;
  if (v && typeof v === 'object' && !Array.isArray(v)) return Object.entries(v).filter(([, y]) => y != null && y !== '').map(([k0, y0]) => {
    const k = k0 in ROTULO ? ROTULO[k0] : k0, y = legivel(y0);
    if (!k && typeof y === 'string') return `<div class="paragrafo-ficha">${esc(y)}</div>`;
    const lista = Array.isArray(y) ? y : (typeof y === 'string' && y.split(/,\s*/).every(EH_IMAGEM) ? y.split(/,\s*/) : null);
    if (lista && lista.length && lista.every(EH_IMAGEM)) return `<div>${k ? `<b>${esc(k)}:</b>` : ''}${miniaturasDaFicha(lista)}</div>`;
    return `<div>${k ? `<b>${esc(k)}:</b> ` : ''}${Array.isArray(y) ? esc(y.join(', ')) : esc(y)}</div>`; }).join('');
  if (Array.isArray(v)) return `<ul class="lista-ficha">${v.map(x => `<li>${typeof x === 'object' ? Object.entries(x).filter(([, y]) => y).map(([k, y]) => `<b>${esc(k)}:</b> ${esc(y)}`).join(' · ') : esc(x)}</li>`).join('')}</ul>`;
  if (v && typeof v === 'object') return Object.entries(v).filter(([, y]) => y != null && y !== '').map(([k, y]) => `<div><b>${esc(k)}:</b> ${Array.isArray(y) ? esc(y.join(', ')) : esc(y)}</div>`).join('');
  const t = String(v); return /^https?:\/\//.test(t) ? `<a href="${esc(t)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t);
}
function htmlFichaHackeada(f) {
  if (!f) return '';
  const tem = respostasDaFicha(f), R = f.respostas || {};
  const bloco = ([k, rot]) => `<div class="resposta-ficha"><div class="pergunta-ficha">${esc(rot)}</div><div class="valor-ficha">${valorDaResposta(R[k].valor)}</div>${R[k].fonte ? `<div class="fonte-ficha">Fonte: ${esc(R[k].fonte)}</div>` : ''}</div>`;
  const vitrine = tem.filter(([k]) => ['promessa', 'problema', 'preco'].includes(k)), resto = tem.filter(x => !vitrine.includes(x));
  const faltam = PERGUNTAS_DA_FICHA.length - tem.length;
  return `<div class="ficha-hackeada"><div class="topo-ficha">${icone('magnifying-glass')}<span>Ficha hackeada do produto</span><b>${tem.length} de ${PERGUNTAS_DA_FICHA.length} respostas</b></div>
    ${vitrine.map(bloco).join('')}
    ${resto.length ? `<wa-details class="ficha-completa"><span slot="summary">Ver a ficha completa · mais ${resto.length} respostas (bônus, garantia, provas, estratégia…)</span>${resto.map(bloco).join('')}${faltam ? `<div class="fonte-ficha">${faltam} perguntas sem resposta no material salvo.</div>` : ''}</wa-details>` : ''}</div>`;
}
function fichaDaOferta(oferta, ordem, negocio, preco, etapas) {
  const caminhos = D.escadas.filter(c => c.etapas.some(id => oferta.etapas.includes(id)));
  const htmlEtapa = e => {
    const p = e.promessa || {}, pr = precoDa(e);
    return `<div class="etapa-da-oferta"><div class="rotulo">${icone(tipoDa(e).icone)}${esc(tipoDa(e).rotulo)}${pr ? ` · ${esc(pr.valor)}` : ''}${e.status === 'inferido' ? ' · deduzida' : ''}</div>
      <div class="tabela-promessa"><div class="chave">Promete</div><div>${esc(p.promete || '—')}</div><div class="chave">Pede em troca</div><div>${esc(p.emTroca || '—')}</div><div class="chave">Entrega</div><div>${esc(p.entrega || '—')}</div></div>
      <div class="lista-leva-para">${botaoVerNoFunil(e.id, 'Ver no funil')}</div></div>`;
  };
  const htmlCaminho = c => `<wa-details class="caminho-na-ficha" appearance="outlined"><span slot="summary">${esc(c.titulo)}</span><ol class="passos-na-ficha">${c.etapas.filter(id => ETAPA[id]).map(id => {
    const e = ETAPA[id], p = e.promessa || {}, pr = precoDa(e), aqui = oferta.etapas.includes(id);
    return `<li${aqui ? ' class="aqui"' : ''}><b>${esc(e.nome)}</b>${pr ? ` <span class="preco-no-passo">${esc(pr.valor)}</span>` : ''}${aqui ? ' <span class="quieto">(este degrau)</span>' : ''}<br><span class="quieto">Promete:</span> ${esc(p.promete || '—')}<br><span class="quieto">Pede em troca:</span> ${esc(p.emTroca || '—')}${quebraDa(e) ? `<br><span class="quebra-no-passo">${icone('triangle-exclamation')} ${esc(quebraDa(e))}</span>` : ''}</li>`;
  }).join('')}</ol></wa-details>`;
  return {
    icone: 'arrow-trend-up', tipo: `Degrau ${ordem}`, titulo: oferta.nome,
    selos: seloNeutro(negocio) + seloNeutro(`Degrau ${ordem}`),
    secoes: [
      fichaDoProduto(oferta.etapas, oferta.nome) ? { html: htmlFichaHackeada(fichaDoProduto(oferta.etapas, oferta.nome)) } : null,
      { rotulo: 'Preço', icone: 'tag', html: `<div class="preco-grande${preco.tipo === 'lacuna' ? ' vazio' : ''}">${esc(preco.valor)}</div>${preco.origem.map(o => `<div class="texto quieto">${esc(o)}</div>`).join('')}` },
      ...etapas.filter(quebraDa).map(e => ({ html: `<wa-callout variant="danger">${icone('triangle-exclamation', '', 'icon')}<b>Quebrado.</b> ${esc(quebraDa(e))}</wa-callout>` })),
      { rotulo: `Etapas deste degrau (${etapas.length})`, icone: 'filter', html: etapas.map(htmlEtapa).join('') },
      caminhos.length ? { rotulo: `Caminhos do lead que passam por aqui (${caminhos.length})`, icone: 'sitemap', html: caminhos.map(htmlCaminho).join('') } : null,
    ],
  };
}
function regiaoEscada() {
  const precosTodos = R.escadaDeValor.flatMap(es => es.degraus.flat()).map(precoDaOferta).filter(p => p.tipo === 'preco').flatMap(p => p.valor.split(' ou '));
  const ordenados = precosTodos.sort((a, b) => valorDoPreco(a) - valorDoPreco(b));
  const r = criarRegiao('escada', 'Ofertas do caso', 'Escada de valor', 'Um degrau por oferta, na ordem em que o lead sobe. Clique num degrau para ver a ficha hackeada do produto, o preço e a promessa. Embaixo, os caminhos do lead: clique num passo para vê-lo no funil.',
    false, { chave: [[R.escadaDeValor.length, 'escadas'], [ordenados.length ? `${ordenados[0]} → ${ordenados[ordenados.length - 1]}` : '—', '']] });
  r.classList.add('legivel');
  const escadas = R.escadaDeValor.map(es => {
    const negocio = D.faixas[es.faixa].titulo;
    const todas = es.degraus.flat().flatMap(o => o.etapas);
    const funis = R.funis.filter(f => f.etapas.some(id => todas.includes(id))).map(f => f.numero);
    const degraus = es.degraus.map((ofertas, i) => {
      const precos = ofertas.map(precoDaOferta);
      const cartoes = ofertas.map((of, k) => {
        const etapas = of.etapas.map(id => ETAPA[id]).filter(Boolean), preco = precos[k];
        const avisos = etapas.filter(quebraDa).map(e => seloDeExcecao(e.forma === 'checkout' ? 'Checkout quebrado' : 'Quebrado', true)).join('')
          + (etapas.length && etapas.every(e => e.status === 'inferido') ? seloDeExcecao('Etapa deduzida') : '');
        const ficha = registrarFicha(fichaDaOferta(of, i + 1, negocio, preco, etapas));
        return `<button class="botao-cartao botao-degrau" data-ficha="${ficha}" data-marca-id="degrau-${esc(es.faixa)}-${esc(i + 1)}-${esc(k + 1)}" aria-label="${esc(`${negocio}, degrau ${i + 1}: ${of.nome}, ${preco.valor}. Enter abre a ficha.`)}"><wa-card class="cartao-degrau ${preco.tipo}" appearance="outlined">
          <span class="nome-degrau" data-marca-id="nome-${esc(es.faixa)}-${esc(i + 1)}-${esc(k + 1)}">${esc(of.nome)}</span><span class="preco-degrau ${preco.tipo}" data-marca-id="preco-${esc(es.faixa)}-${esc(i + 1)}-${esc(k + 1)}">${esc(preco.valor)}</span>${seloFichaHackeada(fichaDoProduto(of.etapas, of.nome))}${avisos ? `<span class="avisos-degrau">${avisos}</span>` : ''}</wa-card></button>`;
      }).join('');
      const lacuna = precos.every(p => p.tipo === 'lacuna');
      return `<div class="degrau-escada${lacuna ? ' lacuna' : ''}"><div class="ofertas-degrau">${cartoes}</div>
        <div class="espelho-degrau" style="--ordem:${i + 1}" aria-hidden="true"><span class="numero-degrau">${i + 1}</span>${ofertas.length > 1 ? `<span class="nota-degrau">${ofertas.length} portas no mesmo degrau</span>` : ''}</div></div>`;
    }).join('');
    /* caminhos do lead deste negocio: cada passo leva a etapa no funil */
    const faixaDoCaminho = c => { const id = c.etapas.find(x => ETAPA[x]); const f = id && R.funis.find(f => f.etapas.includes(id)); return f ? f.faixa : ''; };
    const caminhos = D.escadas.filter(c => faixaDoCaminho(c) === es.faixa).map(c => {
      const ids = c.etapas.filter(id => ETAPA[id]);
      return `<section class="caminho-escada"><h4 class="titulo-caminho">${esc(c.titulo)}</h4>${htmlLinhaDoTempo(ids.map((id, k) => {
        const e = ETAPA[id], pr = precoDa(e), p = e.promessa || {};
        return { alerta: !!quebraDa(e), numero: k + 1, html: `<button class="botao-cartao botao-marco" data-ir-para="${esc(id)}" aria-label="${esc(`Passo ${k + 1}: ${e.nome}. Enter mostra no funil.`)}"><span class="titulo-marco">${esc(e.nome)}${pr ? ` <span class="preco-no-passo">· ${esc(pr.valor)}</span>` : ''}</span><span class="detalhe-marco"><span class="quieto">Promete:</span> ${esc(p.promete || '—')}</span></button>` };
      }), 'caminho')}</section>`;
    }).join('');
    return `<section class="escada-valor" aria-label="${esc(negocio)}"><h3 class="titulo-escada">${esc(negocio)}</h3><p class="frase-escada" data-marca-id="frase-escada-${esc(es.faixa)}">Funis ${funis.join(' e ')} · ${esc(es.frase)}</p><div class="degraus-escada">${degraus}</div>${caminhos ? `<div class="caminhos-escada"><h3 class="subtitulo-legivel">Caminhos do lead<small>clique num passo para vê-lo no funil</small></h3><div class="fila-caminhos">${caminhos}</div></div>` : ''}</section>`;
  }).join('');
  r.conteudo.insertAdjacentHTML('beforeend', `<div class="escadas-lado-a-lado">${escadas}</div><p class="legenda-escada">${icone('circle-info')}<span>A altura é a ordem do degrau (1, 2, 3), não o preço. Tracejado: preço não visto.</span></p>`);
  return r;
}

/* ---------- O CASO EM NUMEROS: cartoes de numero (wa-card), cada um contado nos dados ---------- */
function regiaoNumeros() {
  const A = X.anuncios;
  const paradosDeCriativo = X.criativos.reduce((s, c) => s + (c.anuncios - c.ativos), 0);
  const criativosParados = X.criativos.filter(c => !c.ativos).length;
  const semCriativo = A.parados - paradosDeCriativo;
  /* so as partes positivas (com dados parciais a conta pode dar zero ou negativa) */
  const partesDosParados = [criativosParados > 0 && paradosDeCriativo > 0 ? `${paradosDeCriativo} de ${criativosParados} criativos` : '', semCriativo > 0 ? `${semCriativo} sem snapshot` : ''].filter(Boolean);
  const detalheDosParados = partesDosParados.length ? ` (${partesDosParados.join(' + ')})` : '';
  const quebras = R.funis.flatMap(f => f.etapas).map(id => ETAPA[id]).filter(e => e && quebraDa(e));
  const nPrints = ((D.identidade.chips || []).find(c => /prints/.test(c)) || '').replace(/\D/g, '');
  const escolhidos = Object.values(X.prints).reduce((s, l) => s + l.length, 0);
  const etapas = R.funis.flatMap(f => f.etapas).filter(id => ETAPA[id]).length;
  const repetidas = Object.keys(R.vslDuplicada).length;
  const r = criarRegiao('numeros', 'Resumo do caso', 'O caso em números', 'Contados nos dados do caso. Vermelho só no que está quebrado.',
    false, { chave: [[A.total, 'anúncios'], [quebras.length, quebras.length === 1 ? 'quebra' : 'quebras', true]] });
  r.classList.add('legivel');
  const cartao = (iconeNome, rotulo, valor, detalhe, alerta, destino) => {
    const conteudo = `<wa-card class="cartao-numero${alerta ? ' alerta' : ''}" appearance="outlined"><span class="rotulo-numero">${icone(iconeNome)}${esc(rotulo)}</span><span class="valor-numero">${esc(valor)}</span><span class="detalhe-numero">${detalhe}</span></wa-card>`;
    return destino ? `<button class="botao-cartao" data-ir-regiao="${esc(destino)}" aria-label="${esc(`${rotulo}: ${valor}. Enter leva ao bloco.`)}">${conteudo}</button>` : `<div class="botao-cartao">${conteudo}</div>`;
  };
  r.conteudo.insertAdjacentHTML('beforeend', `<div class="grade-numeros-caso">
    ${cartao('bullhorn', 'Anúncios lidos', A.total, `<b>${A.ativos}</b> no ar · <b>${A.parados}</b> parados${detalheDosParados}`, false, 'criativos')}
    ${cartao('triangle-exclamation', 'Quebras técnicas', quebras.length, 'checkout ou página fora do ar; a lista está no Diagnóstico', quebras.length > 0, 'diagnostico')}
    ${cartao('door-open', 'Portas de entrada', X.portas.length, 'cada uma seguida até o fim', false, 'portas')}
    ${cartao('filter', 'Etapas mapeadas', etapas, `em ${R.funis.length} funis e ${Object.keys(D.faixas).length} negócios`, false, 'funis')}
    ${cartao('circle-play', 'VSLs baixadas', X.vsls.length, `${repetidas} repetida${repetidas === 1 ? '' : 's'} · empilhadas no bloco VSLs`, false, 'vsls')}
    ${cartao('image', 'Prints', nPrints || escolhidos, `${escolhidos} escolhidos pelo caso`, false, 'prints')}
  </div>`);
  return r;
}

/* ---------- CRIATIVOS: duas faixas, "No ar" e "Parados". Andam devagar e param no mouse/foco;
   com "reduzir movimento" ligado, param e mostram todos os criativos de uma vez. ---------- */
const MOVIMENTO_REDUZIDO = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const CRIATIVOS_NA_JANELA_DA_FAIXA = 5;   /* largura da janela da faixa (quadro.css .janela-faixa: 5 cartoes) */
/* ---------- MAIS ESCALADO: calculado dos dados, vale para qualquer caso ----------
   Funil: o que recebe mais anuncios (destinos da Biblioteca de Anuncios que caem numa etapa dele).
   Criativo: "Mais escalado" = mais anuncios na historia; "Mais no ar hoje" = mais anuncios ativos agora. Empate: todos. */
function anunciosDoFunil(f) {
  const enderecos = f.etapas.map(id => ETAPA[id]).filter(Boolean).flatMap(e => [e.dominio, e.endereco]).filter(Boolean)
    .map(t => String(t).split(' ')[0].replace(/^https?:\/\//, '').replace(/\/$/, ''));
  return ((X.anuncios && X.anuncios.destinos) || []).filter(([url]) => enderecos.some(e => e && url.replace(/^https?:\/\//, '').replace(/\/$/, '') === e))
    .reduce((soma, [, n]) => soma + n, 0);
}
const SELO_ESCALADO = (texto) => `<wa-badge class="selo-escalado" variant="danger" appearance="accent" pill>${icone('bolt')}${esc(texto)}</wa-badge>`;
const MAIS_ESCALADOS = (() => {
  const porFunil = R.funis.map(f => [f.numero, anunciosDoFunil(f)]), maxF = Math.max(0, ...porFunil.map(x => x[1]));
  const maxTotal = Math.max(0, ...X.criativos.map(c => c.anuncios || 0)), maxAtivos = Math.max(0, ...X.criativos.map(c => c.ativos || 0));
  // data da leitura dos anuncios: o ultimo dia visto nos dados (o selo diz QUANDO, para nao envelhecer errado)
  const dataDaLeitura = X.criativos.map(c => c.fim).filter(Boolean).sort().pop() || '';
  return { funil: Object.fromEntries(porFunil.filter(x => maxF > 0 && x[1] === maxF)), maxTotal, maxAtivos, dataDaLeitura };
})();
const dataCompleta = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';
function selosDoCriativo(c) {
  /* sem "hoje": o selo leva a data da analise, que continua certa quando o quadro e aberto dias depois */
  return (MAIS_ESCALADOS.maxTotal && c.anuncios === MAIS_ESCALADOS.maxTotal ? SELO_ESCALADO(`Mais escalado · ${c.anuncios} anúncios${c.inicio && c.fim ? ` · ${data(c.inicio)} a ${dataCompleta(c.fim)}` : ''}`) : '')
    + (MAIS_ESCALADOS.maxAtivos && c.ativos === MAIS_ESCALADOS.maxAtivos ? SELO_ESCALADO(`Mais escalado${MAIS_ESCALADOS.dataDaLeitura ? ' em ' + dataCompleta(MAIS_ESCALADOS.dataDaLeitura) : ''} · ${c.ativos} no ar`) : '');
}
/* criativo sem midia guardada (video apagado ou nunca baixado): cartao COMPACTO, so com os dados salvos pela pesquisa
   (duracao, pagina, periodo, versoes, texto) e o aviso pequeno "vídeo não guardado". Nunca imagem quebrada. */
function tileCriativoSemMidia(c, copia) {
  const aviso = c.tipoSemMidia === 'imagem' ? 'imagem não guardada' : c.tipoSemMidia === 'video' ? 'vídeo não guardado' : 'mídia não guardada';
  const periodo = c.inicio ? (c.fim && c.fim !== c.inicio ? `${data(c.inicio)} a ${data(c.fim)}` : `desde ${data(c.inicio)}`) : '';
  const contagem = c.contagemVista ? `<b>${c.ativos || c.anuncios}</b> ${c.ativos ? 'no ar' : 'parados'}` : '';
  return `<wa-card class="tile tile-criativo sem-midia${copia ? ' copia' : ''}" appearance="outlined"${copia ? ' aria-hidden="true"' : ''}><div class="info"><div class="linha-topo"><span class="titulo-tile">Criativo ${esc(c.numero)}</span>${c.duracaoTexto ? `<span class="duracao">${esc(c.duracaoTexto)}</span>` : ''}</div>
    <span class="aviso-sem-midia">${icone(c.tipoSemMidia === 'imagem' ? 'image' : 'film', '', 'start')}${aviso}</span>
    ${selosDoCriativo(c) ? `<div class="selos-escalado">${selosDoCriativo(c)}</div>` : ''}
    ${c.gancho ? `<p class="gancho">“${esc(c.gancho)}”</p>` : ''}
    <div class="meta">${[contagem, periodo, c.pagina ? esc(c.pagina) : ''].filter(Boolean).join(' · ')}</div></div></wa-card>`;
}
function tileCriativo(c, indice, copia) {
  if (!c.midia) return tileCriativoSemMidia(c, copia);
  const it = itemCriativo(c);
  const midia = !it ? desenharMiniatura('anuncios', 'sem mídia salva')
    : copia
    ? `<div class="copia-midia" data-indice="${indice}"><img src="${endereco(it.mini)}" alt="" draggable="false" decoding="async"></div>`
    : htmlItem(it, true);
  return `<wa-card class="tile tile-criativo${copia ? ' copia' : ''}" appearance="outlined"${copia ? ' aria-hidden="true"' : ''}><div slot="media" class="midia">${midia}${selosDoCriativo(c) ? `<div class="selos-escalado">${selosDoCriativo(c)}</div>` : ''}</div><div class="info"><div class="linha-topo"><span class="titulo-tile">Criativo ${c.numero}</span>${c.midia && c.midia.tipo === 'video' ? `<span class="duracao">${duracao(c.video.segundos)}</span>` : ''}</div>
    <p class="gancho">“${esc(c.gancho)}”</p>
    <div class="meta"><b>${c.ativos || c.anuncios}</b> ${c.ativos ? 'no ar' : 'parados'}${c.inicio ? ` · ${data(c.inicio)} a ${data(c.fim)}` : ''}</div>
    ${copia || !c.transcricao ? '' : `<wa-button class="transcricao" size="s" variant="neutral" appearance="filled-outlined" data-transcricao="${attr(c.transcricao)}" data-titulo="${esc('Criativo ' + c.numero)}" data-gancho="${esc(c.gancho || '')}">${icone('file-lines', '', 'start')}Transcrição</wa-button>`}</div></wa-card>`;
}
function regiaoCriativos() {
  const A = X.anuncios;
  const noAr = X.criativos.filter(c => c.ativos > 0), parados = X.criativos.filter(c => !c.ativos);
  /* nenhum criativo com contagem (anuncios/ativos) na ficha: uma faixa so, neutra; sem contagem nao da para dizer "parado" */
  const semContagem = X.criativos.length > 0 && X.criativos.every(c => !c.contagemVista);
  const anunciosParados = parados.reduce((s, c) => s + c.anuncios, 0);
  /* "vídeos" so quando todos os criativos sao video; com imagens no meio, "criativos" */
  const soVideos = X.criativos.every(c => (c.midia && c.midia.tipo === 'video') || c.tipoSemMidia === 'video');
  const r = criarRegiao('criativos', 'Objetivo 2 · Anúncios', 'Criativos', `${A.total ? `${A.total} anúncios lidos na Biblioteca do Meta.` : 'Contagem de anúncios não vista na pesquisa.'} As faixas andam devagar e param quando o mouse passa; clique num vídeo para ver em tela cheia.`,
    false, { chave: [[X.criativos.length, soVideos ? 'vídeos' : 'criativos'], semContagem && !A.ativos ? ['contagem', 'não vista'] : [A.ativos, 'anúncios no ar']] });
  r.classList.add('legivel');
  let indice = 0;
  const faixa = (lista, titulo, resumo, sentido) => {
    /* posicao de cada criativo dentro da tela cheia: so os que tem midia entram nela */
    const indices = lista.map(c => (c.midia ? indice++ : -1));
    /* faixa com menos criativos do que cabem na janela (quadro.css: 5): fica parada, senao a copia aparece repetida ao lado */
    const parada = MOVIMENTO_REDUZIDO || lista.length < CRIATIVOS_NA_JANELA_DA_FAIXA;
    const originais = lista.map((c, k) => tileCriativo(c, indices[k], false)).join('');
    const copias = parada ? '' : lista.map((c, k) => tileCriativo(c, indices[k], true)).join('');
    return `<div class="faixa-criativos"><h3 class="subtitulo-legivel">${esc(titulo)}<small>${resumo}</small></h3>
      <div class="janela-faixa${parada ? ' parada' : ''}" style="--itens:${lista.length}"><div class="trilho-faixa ${sentido}"><div class="grupo-faixa">${originais}</div>${copias ? `<div class="grupo-faixa" aria-hidden="true">${copias}</div>` : ''}</div></div></div>`;
  };
  const antigos = A.criativosDoMaisAntigoAtivo;
  const notas = [];   /* cada nota so aparece quando a ficha traz o dado */
  if (A.maisAntigoAtivo && antigos.length) notas.push(htmlNota('insight', `Anúncio mais antigo ainda no ar: desde <b>${esc(data(A.maisAntigoAtivo))}</b> (${antigos.length > 1 ? 'criativos' : 'criativo'} ${esc(antigos.join(' e '))}, para ${esc(A.destinoDoMaisAntigoAtivo.join(', '))}). O primeiro anúncio da página é de ${esc(data(A.maisAntigo))}.`, 'tabela dos ' + A.total + ' anúncios', 'Anúncio mais antigo'));
  if (A.textos.length) notas.push(htmlNota('insight', `<b>${esc(A.textos[0][0])} de ${esc(A.total)}</b> anúncios usam o mesmo texto: “${esc(A.textos[0][1].replace(/\.\.\.$/, '…'))}”`, 'tabela dos anúncios', 'Texto que mais roda'));
  if (A.destinos.length) notas.push(htmlNota('insight', A.destinos.map(([d, n]) => `<b>${esc(n)}</b> → ${esc(d.replace('https://', ''))}`).join('<br>'), 'tabela dos anúncios', 'Para onde os anúncios levam'));
  r.conteudo.insertAdjacentHTML('beforeend', linhaComNotas(`<wa-lightbox class="galeria-criativos" label="${esc(rotuloDoCaso('criativos', 'galeria', 'Criativos de anúncio'))}">
    ${semContagem ? faixa(X.criativos, 'Criativos', `${X.criativos.length} criativos · contagem não vista`, 'para-esquerda') : ''}
    ${!semContagem && noAr.length ? faixa(noAr, 'No ar', `${noAr.length} criativos · ${A.ativos} anúncios ativos`, 'para-esquerda') : ''}
    ${!semContagem && parados.length ? faixa(parados, 'Parados', `${parados.length} criativos · ${anunciosParados} anúncios${A.parados - anunciosParados > 0 ? ` (+ ${A.parados - anunciosParados} sem snapshot)` : ''}`, 'para-direita') : ''}</wa-lightbox>`, notas));
  return r;
}

/* ---------- VSLs: as repetidas (mesmo video) e as variantes A/B ficam EMPILHADAS; a aba de baixo traz a outra para a frente ---------- */
function gruposDeVsls() {
  const grupos = [], usado = new Set();
  X.vsls.forEach(v => {
    if (usado.has(v.arquivo)) return;
    const grupo = [v]; usado.add(v.arquivo);
    const dup = R.vslDuplicada[v.arquivo] || Object.keys(R.vslDuplicada).find(k => R.vslDuplicada[k] === v.arquivo);
    if (dup && vslPorArquivo[dup] && !usado.has(dup)) { grupo.push(vslPorArquivo[dup]); usado.add(dup); grupo.tipo = 'Mesmo vídeo em 2 contas'; }
    const ab = v.rotulo.match(/^(.*)\s+variante\s+[A-Z]$/i);
    if (ab) X.vsls.filter(o => !usado.has(o.arquivo) && o.rotulo.startsWith(ab[1]) && /variante\s+[A-Z]$/i.test(o.rotulo)).forEach(o => { grupo.push(o); usado.add(o.arquivo); grupo.tipo = `Variante A/B · ${grupo.length} versões`; });
    grupos.push(grupo);
  });
  return grupos;
}
function tileVsl(v, frente) {
  const etapa = ETAPA[R.marcaDaVsl[v.arquivo]];
  const marca = etapa && etapa.player && etapa.player.pontoDoBotaoEmPorcento;
  return `<wa-card class="tile tile-vsl${frente ? '' : ' escondida'}" appearance="outlined" data-vsl="${attr(v.arquivo)}"><div slot="media" class="midia">${htmlItem(itemVsl(v), true)}</div><div class="info"><div class="linha-topo"><span class="titulo-tile">${esc(v.rotulo)}</span><span class="duracao">${esc(v.duracao)}</span></div>
    <div class="barra-video">${marca ? `<i style="--ponto:${marca}%"></i>` : ''}</div>
    <div class="legenda-video"><span>${marca ? esc(etapa.player.rotuloDoBotao) : 'sem marca de tempo nos dados'}</span></div>
    <p class="gancho">“${esc(v.gancho)}”</p>
    <div class="meta">${esc(v.oque)} · ${esc(v.origem)}</div>
    <wa-button class="transcricao" size="s" variant="neutral" appearance="filled-outlined" data-transcricao="${attr(v.transcricao)}" data-titulo="${esc(v.rotulo || 'VSL')}">${icone('file-lines', '', 'start')}Transcrição</wa-button></div></wa-card>`;
}
function regiaoVsls() {
  const grupos = gruposDeVsls();
  const pilhas = grupos.filter(g => g.length > 1).length;
  const r = criarRegiao('vsls', 'Objetivo 5 · VSLs', 'VSLs baixadas', 'Cada vídeo abre em tela cheia e toca ali mesmo. O traço na linha do vídeo é o momento em que o botão de compra aparece. Vídeos repetidos e variantes A/B ficam empilhados: a aba de baixo traz o outro para a frente.',
    false, { chave: [[X.vsls.length, 'vídeos'], [pilhas, pilhas === 1 ? 'pilha' : 'pilhas']] });
  r.classList.add('legivel');
  const html = grupos.map(g => {
    if (g.length === 1) return `<div class="pilha-vsl">${tileVsl(g[0], true)}</div>`;
    return `<div class="pilha-vsl empilhada" data-pilha>${g.map((v, i) => tileVsl(v, i === 0)).join('')}
      <div class="abas-pilha" role="group" aria-label="${esc(g.tipo)}"><span class="tipo-pilha">${esc(g.tipo)}</span>${g.map((v, i) => `<wa-button class="aba-pilha" size="s" variant="${i === 0 ? 'brand' : 'neutral'}" appearance="${i === 0 ? 'accent' : 'filled-outlined'}" data-mostrar-vsl="${attr(v.arquivo)}" aria-pressed="${i === 0}" title="${attr(v.rotulo)}"><span class="nome-aba">${esc(v.rotulo)}</span><span class="duracao-aba">${esc(v.duracao)}</span></wa-button>`).join('')}</div></div>`;
  }).join('');
  const notas = [];
  const v1 = ETAPA[Object.values(R.marcaDaVsl)[0]];
  if (v1 && v1.player && v1.player.rotuloDoBotao) {
    /* rotulos.vsls.notaBotao: frase com {momento} e {porcento}; sem ela, a frase generica (com o nome da empresa, se houver) */
    const empresa = ROTULOS.empresa;
    const modelo = rotuloDoCaso('vsls', 'notaBotao', `Nas VSLs${empresa ? ' da ' + empresa : ''} o botão de compra fica escondido até {momento}, {porcento}% do vídeo.`);
    notas.push(htmlNota('insight', esc(modelo).replace('{momento}', `<b>${esc(v1.player.rotuloDoBotao.replace(/^botão libera\s*/, ''))}</b>`).replace('{porcento}', esc(String(v1.player.pontoDoBotaoEmPorcento).replace('.', ','))), 'player das VSLs', 'Botão travado'));
  }
  if (X.avisoVsls) notas.push(htmlNota('lacuna', esc(X.avisoVsls), 'seção VSLs do caso', 'Vídeos perdidos'));
  r.conteudo.insertAdjacentHTML('beforeend', linhaComNotas(`<wa-lightbox class="galeria galeria-vsls" label="VSLs baixadas">${html}</wa-lightbox>`, notas));
  return r;
}
/* troca o video da frente numa pilha (so muda o que se ve; nada e editado) */
function mostrarVslDaPilha(botao) {
  const pilha = botao.closest('[data-pilha]');
  const alvo = botao.dataset.mostrarVsl;
  pilha.querySelectorAll('.tile-vsl').forEach(t => t.classList.toggle('escondida', t.dataset.vsl !== alvo));
  pilha.querySelectorAll('.aba-pilha').forEach(b => { const ativa = b.dataset.mostrarVsl === alvo; b.variant = ativa ? 'brand' : 'neutral'; b.appearance = ativa ? 'accent' : 'filled-outlined'; b.setAttribute('aria-pressed', String(ativa)); });
}

function htmlFitaDePrints(lista, rotulo, sequencia) {
  /* no quadro: titulo do print e a legenda curta embaixo; na tela cheia, os dois juntos */
  const seta = `<span class="seta-sequencia">${icone('arrow-right')}</span>`;
  return `<wa-lightbox label="${esc(rotulo)}"><div class="fita-prints">${lista.map((p, i) => {
    const it = itemPrint(p.arquivo, p.titulo + (p.legenda ? ' · ' + p.legenda : ''));
    return `${sequencia && i ? seta : ''}<div class="print${/desktop|computador/.test(p.arquivo + p.titulo) ? ' largo' : ''}"><div class="moldura">${htmlItem(it, true)}</div><div class="legenda"><b>${esc(p.titulo)}</b>${p.legenda ? `<span>${esc(p.legenda)}</span>` : ''}</div></div>`;
  }).join('')}</div></wa-lightbox>`;
}
function regiaoPrints() {
  const total = Object.values(X.prints).reduce((s, l) => s + l.length, 0);
  const grupos = R.gruposDePrints.filter(g => (X.prints[g.chave] || []).length);
  const capturados = ((D.identidade.chips || []).find(c => /prints/.test(c)) || '').replace(/\D/g, '');
  const r = criarRegiao('prints', 'Objetivo 7 · Infiltração com prints', 'Quiz e páginas, tela por tela', `Escolhidos pelo caso${capturados ? ` entre os ${capturados} capturados` : ''}. Cada fila é uma galeria: clique e use as setas.`,
    false, { chave: [[total, 'prints'], [grupos.length, 'filas']] });
  r.classList.add('legivel');
  const html = grupos.map(g => `<div class="grupo-prints"><h3>${esc(g.titulo)}<small>${X.prints[g.chave].length} prints${g.sequencia ? ' · na ordem do lead' : ''}</small></h3>${htmlFitaDePrints(X.prints[g.chave], g.titulo, g.sequencia)}</div>`).join('');
  const notas = [];
  if (X.aberturas.quiz) notas.push(htmlNota('insight', esc(X.aberturas.quiz.replace(/\s*\d+ prints no total.*$/, '')), 'seção Quiz do caso', 'Como o quiz fecha'));
  if (X.aberturas.aula) notas.push(htmlNota('insight', esc(X.aberturas.aula), 'seção Aula e consultoria do caso', 'Depois da compra'));
  r.conteudo.insertAdjacentHTML('beforeend', linhaComNotas(`<div class="grupos-prints">${html}</div>`, notas));
  return r;
}

/* em que negocio (faixa A ou B) cai uma etapa: pelo funil que a contem */
const faixaDaEtapa = id => { const f = R.funis.find(f => f.etapas.includes(id)); return f ? f.faixa : ''; };
function regiaoPortas() {
  const excecoes = X.portas.filter(([, , , estado]) => estado.replace(/^CONFIRMADO\s*/, '').trim()).length;
  const r = criarRegiao('portas', 'Objetivo 4 · Portas de entrada', 'Portas de entrada', 'Separadas por negócio. Cada cartão diz onde a porta termina; só a exceção ganha selo. Clique para ver o caminho inteiro.',
    false, { chave: [[X.portas.length, 'portas'], [excecoes, excecoes === 1 ? 'com exceção' : 'com exceção']] });
  r.classList.add('legivel');
  const grupos = Object.keys(D.faixas).map(fx => {
    const lista = X.portas.filter(([n]) => faixaDaEtapa(R.etapaDaPorta[n]) === fx);
    if (!lista.length) return '';
    return `<div class="grupo-legivel"><h3 class="subtitulo-legivel">${esc(D.faixas[fx].titulo)}<small>${lista.length} portas</small></h3><div class="fila-cartoes grade-3">${lista.map(([n, porta, destino, estado]) => {
      const fim = destino.split(' → ').pop();
      const excecao = estado.replace(/^CONFIRMADO\s*/, '').replace(/^\((.*)\)$/, '$1').trim();
      const alvo = R.etapaDaPorta[n];
      const ficha = registrarFicha({ icone: 'door-open', tipo: 'Porta de entrada ' + n, titulo: porta, selos: seloNeutro(estado),
        secoes: [secaoDeTexto('Caminho inteiro', 'sitemap', destino), alvo ? { rotulo: 'No funil', icone: 'filter', html: `<div class="lista-leva-para">${botaoVerNoFunil(alvo, 'Onde a porta entra')}</div>` } : null] });
      return `<button class="botao-cartao" data-ficha="${ficha}" aria-label="${esc(`Porta ${n}: ${porta}. Termina em ${fim}. Enter abre a ficha.`)}"><wa-card class="cartao-legivel" appearance="outlined">
        <span class="numero-legivel">${esc(n)}</span><span class="titulo-legivel">${esc(porta)}</span><span class="texto-legivel quieto">${esc(destino)}</span>${excecao ? `<span class="avisos-degrau">${excecao.split(' · ').map(x => seloDeExcecao(x, /mort|quebr/i.test(x))).join('')}</span>` : ''}</wa-card></button>`;
    }).join('')}</div></div>`;
  }).join('');
  r.conteudo.insertAdjacentHTML('beforeend', `<div class="grupos-legiveis">${grupos}</div>`);
  return r;
}

/* ---------- LINHA DO TEMPO VERTICAL (cadencia e caminhos da escada): bola numerada (ou de alerta) e,
   entre uma bola e a proxima, um traco com ponta de seta. O traco nasce DENTRO da coluna da bola,
   por isso fica sempre no centro dela, qualquer que seja o tamanho do texto ao lado. ---------- */
function htmlLinhaDoTempo(passos, classe) {
  let n = 0;
  return `<ol class="linha-tempo vertical${classe ? ' ' + classe : ''}">${passos.map((p, i) => {
    if (!p.alerta) n++;
    const bola = p.alerta
      ? `<wa-badge class="bola" variant="danger" appearance="accent" pill>${icone('triangle-exclamation')}</wa-badge>`
      : `<wa-badge class="bola" variant="neutral" appearance="filled-outlined" pill>${p.numero || n}</wa-badge>`;
    return `<li class="marco${p.alerta ? ' problema' : ''}"><span class="coluna-bola">${bola}${i < passos.length - 1 ? '<span class="trilho-marco" aria-hidden="true"></span>' : ''}</span><div class="corpo-marco">${p.html}</div></li>`;
  }).join('')}</ol>`;
}

function regiaoCadencia() {
  const problemas = X.cadencia.filter(([q, t]) => /^problema/i.test(t) || /^problema/i.test(q)).length;
  const r = criarRegiao('cadencia', 'Objetivo 4 · Cadência', 'Cadência do funil pago', 'O que acontece com o lead, em que ordem e quando. Lê-se de cima para baixo; o marco vermelho é um problema.',
    false, { chave: [[X.cadencia.length - problemas, 'passos'], [problemas, problemas === 1 ? 'problema' : 'problemas', true]] });
  r.classList.add('legivel');
  let passo = 0;
  const passos = X.cadencia.map(([quando, titulo, texto]) => {
    const problema = /^problema/i.test(titulo) || /^problema/i.test(quando);
    if (!problema) passo++;
    const inferido = /\[INFERIDO[^\]]*\]/i.test(quando);
    const quandoLimpo = quando.replace(/\s*\[INFERIDO[^\]]*\]/i, '');
    const ficha = registrarFicha({ icone: 'calendar-days', tipo: problema ? 'Problema de cadência' : `Passo ${passo} · ${quandoLimpo}`, titulo, selos: inferido ? seloNeutro(quando.match(/\[(INFERIDO[^\]]*)\]/i)[1].toLowerCase()) : '',
      secoes: [secaoDeTexto('O que acontece', 'circle-info', texto)] });
    return { alerta: problema, html: `<button class="botao-cartao botao-marco" data-ficha="${ficha}" aria-label="${esc(`${problema ? 'Problema' : 'Passo ' + passo}: ${quandoLimpo}, ${titulo}. Enter abre o detalhe.`)}"><span class="quando">${esc(problema ? 'Problema' : quandoLimpo)}</span><span class="titulo-marco">${esc(titulo)}</span>${texto ? `<span class="detalhe-marco">${esc(texto)}</span>` : ''}${inferido ? `<span class="avisos-degrau">${seloDeExcecao('inferido')}</span>` : ''}</button>` };
  });
  r.conteudo.insertAdjacentHTML('beforeend', htmlLinhaDoTempo(passos, 'cadencia'));
  return r;
}

function regiaoEventos() {
  const quebrados = X.eventos.filter(([, , , m]) => /quebrad|mort/i.test(m)).length;
  const r = criarRegiao('eventos', 'Objetivo 4 · Eventos', 'Eventos e vendedores', 'Eventos ao vivo que empurram a oferta de alto valor, e as páginas de cada um. Clique num evento para ver como ele vende.',
    false, { chave: [[X.eventos.length, 'eventos'], [quebrados, 'com checkout quebrado', true]] });
  r.classList.add('legivel');
  const cartoes = `<div class="fila-cartoes grade-3">${X.eventos.map(([evento, datas, preco, mecanica]) => {
    const quebrado = /quebrad|mort/i.test(mecanica);
    const ficha = registrarFicha({ icone: 'video', tipo: 'Evento', titulo: evento, selos: seloNeutro(datas), secoes: [{ rotulo: 'Preço', icone: 'tag', html: `<div class="preco-grande">${esc(preco)}</div>` }, secaoDeTexto('Como vende', 'bolt', mecanica)] });
    return `<button class="botao-cartao" data-ficha="${ficha}" aria-label="${esc(`${evento}: ${preco}. Enter abre a ficha.`)}"><wa-card class="cartao-legivel" appearance="outlined"><span class="titulo-legivel">${esc(evento)}</span><span class="preco-legivel">${esc(preco)}</span>${datas && datas !== '—' ? `<span class="texto-legivel quieto">${esc(datas)}</span>` : ''}${mecanica && !(quebrado && /^checkouts? quebrados?$/i.test(mecanica.trim())) ? `<span class="detalhe-cartao">${esc(mecanica)}</span>` : ''}${quebrado ? `<span class="avisos-degrau">${seloDeExcecao('Checkouts quebrados', true)}</span>` : ''}</wa-card></button>`;
  }).join('')}</div>`;
  const prints = (X.prints.eventos || []).length ? `<div class="grupo-prints"><h3>Páginas dos eventos<small>${X.prints.eventos.length} prints</small></h3>${htmlFitaDePrints(X.prints.eventos, 'Páginas dos eventos')}</div>` : '';
  r.conteudo.insertAdjacentHTML('beforeend', `<div class="grupos-legiveis">${cartoes}${prints}</div>`);
  return r;
}

function regiaoQuem() {
  const r = criarRegiao('quem', 'Objetivo 4 · Quem está por trás', 'Quem está por trás', 'Donos da audiência, da venda e das ferramentas. Clique para ver o detalhe.',
    false, { chave: [[X.quem.length, 'papéis']] });
  r.classList.add('legivel');
  r.conteudo.insertAdjacentHTML('beforeend', `<div class="fila-cartoes grade-2">${X.quem.map(([papel, nome, detalhe]) => {
    const ficha = registrarFicha({ icone: 'user-tie', tipo: papel, titulo: nome, secoes: [secaoDeTexto('O que a pesquisa viu', 'circle-info', detalhe)] });
    return `<button class="botao-cartao" data-ficha="${ficha}" aria-label="${esc(`${papel}: ${nome}. Enter abre o detalhe.`)}"><wa-card class="cartao-legivel" appearance="outlined"><span class="texto-legivel quieto">${esc(papel)}</span><span class="titulo-legivel grande">${esc(nome)}</span>${detalhe ? `<span class="detalhe-cartao">${esc(detalhe)}</span>` : ''}</wa-card></button>`;
  }).join('')}</div>`);
  return r;
}

/* ---------- DIAGNOSTICO = LISTA DE ALERTAS: as quebras do caminho primeiro (clicar leva a etapa no funil),
   depois os pontos fracos; o que e forte fica numa coluna calma (e o normal). ---------- */
function regiaoDiagnostico() {
  const quebras = R.funis.flatMap(f => f.etapas.map(id => ({ id, f }))).filter(({ id }) => ETAPA[id] && quebraDa(ETAPA[id]));
  /* sem "promessa" nos fracos: o painel nao faz analise de promessa nem de copy */
  const fracos = X.diagnostico.fracos.itens.filter(t => !/\bprome(te|ssa)/i.test(t));
  const r = criarRegiao('diagnostico', 'Diagnóstico do caso', 'O que está quebrado', 'As exceções primeiro: o que está tecnicamente quebrado (clique para ir até a etapa no funil) e os pontos fracos. O que é forte fica ao lado, em tom calmo.',
    false, { chave: [[quebras.length, quebras.length === 1 ? 'quebra' : 'quebras', true], [fracos.length, 'pontos fracos']] });
  r.classList.add('legivel');
  const alertaQuebra = ({ id, f }) => {
    const e = ETAPA[id], texto = quebraDa(e).replace(/^\[INFERIDO\]\s*/, '');
    return `<button class="botao-cartao" data-ir-para="${esc(id)}" aria-label="${esc(`Quebrado em ${e.nome}: ${manchete(texto)}. Enter leva à etapa no funil.`)}"><wa-callout class="item-diagnostico alerta" variant="danger">${icone('triangle-exclamation', '', 'icon')}<span class="titulo-legivel">${esc(e.nome)}</span><span class="texto-legivel">${esc(texto)}</span><span class="texto-legivel quieto">Funil ${f.numero} · ${esc(FASES[ORDEM_DA_FASE[classificarFases(f.etapas.filter(x => ETAPA[x]))[id]]].nome)} · ver no funil</span></wa-callout></button>`;
  };
  const itemTexto = (tipo, texto, variante) => {
    const t = TIPOS_DE_NOTA[tipo];
    const ficha = registrarFicha({ icone: t.icone, tipo: t.rotulo, titulo: manchete(texto), secoes: [secaoDeTexto('Texto do diagnóstico', 'quote-left', texto)] });
    return `<button class="botao-cartao" data-ficha="${ficha}" aria-label="${esc(t.rotulo + ': ' + manchete(texto) + '. Enter abre o texto inteiro.')}"><wa-callout class="item-diagnostico${variante === 'danger' ? ' alerta' : ''}" variant="${variante}">${icone(t.icone, '', 'icon')}<span class="texto-legivel">${esc(texto)}</span></wa-callout></button>`;
  };
  const coluna = (titulo, n, itens, alerta) => `<div class="coluna-diagnostico"><h3 class="subtitulo-legivel${alerta ? ' alerta' : ''}">${alerta ? icone('triangle-exclamation') : ''}${esc(titulo)}<small>${n}</small></h3><div class="lista-diagnostico">${itens}</div></div>`;
  /* sem coluna "Modelavel": o painel nao sugere copiar nada */
  const calmo = [['fortes', 'forte']].map(([chave, tipo]) => {
    const c = X.diagnostico[chave];
    return `<div class="grupo-calmo"><h3 class="subtitulo-legivel">${esc(c.titulo.replace(/\s*\(.*\)$/, ''))}<small>${c.itens.length}</small></h3><div class="lista-diagnostico">${c.itens.map(tx => itemTexto(tipo, tx, 'neutral')).join('')}</div></div>`;
  }).join('');
  r.conteudo.insertAdjacentHTML('beforeend', `<div class="colunas-diagnostico">
    ${coluna('Quebras técnicas', quebras.length, quebras.map(alertaQuebra).join(''), true)}
    ${coluna(X.diagnostico.fracos.titulo.replace(/\s*\(.*\)$/, ''), fracos.length, fracos.map(tx => itemTexto('fraco', tx, 'danger')).join(''), true)}
    <div class="coluna-diagnostico calma">${calmo}</div></div>`);
  return r;
}

/* ---------- PONTAS DO CASO: casos descobertos DENTRO desta investigacao (vivem dentro do quadro, nao como casos separados) ---------- */
const PONTAS = PONTAS_DO_CASO;
/* os arquivos de cada ponta partem da pasta dela (pontas.json: "pasta", relativa a pasta do caso, ex.: "../outra-pasta") */
const pastaDaPonta = p => (p.pasta ? String(p.pasta).replace(/\/+$/, '') + '/' : '');
/* nomeDaPastaDaPonta (adaptador.js): so o nome da pasta, para dizer de onde veio o texto sem o "../" */
function regiaoPontas() {
  const grupos = [...new Set(PONTAS.map(p => p.grupo))];
  const r = criarRegiao('pontas', 'Descobertos nesta investigação', rotuloDoCaso('pontas', 'titulo', 'Pontas descobertas no caso'), rotuloDoCaso('pontas', 'texto', 'Pessoas e empresas que apareceram ao hackear este funil. Cada uma foi investigada à parte; clique para ver o que foi achado, os prints e o mapa do funil.'), !PONTAS.length,
    { chave: grupos.map(g => [PONTAS.filter(p => p.grupo === g).length, g.toLowerCase()]) });
  r.classList.add('legivel');
  r.conteudo.insertAdjacentHTML('beforeend', grupos.map(g => `<section class="grupo-pontas"><h3 class="subtitulo-legivel">${esc(g)}</h3><div class="grade-pontas">${PONTAS.map((p, i) => [p, i]).filter(([p]) => p.grupo === g).map(([p, i]) => {
    const numeros = [p.totalPrints ? `${p.totalPrints} prints` : '', p.videos ? `${p.videos} vídeos` : '', p.mapa ? 'mapa do funil' : ''].filter(Boolean), achados = p.achados || [];
    return `<button class="botao-cartao botao-ponta" data-ponta="${i}" aria-label="${esc(p.nome + '. Enter abre o que foi achado.')}"><wa-card class="cartao-ponta" appearance="outlined">
      <div class="foto-ponta">${(p.prints || [])[0] ? `<img src="${attr(endereco(BASE + pastaDaPonta(p) + p.prints[0]))}" alt="" decoding="async">` : icone(g.startsWith('Depoimentos') ? 'quote-left' : 'user-tie')}</div>
      <div class="texto-ponta"><span class="titulo-legivel">${esc(p.nome)}</span><span class="papel-ponta">${esc(p.papel)}</span>
      <span class="numeros-ponta">${numeros.length ? esc(numeros.join(' · ')) : 'só o registro da busca'}</span>${achados[0] ? `<span class="achado-ponta">${esc(achados[0])}</span>` : ''}</div></wa-card></button>`;
  }).join('')}</div></section>`).join(''));
  return r;
}
function textoEmBlocos(texto) {   /* markdown simples -> titulos, listas e paragrafos (para ler na gaveta lateral) */
  let html = '', lista = false;
  texto.split('\n').forEach(l => {
    const t = l.trim();
    if (/^[-*] /.test(t)) { if (!lista) { html += '<ul class="lista-ficha">'; lista = true; } html += `<li>${esc(t.slice(2).replace(/\*\*/g, ''))}</li>`; return; }
    if (lista) { html += '</ul>'; lista = false; }
    if (!t || /^\|?[-: |]+\|?$/.test(t)) return;
    if (/^#{1,6} /.test(t)) html += `<h4 class="pergunta-ficha titulo-md">${esc(t.replace(/^#+ /, ''))}</h4>`;
    else html += `<p>${esc(t.replace(/\*\*/g, '').replace(/^\|\s*|\s*\|$/g, '').replace(/\s*\|\s*/g, ' · '))}</p>`;
  });
  return html + (lista ? '</ul>' : '');
}
/* textos embutidos pelo montador (transcricoes, mapas, registros): nada e buscado fora do arquivo (abre com dois cliques) */
const TEXTO_NAO_ENCONTRADO = 'Texto não encontrado no material salvo.';
function textoEmbutido(...chaves) {
  for (const c of chaves) if (c && typeof TEXTOS[c] === 'string') return TEXTOS[c];
  return null;
}
function abrirPonta(i) {
  const p = PONTAS[i]; if (!p) return;
  const achados = p.achados || [], prints = p.prints || [];
  document.getElementById('gaveta-tipo').innerHTML = icone('user-tie') + `<span>${esc(p.grupo)}</span>`;
  const conteudo = document.getElementById('gaveta-conteudo');
  const topo = `<h2 id="gaveta-titulo">${esc(p.nome)}</h2><p class="texto quieto">${esc(p.papel)}</p>`
    + (achados.length ? `<wa-divider></wa-divider><div class="secao-gaveta"><div class="rotulo">${icone('magnifying-glass')}O que foi achado</div><ul class="lista-ficha">${achados.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : '')
    + (prints.length ? `<wa-divider></wa-divider><div class="secao-gaveta"><div class="rotulo">${icone('image')}Prints (${p.totalPrints || prints.length})</div>${miniaturasDaFicha(prints, pastaDaPonta(p))}</div>` : '');
  gaveta.label = p.nome; gaveta.open = true;
  const arquivo = p.mapa || p.estado; if (!arquivo) { conteudo.innerHTML = topo; return; }
  const texto = textoEmbutido(pastaDaPonta(p) + arquivo, arquivo);
  conteudo.innerHTML = topo + `<wa-divider></wa-divider><div class="secao-gaveta"><div class="rotulo">${icone('file-lines')}${p.mapa ? 'Mapa do funil' : 'Registro da busca'}</div>${texto == null
    ? `<p class="texto">${TEXTO_NAO_ENCONTRADO}</p>` : `<div class="texto-transcricao texto-md">${textoEmBlocos(texto)}</div>`}<p class="fonte-ficha">Arquivo: ${esc(nomeDaPastaDaPonta(p) + arquivo)}</p></div>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-ponta]'); if (b) { ev.preventDefault(); abrirPonta(+b.dataset.ponta); } });
function regiaoConcorrentes() {
  const C = X.concorrentes;
  const vazia = !C.lista.length;
  const r = criarRegiao('concorrentes', 'Objetivo 3 · Concorrentes', 'Concorrentes', vazia ? 'Ainda não pesquisado.' : [C.titulo ? C.titulo + '.' : '', rotuloDoCaso('concorrentes', 'texto', '')].filter(Boolean).join(' '), vazia,
    { chave: [[C.lista.length, 'do mesmo ângulo'], ['escala', 'não medida']] });
  r.classList.add('legivel');
  if (vazia) { r.conteudo.insertAdjacentHTML('beforeend', `<wa-callout class="estado-vazio" variant="neutral">${icone('circle-question', '', 'icon')}<b>Ainda não pesquisado</b> Nenhum concorrente foi levantado para este caso.</wa-callout>`); return r; }
  const dominio = d => /\.(com|br)/.test(d) ? d.split(/[\s/]/)[0] : d;
  const notas = [htmlNota('lacuna', `A pesquisa de concorrentes do nicho (Objetivo 3) ${C.nichoTemDados ? 'tem dados próprios.' : 'foi iniciada e pausada sem dados salvos.'} Desta lista só se sabe o nome e o destino do anúncio: a escala de cada um não foi medida.`, rotuloDoCaso('concorrentes', 'fonteDaNota', C.fonte || 'concorrentes do caso'), 'Escala não medida')];
  const cartoes = C.lista.map(([quem, destino]) => {
    const ficha = registrarFicha({ icone: 'users', tipo: 'Concorrente', titulo: quem, secoes: [secaoDeTexto('Para onde o anúncio leva', 'link', destino), secaoDeTexto('Fonte', 'circle-info', C.fonte)] });
    return `<button class="botao-cartao" data-ficha="${ficha}" aria-label="${esc(quem + '. Enter abre a ficha.')}"><wa-card class="cartao-legivel" appearance="outlined"><span class="titulo-legivel">${esc(quem.replace(/\s*\(.*\)$/, ''))}</span><span class="texto-legivel quieto">${esc(dominio(destino))}</span></wa-card></button>`;
  }).join('');
  r.conteudo.insertAdjacentHTML('beforeend', linhaComNotas(`<div class="fila-cartoes grade-2">${cartoes}</div>`, notas));
  return r;
}

function regiaoEscalados() {
  const E = X.escalados;
  const lista = E.lista.filter(x => x.anuncios != null).sort((a, b) => b.anuncios - a.anuncios);
  const r = criarRegiao('escalados', rotuloDoCaso('escalados', 'sobretitulo', 'Investigação do caso'), 'Mais escalados no mesmo motor', rotuloDoCaso('escalados', 'texto', 'Páginas que anunciam para o mesmo funil, pela contagem da Biblioteca de Anúncios. Barra clara = anúncios ativos. Clique numa linha para ver o destino.'), !lista.length,
    { chave: lista.length ? [[lista.length, 'páginas'], [lista[0].anuncios, 'no topo']] : [] });
  r.classList.add('legivel');
  if (!lista.length) { r.conteudo.insertAdjacentHTML('beforeend', `<wa-callout class="estado-vazio" variant="neutral">${icone('circle-question', '', 'icon')}<b>Ainda não pesquisado</b></wa-callout>`); return r; }
  const max = Math.max(...lista.map(x => x.anuncios), 1);
  const barras = `<div class="barras">${lista.map(x => {
    const ficha = registrarFicha({ icone: 'bolt', tipo: 'Página que anuncia', titulo: x.quem, selos: seloNeutro(x.estado), secoes: [secaoDeTexto('Anúncios', 'bullhorn', x.textoAnuncios), secaoDeTexto('Destino', 'link', x.destino), x.detalhe ? secaoDeTexto('Quem é', 'user-tie', x.detalhe) : null] });
    return `<button class="botao-cartao barra-linha" data-ficha="${ficha}" aria-label="${esc(`${x.quem}: ${x.anuncios} anúncios${x.ativos ? `, ${x.ativos} ativos` : ''}. Enter abre a ficha.`)}"><span class="quem">${esc(x.quem)}${x.detalhe || x.estado ? `<small>${esc(x.detalhe || x.estado)}</small>` : ''}</span><span class="barra-trilho">${x.ativos ? `<span class="ativos" style="--largura:${x.ativos / max * 100}%"></span>` : ''}<span class="total" style="--largura:${(x.anuncios - (x.ativos || 0)) / max * 100}%"></span></span><span class="valor">${x.anuncios}</span></button>`;
  }).join('')}</div>
    <div class="legenda-barras"><span><i class="ativos"></i>Ativos</span><span><i></i>Parados ou sem dado</span></div>`;
  const notas = [];
  const fonteEscalados = rotuloDoCaso('escalados', 'fonte', 'investigação do caso');
  /* nota "duas contagens": so quando o caso diz de quem (rotulos.contagemDuplaDe = nome da pagina, como aparece na lista) */
  const dupla = ROTULOS.contagemDuplaDe && lista.find(x => x.quem === ROTULOS.contagemDuplaDe);
  /* rotulos.escalados.quemNaContagemDupla ("o Fulano") e .fonteDaContagemDupla: como o caso chama a pagina e a fonte da nota */
  if (dupla && dupla.anuncios !== X.anuncios.total) notas.push(htmlNota('lacuna', `Duas contagens para ${esc(rotuloDoCaso('escalados', 'quemNaContagemDupla', dupla.quem))}: <b>${esc(dupla.anuncios)}</b> anúncios (${esc(dupla.ativos || 0)} ativos) na ${esc(fonteEscalados)} e <b>${esc(X.anuncios.total)}</b> (${esc(X.anuncios.ativos)} ativos) na leitura completa do caso. A diferença vem do dia e do jeito de contar.`, rotuloDoCaso('escalados', 'fonteDaContagemDupla', `${fonteEscalados} × anúncios do caso`), 'Contagens diferentes'));
  if (E.limite) notas.push(htmlNota('lacuna', esc(E.limite.split('. ')[0] + '.'), fonteEscalados, 'Quem paga'));
  r.conteudo.insertAdjacentHTML('beforeend', linhaComNotas(barras, notas));
  return r;
}

/* =====================================================================
   3. A IA ARRUMA O MOSAICO (bento): o roteiro diz quais blocos dividem cada linha (e quais se empilham numa coluna);
      o programa mede cada bloco e calcula tudo: cada linha estica ate a largura da maior, as colunas dividem a sobra
      na proporcao da largura de cada uma, e os blocos de uma linha ficam da mesma altura. Nada se sobrepoe.
   ===================================================================== */
const regioes = [];
const ESPACO_MOSAICO = 56, ESCALA_MAXIMA_DO_TITULO = 2.2;
async function arrumarRegioes() {
  const fabricas = { numeros: regiaoNumeros, funis: montarRegiaoDosFunis, escada: regiaoEscada, criativos: regiaoCriativos, vsls: regiaoVsls, prints: regiaoPrints, portas: regiaoPortas,
    cadencia: regiaoCadencia, eventos: regiaoEventos, pontas: regiaoPontas, quem: regiaoQuem, diagnostico: regiaoDiagnostico, concorrentes: regiaoConcorrentes, escalados: regiaoEscalados };
  /* regiao sem dados nao aparece (e o menu so mostra as regioes que existem) */
  const temDados = {
    funis: () => R.funis.some(f => (f.etapas || []).some(id => ETAPA[id])),
    escada: () => R.escadaDeValor.length > 0,
    criativos: () => X.criativos.length > 0,
    vsls: () => X.vsls.length > 0,
    prints: () => R.gruposDePrints.some(g => (X.prints[g.chave] || []).length),
    portas: () => X.portas.length > 0, cadencia: () => X.cadencia.length > 0, eventos: () => X.eventos.length > 0, quem: () => X.quem.length > 0,
    diagnostico: () => X.diagnostico.fracos.itens.length > 0 || X.diagnostico.fortes.itens.length > 0 || R.funis.some(f => (f.etapas || []).some(id => ETAPA[id] && quebraDa(ETAPA[id]))),
    concorrentes: () => X.concorrentes.lista.length > 0,
    escalados: () => X.escalados.lista.some(x => x.anuncios != null),
    pontas: () => PONTAS.length > 0,
    numeros: () => X.anuncios.total > 0 || R.funis.length > 0 || X.portas.length > 0 || X.vsls.length > 0,
  };
  const linhas = R.mosaico.map(linha => linha.map(col => [].concat(col).filter(k => fabricas[k] && (!temDados[k] || temDados[k]())))).map(l => l.filter(c => c.length)).filter(l => l.length);
  for (const chave of linhas.flat(2)) {
    const reg = await fabricas[chave]();
    reg.style.visibility = 'hidden';
    if (!reg.isConnected) mundo.appendChild(reg);
    regioes.push({ chave, el: reg });
  }
  const porChave = {}; regioes.forEach(r => { porChave[r.chave] = r; });
  // espera a Web Awesome desenhar as miniaturas, botoes e selos antes de medir (senao o bloco sai menor do que e)
  await esperarComponentes(mundo);
  // pilhas de VSL: a pilha guarda a altura do maior video dela (trocar o da frente nunca muda o tamanho do bloco)
  mundo.querySelectorAll('[data-pilha]').forEach(p => {
    const tiles = [...p.querySelectorAll('.tile-vsl')];
    const alturas = tiles.map(t => { const tinha = t.classList.contains('escondida'); t.classList.remove('escondida'); const h = t.offsetHeight; if (tinha) t.classList.add('escondida'); return h; });
    p.style.setProperty('--altura-frente', Math.max(...alturas) + 'px');
  });
  // o bloco que continua de longe (funis): o titulo cresce POR CIMA de um espaco reservado aqui
  ['funis'].forEach(k => {
    if (!porChave[k]) return;
    porChave[k].el.classList.add('fica-de-longe');
    const cab = porChave[k].el.querySelector('.cabeca-titulo'), p = porChave[k].el.querySelector('.titulo-regiao p');
    const ja = p ? p.offsetHeight + parseFloat(getComputedStyle(p).marginTop) : 0;   // a descricao some de longe: o espaco dela conta
    cab.closest('.titulo-regiao').style.marginBottom = `calc(var(--wa-space-2xl) + ${Math.max(0, Math.ceil(cab.offsetHeight * (ESCALA_MAXIMA_DO_TITULO - 1) - ja))}px)`;
  });
  regioes.forEach(r => { r.w = Math.ceil(r.el.offsetWidth); r.h = Math.ceil(r.el.offsetHeight); });
  // largura do mosaico = a maior linha natural
  const larguraNatural = l => l.reduce((s, col) => s + Math.max(...col.map(k => porChave[k].w)), 0) + ESPACO_MOSAICO * (l.length - 1);
  const W = Math.max(...linhas.map(larguraNatural));
  let y = 0;
  linhas.forEach(l => {
    const largCol = l.map(col => Math.max(...col.map(k => porChave[k].w)));
    const sobra = W - larguraNatural(l), soma = largCol.reduce((a, b) => a + b, 0);
    let x = 0;
    const alturaCol = l.map(col => col.reduce((s, k) => s + porChave[k].h, 0) + ESPACO_MOSAICO * (col.length - 1));
    const H = Math.max(...alturaCol);
    l.forEach((col, i) => {
      const w = i === l.length - 1 ? W - x : Math.round(largCol[i] + sobra * largCol[i] / soma);
      let yy = y;
      const sobraV = H - alturaCol[i];
      col.forEach((k, j) => {
        const r = porChave[k];
        const h = r.h + (j === col.length - 1 ? sobraV : 0);   // o ultimo da coluna estica ate o fim da linha
        r.x = x; r.y = yy; r.w = w; r.h = h;
        r.el.style.left = x + 'px'; r.el.style.top = yy + 'px'; r.el.style.width = w + 'px'; r.el.style.height = h + 'px';
        r.el.style.visibility = '';
        yy += h + ESPACO_MOSAICO;
      });
      x += w + ESPACO_MOSAICO;
    });
    y += H + ESPACO_MOSAICO;
  });
  // titulo + numero-chave crescem juntos ate caber no bloco (teto harmonico: o mesmo para todos os blocos).
  // Nos blocos (menos os funis) o conteudo ja aparece a partir de 18%: o titulo so cresce dentro do espaco que a
  // descricao dele deixa livre (ela some abaixo de 70%), para nunca cobrir o conteudo de baixo.
  regioes.forEach(r => {
    const cab = r.el.querySelector('.cabeca-titulo');
    if (!cab) return;
    const folga = ESCALA_MAXIMA_DO_TITULO;
    const cabeW = (r.w - 2 * cab.offsetLeft) / Math.max(1, cab.offsetWidth), cabeH = (r.h - 2 * cab.offsetTop) / Math.max(1, cab.offsetHeight);
    let teto = Math.min(folga, cabeW, cabeH);
    if (r.chave !== 'funis') {
      const cabecaDoBloco = cab.closest('.titulo-regiao');
      const espacoLivre = cabecaDoBloco.offsetHeight + parseFloat(getComputedStyle(cabecaDoBloco).marginBottom) * 0.6;
      teto = Math.min(teto, espacoLivre / Math.max(1, cab.offsetHeight));
    }
    cab.style.setProperty('--escala-longe', Math.max(1, teto).toFixed(2));
  });
  // placa de longe (abaixo de 15%): a maior letra em que titulo + numero-chave cabem inteiros no bloco, quebrando linha
  regioes.forEach(r => {
    const placa = r.el.querySelector('.placa-de-longe');
    if (!placa || r.chave === 'funis') return;
    placa.classList.add('medindo-placa');
    const cabe = tamanho => { placa.style.fontSize = tamanho + 'px'; return placa.scrollHeight <= placa.clientHeight + 1 && placa.scrollWidth <= placa.clientWidth + 1; };
    let menor = 20, maior = 1600;
    for (let i = 0; i < 16; i++) { const meio = (menor + maior) / 2; if (cabe(meio)) menor = meio; else maior = meio; }
    placa.style.fontSize = '';
    placa.classList.remove('medindo-placa');
    r.maximoPlaca = Math.floor(menor);
  });
  /* DOIS tamanhos de titulo de longe, nao um por bloco: os blocos grandes usam o menor maximo entre eles, os pequenos
     o menor entre os pequenos. Assim titulos do mesmo tipo tem o mesmo tamanho e o tamanho diz a importancia. */
  const comPlaca = regioes.filter(r => r.maximoPlaca);
  const teto = Math.max(...comPlaca.map(r => r.maximoPlaca));
  const grandes = comPlaca.filter(r => r.maximoPlaca >= teto * 0.6), pequenos = comPlaca.filter(r => r.maximoPlaca < teto * 0.6);
  const tamanhoDe = lista => Math.min(...lista.map(r => r.maximoPlaca));
  grandes.forEach(r => r.el.querySelector('.placa-de-longe').style.setProperty('--maximo-placa', tamanhoDe(grandes) + 'px'));
  pequenos.forEach(r => r.el.querySelector('.placa-de-longe').style.setProperty('--maximo-placa', tamanhoDe(pequenos) + 'px'));
  // enquadramentos: primeiro cada funil, depois os blocos na ordem do mosaico
  const f = porChave.funis;
  if (f && f.el.subquadros) {
    const rm = f.el.getBoundingClientRect(), rp = f.el.palco.getBoundingClientRect();
    const dx = f.x + (rp.left - rm.left) / estado.zoom, dy = f.y + (rp.top - rm.top) / estado.zoom;
    f.el.subquadros.forEach(s => quadros.push({ chave: 'funis', nome: s.nome, caixa: { x: dx + s.x - 40, y: dy + s.y - 20, w: s.w + 80, h: s.h + 60 } }));
    f.fases = f.el.blocosDeFase.map(b => Object.assign({}, b, { x: b.x + dx, y: b.y + dy }));
    Object.values(nosDoQuadro).forEach(n => { if (n.local) { n.x += dx; n.y += dy; n.local = false; } });
  }
  regioes.forEach(r => { if (r.chave !== 'funis') quadros.push({ chave: r.chave, nome: r.el.titulo, caixa: { x: r.x - 40, y: r.y - 40, w: r.w + 80, h: r.h + 80 } }); });
}

/* =====================================================================
   4. PARTE FIXA: cabecalho, menu lateral, resposta desta pesquisa
   ===================================================================== */
const pagina = document.querySelector('wa-page');
const menuLateral = document.getElementById('menu-lateral');
/* estado de cada item do menu: "Novo" = a pesquisa mais recente do caso (pela hora registrada no _estado.md);
   "Pesquisado" = feita antes; "Não pesquisado" = iniciada e pausada ou nunca feita */
function estadoDoItem(item) {
  const p = X.pesquisas.find(q => q.objetivo === item.objetivo);
  if (!p || !p.feita) return { chave: 'nao-pesquisado', texto: 'Não pesquisado', data: p && p.data, nota: p && p.nota };
  const maisNova = X.pesquisas.filter(q => q.feita && q.quando).sort((a, b) => b.quando.localeCompare(a.quando))[0];
  return maisNova && maisNova.objetivo === p.objetivo ? { chave: 'novo', texto: 'Novo', data: p.data } : { chave: 'pesquisado', texto: 'Pesquisado', data: p.data };
}
function montarMenuLateral() {
  let grupoAtual = '', html = '';
  R.menu.forEach(item => {
    if (!regioes.some(r => r.chave === item.regiao)) return;
    if (item.grupo !== grupoAtual) {
      if (grupoAtual) html += '<wa-divider class="divisoria-menu"></wa-divider>';
      html += `<div class="grupo-menu rotulo">${esc(item.grupo)}</div>`;
      grupoAtual = item.grupo;
    }
    const st = estadoDoItem(item);
    /* etiqueta curta (nunca corta o nome): NOVO ou FALTA; o texto inteiro fica na dica */
    const selo = `<wa-badge class="estado-item" variant="${st.chave === 'novo' ? 'brand' : 'neutral'}" appearance="${st.chave === 'novo' ? 'accent' : 'outlined'}" pill>${st.chave === 'novo' ? 'Novo' : 'Falta'}</wa-badge>`;
    const id = 'item-menu-' + item.regiao;
    html += `<wa-button id="${id}" class="item-menu ${st.chave}" variant="neutral" appearance="plain" data-regiao="${item.regiao}">
      ${icone(item.icone, '', 'start')}
      <span class="nome-item">${esc(item.nome)}</span>${st.chave === 'pesquisado' ? '' : `<span slot="end" class="selo-excecao">${selo}</span>`}</wa-button>
      <wa-tooltip for="${id}" placement="right" class="dica-menu"${st.chave === 'nao-pesquisado' ? '' : ' disabled'} data-sempre="${st.chave === 'nao-pesquisado' ? '1' : ''}">${esc(item.nome)} · ${esc(st.texto)}${st.nota ? ' (' + esc(st.nota) + ')' : ''}</wa-tooltip>`;
  });
  menuLateral.innerHTML = html;
  menuLateral.addEventListener('click', e => {
    const b = e.target.closest('[data-regiao]');
    if (!b) return;
    irParaRegiao(b.dataset.regiao);
    if (pagina.view === 'mobile' || pagina.getAttribute('view') === 'mobile') pagina.hideNavigation && pagina.hideNavigation();
  });
}
/* ---------- MODO DOCK: o menu embaixo, como o Dock da Apple / a barra do Miro ----------
   E o unico menu do quadro. Um botao por regiao, com icone e nome curto; nome completo num balao ao passar o mouse;
   o icone cresce e os vizinhos crescem um pouco (efeito do Dock); pontinho embaixo do item ativo. */
/* nome curto escrito em cada botao do dock; o nome completo fica no balao */
const NOME_CURTO_DO_DOCK = { funis: 'Funil', escada: 'Escada', portas: 'Portas', cadencia: 'Cadência', eventos: 'Eventos', quem: 'Quem', criativos: 'Anúncios',
  vsls: 'VSLs', prints: 'Infiltração', diagnostico: 'Diagnóstico', concorrentes: 'Concorrentes', escalados: 'Escalados', pontas: 'Pontas', numeros: 'Números' };
function montarDock() {
  const area = document.getElementById('area-do-quadro'); if (!area || document.querySelector('.dock')) return;
  let grupo = '', html = '';
  R.menu.forEach(item => {
    if (!regioes.some(r => r.chave === item.regiao)) return;
    if (grupo && item.grupo !== grupo) html += '<span class="separador-dock" aria-hidden="true"></span>';
    grupo = item.grupo;
    const st = estadoDoItem(item);
    const curto = NOME_CURTO_DO_DOCK[item.regiao] || item.nome;
    html += `<button class="item-dock ${st.chave}" data-regiao="${item.regiao}" data-dica="${esc(item.nome)}" aria-label="${esc(item.nome)}">${icone(item.icone)}<span class="nome-dock">${esc(curto)}</span>${st.chave === 'novo' ? '<i class="ponto-novo" aria-hidden="true"></i>' : ''}</button>`;
  });
  area.insertAdjacentHTML('beforeend', `<nav class="dock" aria-label="Regiões do caso"><div class="itens-dock">${html}</div></nav>`);
  document.querySelector('.dock').addEventListener('click', e => { const b = e.target.closest('[data-regiao]'); if (b) irParaRegiao(b.dataset.regiao); });
  ligarDicaDoDock(area);
}
/* abaixo de 1280px o dock rola de lado e corta tudo o que sai dele; entao o balao com o nome completo (o ::after do botao fica desligado
   la, ver quadro.css) vira UM elemento solto na area do quadro, fora do dock, que acompanha o botao com o mouse ou o teclado */
function ligarDicaDoDock(area) {
  const dock = area.querySelector('.dock');
  const dica = document.createElement('div');
  dica.className = 'dica-do-dock'; dica.setAttribute('aria-hidden', 'true');
  area.appendChild(dica);
  const esconder = () => { dica.classList.remove('visivel'); };
  const mostrar = (botao) => {
    if (!botao || innerWidth >= 1280) return esconder();
    dica.textContent = botao.dataset.dica;
    const a = area.getBoundingClientRect(), r = botao.getBoundingClientRect(), largura = dica.offsetWidth;
    const esquerda = Math.min(Math.max(r.left + r.width / 2 - a.left - largura / 2, 8), Math.max(8, a.width - largura - 8));
    dica.style.left = esquerda + 'px';
    dica.style.top = (r.top - a.top - dica.offsetHeight - 8) + 'px';
    dica.classList.add('visivel');
  };
  /* toque nao tem "passar o mouse": o balao nao aparece por toque, e o foco que o toque deixa no botao (compativel com o mouse antigo) nao o reabre;
     so o teclado (:focus-visible) o mostra por foco */
  dock.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') mostrar(e.target.closest('.item-dock')); });
  dock.addEventListener('pointerleave', esconder);
  dock.addEventListener('pointerup', e => { if (e.pointerType === 'touch') esconder(); });
  dock.addEventListener('pointercancel', esconder);
  dock.addEventListener('click', esconder);
  dock.addEventListener('focusin', e => { const b = e.target.closest('.item-dock'); if (b && b.matches(':focus-visible')) mostrar(b); });
  dock.addEventListener('focusout', esconder);
  dock.addEventListener('scroll', esconder);
  document.addEventListener('quadro:esconder-dica-do-dock', esconder);
}
/* dock centralizado na tela; so se fosse cobrir o cartao do mapa, desliza para a esquerda o minimo (12px de folga, nunca a menos de 8px da borda) */
function posicionarDock() {
  const dock = document.querySelector('.dock'), mapa = document.querySelector('wa-card.minimapa');
  if (!dock || !document.documentElement.classList.contains('modo-dock')) return;
  dock.style.transform = 'translateX(-50%)';
  /* telas menores que 1280px: o dock fica centrado e o cartao do mapa sobe para ficar ACIMA dele (a altura do dock vai para o CSS) */
  document.documentElement.style.setProperty('--altura-do-dock', dock.offsetHeight + 'px');
  if (!mapa || innerWidth < 1280) return;
  const a = dock.getBoundingClientRect(), b = mapa.getBoundingClientRect();
  const sobra = a.right - (b.left - 12);
  if (sobra > 0 && a.bottom > b.top) dock.style.transform = `translateX(calc(-50% - ${Math.min(sobra, Math.max(0, a.left - 8))}px))`;
}
addEventListener('resize', () => requestAnimationFrame(posicionarDock));
/* o dock e o unico menu; o html ja nasce com a classe modo-dock */
function ligarDock(ligar) {
  document.documentElement.classList.toggle('modo-dock', ligar);
  if (ligar) { montarDock(); requestAnimationFrame(posicionarDock); setTimeout(posicionarDock, 600); }
}
/* escolha explicita (#dock= no endereco): fica guardada como '1' ou '0' */
function guardarEscolha(chave, ligado) { try { localStorage.setItem(chave, ligado ? '1' : '0'); } catch (e) { /* sem memoria */ } }
function lerEscolha(chave) { try { return localStorage.getItem(chave); } catch (e) { return null; } }
function marcarItemAtivo(chave) {
  document.querySelectorAll('.item-dock').forEach(b => { const a = b.dataset.regiao === chave; b.classList.toggle('ativo', a); if (a) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  menuLateral.querySelectorAll('.item-menu').forEach(b => {
    const ativo = b.dataset.regiao === chave;
    b.classList.toggle('ativo', ativo);
    b.variant = ativo ? 'brand' : 'neutral'; b.appearance = ativo ? 'accent' : 'plain';   // ativo = vermelho cheio da marca, texto branco
    if (ativo) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
}
/* recolher o menu para so os icones: o nome continua para o leitor de tela e aparece na dica */
const botaoRecolher = document.getElementById('botao-recolher-menu');
function recolherMenu(recolher) {
  pagina.classList.toggle('menu-recolhido', recolher);
  botaoRecolher.setAttribute('aria-expanded', String(!recolher));
  botaoRecolher.querySelector('wa-icon').name = recolher ? 'chevron-right' : 'chevron-left';
  botaoRecolher.querySelector('.texto-recolher').textContent = recolher ? 'Abrir menu' : 'Recolher menu';
  document.getElementById('dica-recolher').disabled = !recolher;
  menuLateral.querySelectorAll('.dica-menu').forEach(t => { t.disabled = !recolher && !t.dataset.sempre; });
  try { localStorage.setItem('quadro-menu-recolhido', recolher ? '1' : ''); } catch (e) { /* sem memoria: tudo bem */ }
}
botaoRecolher.addEventListener('click', () => recolherMenu(!pagina.classList.contains('menu-recolhido')));

function preencherParteFixa() {
  // "Pessoa · Empresa": a pessoa em destaque, a empresa em segundo plano
  const [pessoa, ...resto] = R.titulo.split(' · ');
  const tituloDoCaso = document.getElementById('titulo-do-caso');
  tituloDoCaso.querySelector('.pessoa-do-caso').textContent = pessoa;
  /* "HACKEADO" (Covered By Your Grace), logo depois do nome: o momento de voz do painel */
  if (!tituloDoCaso.querySelector('.assinatura-hackeado')) tituloDoCaso.querySelector('.empresa-do-caso').insertAdjacentHTML('afterend', '<span class="assinatura-hackeado" aria-hidden="true">hackeado</span>');   /* nome + empresa juntos, HACKEADO depois */
  tituloDoCaso.querySelector('.empresa-do-caso').textContent = resto.join(' · ');
  tituloDoCaso.setAttribute('aria-label', 'Funil de ' + R.titulo);
  document.title = R.titulo + ' · Funnel Hacking';
  montarMenuLateral();

  // numeros lidos dos dados
  const etapasDosFunis = R.funis.flatMap(f => f.etapas).map(id => ETAPA[id]).filter(Boolean);
  const quebras = etapasDosFunis.filter(quebraDa);
  const prfaixa = faixa => R.funis.filter(f => f.faixa === faixa).flatMap(f => f.etapas).map(id => ETAPA[id]).filter(e => e && e.forma === 'checkout' && e.preco).map(e => e.preco);
  const todosPrecos = etapasDosFunis.map(precoDa).filter(Boolean).map(p => p.valor);
  const topo = todosPrecos.sort((a, b) => valorDoPreco(b) - valorDoPreco(a))[0];
  const nPrints = ((D.identidade.chips || []).find(c => /prints/.test(c)) || '').replace(/\D/g, '');
  const trocas = { precoEntrada: prfaixa(Object.keys(D.faixas)[0]).join(' ou '), precoTopo: topo, portas: X.portas.length, anuncios: X.anuncios.total, ativos: X.anuncios.ativos,
    vsls: X.vsls.length, prints: nPrints || '—', quebras: quebras.length, primeiraQuebra: quebras.length ? quebraDa(quebras[0]) : '' };
  const frases = R.resposta.map(f => `<p>${esc(f.replace(/\{(\w+)\}/g, (_, k) => trocas[k] != null ? trocas[k] : ''))}</p>`).join('');
  document.getElementById('miolo-resposta').innerHTML = `<div class="alvo">${esc(R.titulo)}</div><div class="sub">${esc(R.subtitulo)}</div>${frases}
      <wa-divider></wa-divider>
      <div class="grade-numeros">
        <div class="numero confirmado"><div class="valor">${X.portas.length}</div><div class="nome-numero">Portas de entrada</div></div>
        <div class="numero alerta"><div class="valor">${X.anuncios.ativos}<small> / ${X.anuncios.total}</small></div><div class="nome-numero">Anúncios no ar</div></div>
        <div class="numero preco"><div class="valor">${esc(topo)}</div><div class="nome-numero">Degrau mais caro visto</div></div>
        <div class="numero alerta"><div class="valor">${quebras.length}</div><div class="nome-numero">Quebras técnicas</div></div>
      </div>`;
}

/* =====================================================================
   5. VISTA: arrastar, zoom em 3 niveis, enquadrar regiao por regiao, minimapa
   ===================================================================== */
const ZOOM_TEXTO_DE_APOIO = 0.7;
const ZOOM_BLOCOS_INICIO = 0.15, ZOOM_BLOCOS_FIM = 0.18;   // blocos: placa de longe -> conteudo
const ZOOM_LONGE_INICIO = 0.185, ZOOM_LONGE_FIM = 0.215, ZOOM_PERTO_INICIO = 0.81, ZOOM_PERTO_FIM = 0.89, ZOOM_APOIO_INICIO = 0.66, ZOOM_APOIO_FIM = 0.74;
const varsAplicadas = {};   // abaixo disso as letras de apoio (menores que 16px no mundo) ficam escondidas
const estado = { x: 0, y: 0, zoom: 1 };
let limites = null, indiceDoQuadro = -1;
const painelResposta = document.getElementById('painel-resposta');
const cartaoMinimapa = document.querySelector('wa-card.minimapa');
function calcularLimites() {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  regioes.forEach(r => { minX = Math.min(minX, r.x); minY = Math.min(minY, r.y); maxX = Math.max(maxX, r.x + r.w); maxY = Math.max(maxY, r.y + r.h); });
  limites = { minX, minY, maxX, maxY, largura: maxX - minX, altura: maxY - minY };
}
function areaLivre() {
  // parte da tela que nao fica embaixo das pecas fixas: resposta (uma linha no alto a esquerda) e minimapa (embaixo a direita)
  const v = vista.getBoundingClientRect();
  const topo = Math.max(24, (painelResposta.open ? 0 : painelResposta.getBoundingClientRect().bottom - v.top) + 16);
  const direita = window.innerWidth > 1000 ? cartaoMinimapa.getBoundingClientRect().width + 40 : 24;
  const gavetaAberta = gaveta.open;
  return { x: 24, y: topo, w: vista.clientWidth - 24 - Math.max(direita, gavetaAberta ? gaveta.getBoundingClientRect().width || 480 : 0), h: vista.clientHeight - topo - 24 };
}
function nivelDoZoom(z) { return z < ZOOM_BLOCOS_LONGE ? 'longe' : z < ZOOM_LONGE ? 'medio' : z >= ZOOM_PERTO ? 'perto' : 'meio'; }
let ultimoNivel = '';
function aplicarVista(animar) {
  mundo.style.transition = animar ? 'transform .5s cubic-bezier(.2,.7,.2,1)' : 'none';
  mundo.style.transform = `translate(${estado.x}px,${estado.y}px) scale(${estado.zoom})`;
  mundo.style.setProperty('--zoom', estado.zoom.toFixed(3));
  /* troca GRADUAL entre os niveis (nada pula num limite):
     --s  escala dos textos e pilulas de longe: 1 ate 32%, depois cresce sem parar conforme afasta ((32%/zoom)^1,6;
          cada elemento tem o seu maximo) -> no limite o tamanho de longe e igual ao do meio;
     --t  FUNIS: cruzamento meio -> longe (cartao: miniatura -> nome grande; pilula: texto inteiro -> curto), de 34% a 30%;
     --t-blocos  BLOCOS: cruzamento conteudo -> placa de longe (titulo grande + numero-chave), de 18% a 15%
          (no CSS, dentro de cada bloco, --t passa a valer --t-blocos: as mesmas regras servem aos dois relogios);
     --tp cruzamento meio -> perto (cartao: numeros -> promessa), de 80% a 90%;
     --a  texto de apoio (legendas pequenas) aparece aos poucos de 66% a 74%. */
  const z = estado.zoom, entre = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const vars = { '--s': Math.max(1, Math.pow(ZOOM_LONGE / z, 1.6)).toFixed(3), '--t': (1 - entre(z, ZOOM_LONGE_INICIO, ZOOM_LONGE_FIM)).toFixed(3),
    '--t-blocos': (1 - entre(z, ZOOM_BLOCOS_INICIO, ZOOM_BLOCOS_FIM)).toFixed(3),
    '--tp': entre(z, ZOOM_PERTO_INICIO, ZOOM_PERTO_FIM).toFixed(3), '--a': entre(z, ZOOM_APOIO_INICIO, ZOOM_APOIO_FIM).toFixed(3) };
  for (const k in vars) if (varsAplicadas[k] !== vars[k]) { mundo.style.setProperty(k, vars[k]); varsAplicadas[k] = vars[k]; }
  mundo.classList.toggle('mostra-longe', vars['--t'] > 0);
  if (vars['--t'] > 0 && !nomesDeLongeAjustados) { nomesDeLongeAjustados = true; requestAnimationFrame(ajustarNomesDeLonge); }   /* so da para medir quando aparecem */
  mundo.classList.toggle('so-longe', vars['--t'] >= 1);
  mundo.classList.toggle('mostra-perto', vars['--tp'] > 0);
  mundo.classList.toggle('so-perto', vars['--tp'] >= 1);
  mundo.classList.toggle('mostra-longe-blocos', vars['--t-blocos'] > 0);
  mundo.classList.toggle('so-longe-blocos', vars['--t-blocos'] >= 1);
  /* GRADE DE PONTOS ADAPTATIVA (receita estudada em NVIDIA Elements, tldraw e React Flow):
     - o espaco entre pontos NA TELA fica sempre entre 16 e 32 px, em qualquer zoom;
     - duas grades sobrepostas: a fina (espaco s) e a grossa (2s); a fina aparece/some aos poucos (sem salto);
     - o ponto tem tamanho fixo na tela (definido no CSS) e quem desenha e o proprio navegador (leve). */
  const GRADE_MUNDO = 22, GRADE_MIN = 16, GRADE_MAX = 32;
  let passo = GRADE_MUNDO * estado.zoom;
  while (passo < GRADE_MIN) passo *= 2;
  while (passo >= GRADE_MAX) passo /= 2;
  const finos = Math.min(1, Math.max(0, (passo - GRADE_MIN) / (GRADE_MAX - GRADE_MIN)));
  vista.style.backgroundSize = `${passo}px ${passo}px, ${passo * 2}px ${passo * 2}px`;
  vista.style.backgroundPosition = `${estado.x}px ${estado.y}px, ${estado.x}px ${estado.y}px`;
  vista.style.setProperty('--pontos-finos', `${Math.round(finos * 100)}%`);
  const nivel = nivelDoZoom(estado.zoom);
  const textoNivel = { longe: 'de longe: só os títulos', medio: 'blocos abertos · funis de longe', perto: 'de perto: promessas' }[nivel]
    || (estado.zoom < ZOOM_TEXTO_DE_APOIO ? 'no meio: cartões' : 'no meio: cartões e detalhes');
  const valor = document.getElementById('valor-zoom');
  valor.innerHTML = `${Math.round(estado.zoom * 100)}%<small>${textoNivel}</small>`;
  if (nivel !== ultimoNivel) { valor.setAttribute('aria-label', `Zoom ${Math.round(estado.zoom * 100)}%, ${textoNivel}`); ultimoNivel = nivel; }
  atualizarMinimapa();
}
/* o zoom nunca PARA no meio de uma troca (onde as duas camadas aparecem meio transparentes):
   quando o movimento termina dentro de uma faixa de troca, ele assenta na borda mais perto */
function zoomAssentado(z) {
  for (const [a, b] of [[ZOOM_BLOCOS_INICIO, ZOOM_BLOCOS_FIM], [ZOOM_LONGE_INICIO, ZOOM_LONGE_FIM], [ZOOM_PERTO_INICIO, ZOOM_PERTO_FIM]]) if (z > a && z < b) return z - a < b - z ? a : b;
  return z;
}
function zoomEm(novo, px, py, animar) {
  novo = zoomAssentado(Math.min(2, Math.max(0.05, novo)));
  const mx = (px - estado.x) / estado.zoom, my = (py - estado.y) / estado.zoom;
  estado.zoom = novo; estado.x = px - mx * novo; estado.y = py - my * novo;
  aplicarVista(animar);
}
function enquadrar(caixa, animar, zoomMaximo, zoomMinimo) {
  const a = areaLivre();
  estado.zoom = Math.max(Math.min(a.w / caixa.w, a.h / caixa.h, zoomMaximo || 1), zoomMinimo || 0);
  const sobraX = a.w - caixa.w * estado.zoom, sobraY = a.h - caixa.h * estado.zoom;
  estado.x = a.x + Math.max(0, sobraX / 2) - caixa.x * estado.zoom;
  estado.y = a.y + Math.max(0, sobraY / 2) - caixa.y * estado.zoom;
  aplicarVista(animar);
}
/* funil: cabe inteiro (de longe ele foi feito para ser lido); regiao de material: nunca abaixo de 70% (todo o texto legivel) */
const enquadrarQuadro = (q, animar) => enquadrar(q.caixa, animar, 1, q.chave === 'funis' ? 0 : ZOOM_TEXTO_DE_APOIO);
function mostrarProximo() {
  const prox = quadros[(indiceDoQuadro + 1) % quadros.length];
  document.getElementById('proximo-quadro').innerHTML = prox ? `Próximo: <b>${esc(prox.nome)}</b> (${(indiceDoQuadro + 1) % quadros.length + 1} de ${quadros.length})` : '';
  marcarItemAtivo(indiceDoQuadro >= 0 ? quadros[indiceDoQuadro].chave : '');
}
function enquadrarProximo(animar) {
  // "Enquadrar tudo" percorre o quadro regiao por regiao (cada funil e um quadro), sempre legivel
  indiceDoQuadro = (indiceDoQuadro + 1) % quadros.length;
  enquadrarQuadro(quadros[indiceDoQuadro], animar);
  mostrarProximo();
}
function irParaRegiao(chave) {
  document.dispatchEvent(new Event('quadro:esconder-dica-do-dock'));
  const i = quadros.findIndex(q => q.chave === chave);
  if (i < 0) return;
  indiceDoQuadro = i; enquadrarQuadro(quadros[i], true); mostrarProximo();
}
function voltarAoInicio(animar) {
  if (!quadros.length) return;
  // inicio: comeco do Funil 1 a 55% (cartoes com miniatura e nome legivel); "Enquadrar tudo" mostra cada funil inteiro, de longe
  indiceDoQuadro = 0;
  // comeca no titulo do Funil 1 (o primeiro enquadramento), nao no alto do bloco
  const c = quadros[0].caixa;
  enquadrar({ x: c.x + 20, y: c.y, w: c.w, h: c.h }, animar, 0.55, 0.55);
  mostrarProximo();
}
function centralizarNo(id, zoom) {
  const n = nosDoQuadro[id];
  if (!n) return;
  const a = areaLivre();
  estado.zoom = zoom || Math.max(estado.zoom, 0.9);
  estado.x = a.x + a.w / 2 - (n.x + n.w / 2) * estado.zoom;
  estado.y = a.y + Math.min(a.h / 2, 60 + n.h * estado.zoom / 2) - (n.y + n.h / 2) * estado.zoom;
  aplicarVista(true);
}

/* minimapa (desenho, so para o mouse: pelo teclado o mesmo caminho e o menu lateral e as setas) */
const quadroMapa = document.getElementById('quadro-mapa'), janelaVista = document.getElementById('janela-vista');
let escalaMapa = 1; const origemMapa = { x: 0, y: 0 };
function montarMinimapa() {
  quadroMapa.querySelectorAll('.bloco').forEach(b => b.remove());
  const W = quadroMapa.clientWidth, H = quadroMapa.clientHeight, m = 6;
  if (!W || !H) return;   // mapa recolhido
  escalaMapa = Math.min((W - m * 2) / limites.largura, (H - m * 2) / limites.altura);
  origemMapa.x = (W - limites.largura * escalaMapa) / 2 - limites.minX * escalaMapa;
  origemMapa.y = (H - limites.altura * escalaMapa) / 2 - limites.minY * escalaMapa;
  const bloco = (x, y, w, h, classe) => { const b = document.createElement('div'); b.className = 'bloco ' + (classe || ''); b.style.cssText = `left:${origemMapa.x + x * escalaMapa}px;top:${origemMapa.y + y * escalaMapa}px;width:${Math.max(1.5, w * escalaMapa)}px;height:${Math.max(1.5, h * escalaMapa)}px`; quadroMapa.insertBefore(b, janelaVista); };
  regioes.forEach(r => { if (r.fases) r.fases.filter(f => f.par).forEach(f => bloco(f.x, f.y, f.w, f.h, 'fase')); });
  regioes.forEach(r => { if (r.chave !== 'funis') bloco(r.x, r.y, r.w, r.h, 'regiao'); });
  Object.values(nosDoQuadro).forEach(n => bloco(n.x, n.y, n.w, n.h, n.ascensao ? 'ascensao' : n.alerta ? 'alerta' : ''));
  regioes.forEach(r => { if (r.chave === 'funis') return; r.el.querySelectorAll('.tile:not(.copia):not(.escondida), .print, .cartao-legivel, .cartao-numero, .degrau-escada, .anotacao, .item-diagnostico, .marco, .barra-linha').forEach(e => {
    const rr = e.getBoundingClientRect(), rm = r.el.getBoundingClientRect();
    bloco(r.x + (rr.left - rm.left) / estado.zoom, r.y + (rr.top - rm.top) / estado.zoom, rr.width / estado.zoom, rr.height / estado.zoom, e.classList.contains('alerta') ? 'alerta' : '');
  }); });
}
function atualizarMinimapa() {
  if (!limites) return;
  const x0 = -estado.x / estado.zoom, y0 = -estado.y / estado.zoom;
  janelaVista.style.left = (origemMapa.x + x0 * escalaMapa) + 'px';
  janelaVista.style.top = (origemMapa.y + y0 * escalaMapa) + 'px';
  janelaVista.style.width = (vista.clientWidth / estado.zoom * escalaMapa) + 'px';
  janelaVista.style.height = (vista.clientHeight / estado.zoom * escalaMapa) + 'px';
}
quadroMapa.addEventListener('pointerdown', e => {
  const r = quadroMapa.getBoundingClientRect();
  const mx = (e.clientX - r.left - origemMapa.x) / escalaMapa, my = (e.clientY - r.top - origemMapa.y) / escalaMapa;
  estado.x = vista.clientWidth / 2 - mx * estado.zoom; estado.y = vista.clientHeight / 2 - my * estado.zoom;
  aplicarVista(true);
});

/* arrastar e roda do mouse */
let arrasto = null, houveArrasto = false;
vista.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  arrasto = { x: e.clientX, y: e.clientY, ex: estado.x, ey: estado.y };
  houveArrasto = false;
});
window.addEventListener('pointermove', e => {
  if (!arrasto) return;
  const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
  if (!houveArrasto && Math.hypot(dx, dy) < 5) return;
  houveArrasto = true;
  vista.classList.add('arrastando');
  estado.x = arrasto.ex + dx; estado.y = arrasto.ey + dy;
  aplicarVista(false);
});
window.addEventListener('pointerup', () => { arrasto = null; vista.classList.remove('arrastando'); setTimeout(() => { houveArrasto = false; }, 0); });
// depois de arrastar, o clique que vem junto nao abre nada (nem a tela cheia)
window.addEventListener('click', e => { if (houveArrasto && vista.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } }, true);
mundo.addEventListener('dragstart', e => e.preventDefault());
/* roda do mouse: o pedido de redesenho fica para o proximo quadro de animacao (varios giros viram um so redesenho) */
let rodaPendente = null, assentarDepois = null;
vista.addEventListener('wheel', e => {
  e.preventDefault();
  const r = vista.getBoundingClientRect();
  if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
    const fator = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
    const novo = Math.min(2, Math.max(0.05, estado.zoom * fator));
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const mx = (px - estado.x) / estado.zoom, my = (py - estado.y) / estado.zoom;
    estado.zoom = novo; estado.x = px - mx * novo; estado.y = py - my * novo;
  } else estado.x -= e.deltaX;
  if (!rodaPendente) rodaPendente = requestAnimationFrame(() => { rodaPendente = null; aplicarVista(false); });
  // parou de girar dentro de uma faixa de troca: assenta (animado) na borda mais perto, em volta do ponteiro
  clearTimeout(assentarDepois);
  const px = e.clientX - r.left, py = e.clientY - r.top;
  assentarDepois = setTimeout(() => { if (zoomAssentado(estado.zoom) !== estado.zoom) zoomEm(estado.zoom, px, py, true); }, 220);
}, { passive: false });
document.getElementById('botao-aproximar').addEventListener('click', () => zoomEm(estado.zoom * 1.25, vista.clientWidth / 2, vista.clientHeight / 2, true));
document.getElementById('botao-afastar').addEventListener('click', () => zoomEm(estado.zoom / 1.25, vista.clientWidth / 2, vista.clientHeight / 2, true));
document.getElementById('botao-inicio').addEventListener('click', () => voltarAoInicio(true));
document.getElementById('botao-enquadrar').addEventListener('click', () => enquadrarProximo(true));
/* mapa recolhivel: esconde a miniatura (fica so o zoom e os botoes) para nao cobrir o quadro; a escolha fica guardada */
const botaoMapa = document.getElementById('botao-mapa');
function recolherMapa(recolher) {
  cartaoMinimapa.classList.toggle('recolhido', recolher);
  botaoMapa.setAttribute('aria-expanded', String(!recolher));
  const ic = botaoMapa.querySelector('wa-icon'); ic.label = recolher ? 'Mostrar o mapa' : 'Esconder o mapa';
  try { localStorage.setItem('quadro-mapa-recolhido', recolher ? '1' : ''); } catch (e) { /* sem memoria: tudo bem */ }
  if (limites) { montarMinimapa(); atualizarMinimapa(); }
}
botaoMapa.addEventListener('click', () => recolherMapa(!cartaoMinimapa.classList.contains('recolhido')));
/* o menu recolhido ou a janela mudam o tamanho da area do quadro: o mapa acompanha */
new ResizeObserver(() => { if (limites) atualizarMinimapa(); }).observe(vista);

/* =====================================================================
   6. FICHA DA ETAPA: wa-drawer (prende o foco, fecha com Esc, botao Fechar nativo e traduzido)
   ===================================================================== */
const gaveta = document.getElementById('gaveta');
function abrirGaveta(id) {
  const e = ETAPA[id];
  if (!e) return;
  if (ehBump(e) && ETAPA[e.dentroDe]) { abrirGavetaDosBumps(e.dentroDe, id); return; }
  const t = ehPopup(e) ? { rotulo: ROTULO_DO_POPUP[tipoDoPopup(e)], icone: 'expand' } : tipoDa(e), p = e.promessa || {}, preco = precoDa(e), conf = confiancaDa(e);
  document.querySelectorAll('.selecionado').forEach(c => c.classList.remove('selecionado'));
  if (nosDoQuadro[id] && nosDoQuadro[id].el.matches('.cartao-pagina, .item-bump, .item-popup')) nosDoQuadro[id].el.classList.add('selecionado');
  gaveta.label = t.rotulo + ': ' + e.nome;
  document.getElementById('gaveta-tipo').innerHTML = icone(t.icone) + `<span>${esc(t.rotulo)}</span><span class="wa-visually-hidden">: ${esc(e.nome)}</span>`;
  const secoes = [];
  const fichaP = fichaDoProduto(id);
  if (fichaP) secoes.push(`<div class="secao-gaveta">${htmlFichaHackeada(fichaP)}</div>`);
  const fase = nosDoQuadro[id] && nosDoQuadro[id].el.dataset.fase;
  if (e.forma === 'anuncio') secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('bullhorn')}Anúncios</div><div class="preco-grande neutro">${esc(e.selo || '—')}</div></div>`);
  else if (ehPopup(e)) {
    /* POP-UP: onde aparece, quando abre, o texto exato, os campos e o botao (o "Leva para" mostra para onde o botao manda) */
    secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('expand')}Aparece em</div><div class="lista-leva-para">${botaoVerNoFunil(e.dentroDe, tipoDa(ETAPA[e.dentroDe]).rotulo)}</div>${e.gatilho ? `<div class="texto"><b>Quando abre:</b> ${esc(e.gatilho)}</div>` : ''}</div>`);
    secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('quote-left')}Texto do pop-up</div><blockquote class="frase-literal"><p>“${esc(e.titulo || e.nome)}”</p>${p.fonte ? `<cite>Fonte: ${esc(p.fonte)}</cite>` : ''}</blockquote>
      ${(e.campos || []).length ? `<div class="texto"><b>Campos:</b> ${esc(e.campos.join(', '))}</div>` : ''}${e.botao ? `<div class="texto"><b>Botão:</b> “${esc(e.botao)}”</div>` : ''}</div>`);
  }
  else if (e.forma !== 'rotador') secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('tag')}Preço</div><div class="preco-grande${preco ? '' : ' vazio'}">${esc(preco ? preco.valor : 'Sem preço nesta etapa')}</div>${preco && preco.origem !== 'preço da etapa' ? `<div class="texto quieto">${esc(preco.origem)}</div>` : ''}</div>`);
  if (quebraDa(e)) secoes.push(`<div class="secao-gaveta"><wa-callout variant="danger">${icone('triangle-exclamation', '', 'icon')}<b>Quebrado.</b> ${esc(quebraDa(e))}</wa-callout></div>`);
  if (!ehPopup(e) || p.promete || p.emTroca || p.entrega) secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('bullhorn')}Promessa</div><div class="tabela-promessa"><div class="chave">Promete</div><div>${esc(p.promete || '—')}</div><div class="chave">Pede em troca</div><div>${esc(p.emTroca || '—')}</div><div class="chave">Entrega</div><div>${esc(p.entrega || '—')}</div></div></div>`);
  if (p.fraseLiteral && !ehPopup(e)) secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('quote-left')}Frase literal</div><blockquote class="frase-literal"><p>“${esc(p.fraseLiteral)}”</p>${p.fonte ? `<cite>Fonte: ${esc(p.fonte)}</cite>` : ''}</blockquote></div>`);
  if (e.rotador) secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('code-branch')}Como o sorteio divide</div><div class="tabela-pesos">${e.rotador.map(([n, pct]) => `<div><span>${esc(n)}<i style="--largura:${pct}%"></i></span><b>${pct}%</b></div>`).join('')}</div></div>`);
  if (e.descricao) secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('circle-info')}O que a pesquisa viu</div><div class="texto">${esc(e.descricao)}</div></div>`);
  const midias = midiasDa(e);
  if (midias.length) secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('image')}Prints e vídeos (${midias.length})</div><wa-lightbox class="galeria-gaveta" label="${esc('Mídia: ' + e.nome)}">${midias.map(it => htmlItem(it, true)).join('')}</wa-lightbox></div>`);
  /* etapa com anexos: lista os pop-ups e os order bumps dela (cada botao do bump abre a gaveta com todos eles) */
  if (popupsDa(id).length) secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('expand')}Pop-ups nesta página (${popupsDa(id).length})</div><div class="lista-leva-para">${popupsDa(id).map(pp => botaoVerNoFunil(pp.id, ROTULO_DO_POPUP[tipoDoPopup(pp)])).join('')}</div></div>`);
  if (bumpsDa(id).length) {
    secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('cart-shopping')}Order bumps ${ondeOsBumpsAparecem(id)} (${bumpsDa(id).length})</div><div class="lista-leva-para">${bumpsDa(id).map(b => botaoVerNoFunil(b.id, 'Order bump' + (precoDa(b) ? ' · ' + precoDa(b).valor : ''))).join('')}</div></div>`);
  }
  const destinos = ligacoesDesenhadas.filter(l => l.de === id).flatMap(l => /^ascensao-/.test(l.para) ? ligacoesDesenhadas.filter(l2 => l2.de === l.para).map(l2 => ({ id: l2.para, prefixo: (nivelDaPilula[l.para.replace(/^ascensao-/, '')] ? textoDaAscensao(nivelDaPilula[l.para.replace(/^ascensao-/, '')]) : 'Segue no Funil ' + l.para.replace(/^ascensao-/, '')) + (l2.rotulo ? ' · ' + l2.rotulo : '') })) : [{ id: l.para, prefixo: l.rotulo || 'Próxima etapa' }]);
  secoes.push(`<div class="secao-gaveta"><div class="rotulo">${icone('arrow-right')}Leva para</div><div class="lista-leva-para">${destinos.length ? destinos.map(d => `<wa-button size="s" variant="neutral" appearance="outlined" data-ir-para="${esc(d.id)}">${icone('arrow-right', '', 'start')}<span class="duas-linhas"><small>${esc(d.prefixo)}</small><span>${esc(ETAPA[d.id] ? ETAPA[d.id].nome : d.id)}</span></span></wa-button>`).join('') : '<div class="texto quieto">Última etapa mapeada</div>'}</div></div>`);
  document.getElementById('gaveta-conteudo').innerHTML = `<h2 id="gaveta-titulo">${esc(e.nome)}</h2>
    ${e.endereco ? `<div class="endereco-cartao">${icone('link')}<span>${esc(e.endereco)}</span></div>` : ''}
    <div class="linha-selo">${conf.classe === 'confirmado' ? '' : `<wa-badge class="selo" variant="${conf.classe === 'alerta' ? 'danger' : 'neutral'}" appearance="${conf.classe === 'alerta' ? 'accent' : 'outlined'}" pill>${esc(conf.texto)}</wa-badge>`}${fase ? `<wa-badge class="selo" variant="neutral" appearance="filled" pill>Fase: ${esc(FASES[ORDEM_DA_FASE[fase]].nome)}</wa-badge>` : ''}${(e.fichas || []).map(f => `<wa-tag class="ficha" size="s">${esc(textoFicha(f))}</wa-tag>`).join('')}</div>${secoes.map(s => '<wa-divider></wa-divider>' + s).join('')}`;
  gaveta.open = true;
  deixarVisivelAoLadoDaGaveta(id);
}
/* a gaveta cobre a direita da tela: desliza a vista para a etapa aberta continuar a vista */
function deixarVisivelAoLadoDaGaveta(id) {
  const n = nosDoQuadro[id];
  if (n) {
    let mudou = false;
    const larguraGaveta = gaveta.getBoundingClientRect().width || parseFloat(getComputedStyle(gaveta).getPropertyValue('--size')) * 16 || 480;
    const direita = estado.x + (n.x + n.w) * estado.zoom, limite = vista.clientWidth - larguraGaveta - 24;
    if (direita > limite) { estado.x -= direita - limite; mudou = true; }
    const topo = estado.y + n.y * estado.zoom;
    if (topo < 16) { estado.y += 16 - topo; mudou = true; }
    if (mudou) aplicarVista(true);
  }
}
/* ORDER BUMPS: clicar em QUALQUER bump abre uma gaveta so com TODOS os bumps daquele checkout, um embaixo do outro
   (o clicado ganha destaque e a gaveta rola ate ele): print da caixa, texto da caixa (copy), preco, a oferta,
   a promessa, o que a pesquisa viu e a ficha hackeada do produto. */
function abrirGavetaDosBumps(idDoCheckout, idEmFoco) {   /* idDoCheckout: a etapa onde os bumps aparecem (checkout de qualquer nivel ou pagina de upsell) */
  const bumps = bumpsDa(idDoCheckout), checkout = ETAPA[idDoCheckout];
  document.querySelectorAll('.selecionado').forEach(c => c.classList.remove('selecionado'));
  bumps.forEach(b => { if (nosDoQuadro[b.id]) nosDoQuadro[b.id].el.classList.add('selecionado'); });
  const titulo = `${bumps.length} order ${bumps.length === 1 ? 'bump' : 'bumps'} ${ondeOsBumpsAparecem(idDoCheckout)}`;
  gaveta.label = titulo + ': ' + checkout.nome;
  document.getElementById('gaveta-tipo').innerHTML = icone('cart-shopping') + `<span>Order bumps</span><span class="wa-visually-hidden">: ${esc(checkout.nome)}</span>`;
  const blocoDoBump = (b, i) => {
    const p = b.promessa || {}, preco = precoDa(b), midias = midiasDa(b), ficha = fichaDoProduto(b.id);
    const temPromessa = p.promete || p.emTroca || p.entrega;
    return `<section class="secao-gaveta bump-na-gaveta${b.id === idEmFoco ? ' em-foco' : ''}" id="gaveta-bump-${esc(b.id)}">
      <div class="cabeca-bump-gaveta"><span class="numero-bump">${i + 1}</span><h3>${esc(nomeDoBump(b))}</h3><span class="preco-grande${preco ? '' : ' vazio'}">${esc(preco ? preco.valor : 'Preço não visto')}</span></div>
      ${b.status === 'inferido' ? '<div class="linha-selo"><wa-badge class="selo" variant="neutral" appearance="outlined" pill>Deduzido</wa-badge></div>' : ''}
      ${quebraDa(b) ? `<wa-callout variant="danger">${icone('triangle-exclamation', '', 'icon')}<b>Quebrado.</b> ${esc(quebraDa(b))}</wa-callout>` : ''}
      <div class="rotulo">${icone('image')}Print da caixa no checkout</div>
      ${midias.length ? `<wa-lightbox class="galeria-gaveta print-do-bump" label="${esc('Order bump: ' + b.nome)}">${midias.map(it => htmlItem(it, true)).join('')}</wa-lightbox>` : '<div class="texto quieto">Sem print da caixa deste bump no material salvo.</div>'}
      ${p.fraseLiteral ? `<div class="rotulo">${icone('quote-left')}Texto da caixa (copy)</div><blockquote class="frase-literal"><p>“${esc(p.fraseLiteral)}”</p>${p.fonte ? `<cite>Fonte: ${esc(p.fonte)}</cite>` : ''}</blockquote>` : ''}
      ${b.resumo ? `<div class="rotulo">${icone('tag')}A oferta</div><div class="texto">${esc(b.resumo)}</div>` : ''}
      ${temPromessa ? `<div class="rotulo">${icone('bullhorn')}Promessa</div><div class="tabela-promessa"><div class="chave">Promete</div><div>${esc(p.promete || '—')}</div><div class="chave">Pede em troca</div><div>${esc(p.emTroca || '—')}</div><div class="chave">Entrega</div><div>${esc(p.entrega || '—')}</div></div>` : ''}
      ${b.descricao ? `<div class="rotulo">${icone('circle-info')}O que a pesquisa viu</div><div class="texto">${esc(b.descricao)}</div>` : ''}
      ${ficha ? htmlFichaHackeada(ficha) : ''}
    </section>`;
  };
  document.getElementById('gaveta-conteudo').innerHTML = `<h2 id="gaveta-titulo">${esc(titulo)}</h2>
    <div class="texto quieto">Caixas de “adicionar ao pedido” dentro desta etapa: o comprador marca e paga tudo junto, sem passar para outra página.</div>
    <div class="lista-leva-para">${botaoVerNoFunil(idDoCheckout, tipoDa(checkout).rotulo)}</div>${bumps.map((b, i) => '<wa-divider></wa-divider>' + blocoDoBump(b, i)).join('')}`;
  gaveta.open = true;
  deixarVisivelAoLadoDaGaveta(idEmFoco);
  const emFoco = document.getElementById('gaveta-bump-' + idEmFoco);
  if (emFoco && bumps.length > 1 && bumps[0].id !== idEmFoco) setTimeout(() => emFoco.scrollIntoView({ block: 'start', behavior: MOVIMENTO_REDUZIDO ? 'auto' : 'smooth' }), 250);
}
function fecharGaveta() { gaveta.open = false; }
gaveta.addEventListener('wa-after-hide', e => { if (e.target === gaveta) document.querySelectorAll('.selecionado').forEach(c => c.classList.remove('selecionado')); });
function irParaEtapa(id) { gaveta.open = false; centralizarNo(id, 0.9); setTimeout(() => abrirGaveta(id), 0); }

/* cliques no quadro: cartao/pilula abre a ficha; passo/porta leva ao funil; miniatura abre a tela cheia (da propria Web Awesome) */
mundo.addEventListener('click', e => {
  if (e.composedPath().some(n => n.tagName === 'WA-LIGHTBOX-ITEM' || n.tagName === 'A' || (n.tagName === 'WA-BUTTON' && n.hasAttribute('href')))) return;
  const aba = e.target.closest('[data-mostrar-vsl]');
  if (aba) { mostrarVslDaPilha(aba); return; }
  const copia = e.target.closest('.copia-midia');
  if (copia) { const lb = copia.closest('wa-lightbox'); lb.index = Number(copia.dataset.indice); lb.open = true; return; }
  const regiao = e.target.closest('[data-ir-regiao]');
  if (regiao) { irParaRegiao(regiao.dataset.irRegiao); return; }
  const ficha = e.target.closest('[data-ficha]');
  if (ficha) { abrirFicha(ficha.dataset.ficha); return; }
  const ir = e.target.closest('[data-ir-para]');
  if (ir) { irParaEtapa(ir.dataset.irPara); return; }
  const alvo = e.target.closest('.item-bump, .item-popup, .cartao-pagina, .no-pilula[data-etapa]');
  if (alvo) abrirGaveta(alvo.dataset.etapa);
});
document.getElementById('gaveta-conteudo').addEventListener('click', e => {
  if (e.composedPath().some(n => n.tagName === 'WA-LIGHTBOX-ITEM')) return;
  const b = e.target.closest('[data-ir-para]');
  if (b) irParaEtapa(b.dataset.irPara);
});

/* =====================================================================
   7. TECLADO: Tab passa pelos cartoes (a vista vai atras), Enter ou Espaco abre, Esc fecha, setas andam, + - 0
   ===================================================================== */
const telaCheiaAberta = () => !!document.querySelector('wa-lightbox[open]');

/* ---------- TELA CHEIA com a mesma cara da versao Shoelace, usando o proprio wa-lightbox:
   barra no topo com o contador grande e o nome do item, botao "Fechar" escrito, e botoes "Anterior" / "Proximo" embaixo.
   So se usam os encaixes documentados da biblioteca (slots close-icon, previous-icon, next-icon, actions);
   o nome do item vai para a barra de cima e acompanha cada troca (evento wa-item-change). ---------- */
function vestirTelaCheia(lb) {
  if (lb.querySelector(':scope > .tc-fechar')) return;
  lb.insertAdjacentHTML('beforeend', `<span slot="close-icon" class="tc-fechar">${icone('xmark')}<span>Fechar</span></span>`
    + `<span slot="previous-icon" class="tc-seta">${icone('arrow-left')}<span>Anterior</span></span>`
    + `<span slot="next-icon" class="tc-seta"><span>Próximo</span>${icone('arrow-right')}</span>`
    + `<span slot="actions" class="tc-legenda" aria-hidden="true"></span>`
    + `<span slot="actions" class="tc-zoom" role="group" aria-label="Zoom">`
    +   `<button type="button" class="tc-tecla" data-zoom="menos" aria-label="Diminuir zoom">${icone('magnifying-glass-minus')}</button>`
    +   `<span class="tc-zoom-valor" aria-live="polite">100%</span>`
    +   `<button type="button" class="tc-tecla" data-zoom="mais" aria-label="Aumentar zoom">${icone('magnifying-glass-plus')}</button>`
    +   `<button type="button" class="tc-tecla" data-zoom="ler">${icone('expand')}<span>Ler a página</span></button>`
    + `</span>`);
  liberarZoomGrande(lb);
  lb.querySelector(':scope > .tc-zoom').addEventListener('click', e => {
    const b = e.target.closest('[data-zoom]'); if (!b) return;
    e.stopPropagation();
    const atual = lb.scale || 1;
    if (b.dataset.zoom === 'mais') lb.zoomAtCenter(atual * 2);
    else if (b.dataset.zoom === 'menos') lb.zoomAtCenter(atual / 2);
    else lerAPagina(lb);
    mostrarZoom(lb);
  });
  /* o zoom tambem muda pela roda com Ctrl, pinca no trackpad, duplo clique e teclas + e - : o numero acompanha */
  ['wheel', 'pointerup', 'keyup', 'touchend'].forEach(t => lb.addEventListener(t, () => mostrarZoom(lb), { passive: true }));
}
/* ZOOM DE VARIOS NIVEIS. A biblioteca so alternava entre "caber na tela" e 2,5x, e limitava o zoom ao tamanho
   original da imagem. Print de pagina de celular e uma tira fina e comprida: cabendo na tela, fica com uns 80px de
   largura, e 2,5x nao basta para ler. Aqui o limite passa a ser o que for maior entre: 4x, 2x o tamanho original,
   ou o necessario para a imagem ocupar a largura da tela. Usa so metodos publicos (zoomAtCenter) e a propriedade
   maxZoom da propria biblioteca, redefinida neste elemento. */
function larguraOriginalDoItem(lb) {
  const item = lb.currentItem;
  return item ? item.width || (lb.naturalSizes && lb.naturalSizes.get(item) || {}).width || 0 : 0;
}
function liberarZoomGrande(lb) {
  /* nitidez: a biblioteca marca a imagem ampliada com "will-change: transform", e o Chrome entao amplia a
     imagem pequena ja desenhada (fica borrada). Desligando isso, o navegador redesenha a imagem no tamanho novo. */
  if (lb.shadowRoot && !lb.shadowRoot.__nitido) {
    const folha = new CSSStyleSheet();
    folha.replaceSync('.media, .zoomed .media, .media.settling { will-change: auto !important; }');
    lb.shadowRoot.adoptedStyleSheets = [...lb.shadowRoot.adoptedStyleSheets, folha];
    lb.shadowRoot.__nitido = true;
  }
  const original = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(lb), 'maxZoom');
  if (!original || Object.prototype.hasOwnProperty.call(lb, 'maxZoom')) return;
  Object.defineProperty(lb, 'maxZoom', { configurable: true, get() {
    const base = original.get.call(this);
    const fit = this.fitRect, palco = this.stageRect;
    const item = this.currentItem;
    const larguraOriginal = item ? item.width || (this.naturalSizes && this.naturalSizes.get(item) || {}).width || 0 : 0;
    const ocuparTela = fit && palco ? palco.width * 0.96 / fit.width : 0;
    const dobroOriginal = fit && larguraOriginal ? 2 * larguraOriginal / fit.width : 0;
    return Math.max(base, 4, ocuparTela, dobroOriginal);
  } });
}
/* "Ler a pagina": aumenta ate a pagina ficar numa largura boa de leitura e mostra o comeco dela (o topo).
   Depois e so rolar com a roda do mouse ou as setas do teclado para descer pela pagina. */
function lerAPagina(lb) {
  if (!lb.canZoom || !lb.measure()) return;
  const fit = lb.fitRect, palco = lb.stageRect;
  const item = lb.currentItem;
  const larguraOriginal = item ? item.width || (lb.naturalSizes && lb.naturalSizes.get(item) || {}).width || 0 : 0;
  const larguraDeLeitura = Math.min(palco.width * 0.96, Math.max(larguraOriginal * 0.8, 560));
  const escala = Math.min(lb.maxZoom, Math.max(1, larguraDeLeitura / fit.width));
  /* mostra o topo da pagina logo abaixo da barra de cima (sem ficar escondido atras dela) */
  const barra = lb.shadowRoot && lb.shadowRoot.querySelector('[part~="toolbar"]');
  const alturaBarra = barra ? barra.getBoundingClientRect().bottom - palco.top : 0;
  const centroY = fit.top + fit.height / 2;
  const topoNoPalco = palco.top - centroY + fit.height * escala / 2;
  lb.setTransform(escala, 0, topoNoPalco + Math.max(0, alturaBarra) + 8, { animate: true, free: true });
}
function mostrarZoom(lb) {
  requestAnimationFrame(() => {
    const caixa = lb.querySelector(':scope > .tc-zoom'); if (!caixa) return;
    caixa.hidden = !lb.canZoom;
    /* o numero e o tamanho em relacao a imagem original (100% = tamanho real do print), nao em relacao a tela */
    const larguraOriginal = larguraOriginalDoItem(lb);
    const midia = lb.currentMedia; const larguraNaTela = lb.fitRect ? lb.fitRect.width * (lb.scale || 1) : (midia ? midia.offsetWidth : 0);
    const valor = caixa.querySelector('.tc-zoom-valor');
    valor.textContent = larguraOriginal && larguraNaTela ? Math.round(larguraNaTela / larguraOriginal * 100) + '%' : '';
    valor.title = 'Tamanho em relação ao print original (100% = tamanho real)';
    caixa.querySelector('[data-zoom="menos"]').disabled = (lb.scale || 1) <= 1.001;
    caixa.querySelector('[data-zoom="mais"]').disabled = (lb.scale || 1) >= lb.maxZoom - 0.001;
  });
}
function mostrarLegendaDaTelaCheia(lb, item) {
  const alvo = lb.querySelector(':scope > .tc-legenda');
  const itens = lb.querySelectorAll('wa-lightbox-item');
  item = item || itens[lb.index || 0];
  if (alvo) alvo.textContent = item ? item.getAttribute('caption') || '' : '';
  setTimeout(() => mostrarZoom(lb), 60);
}
document.querySelectorAll('wa-lightbox').forEach(vestirTelaCheia);
new MutationObserver(lista => lista.forEach(m => m.addedNodes.forEach(n => {
  if (n.nodeType !== 1) return;
  if (n.matches('wa-lightbox')) vestirTelaCheia(n);
  n.querySelectorAll && n.querySelectorAll('wa-lightbox').forEach(vestirTelaCheia);
}))).observe(document.body, { childList: true, subtree: true });
document.addEventListener('wa-show', e => { if (e.target.matches && e.target.matches('wa-lightbox')) { vestirTelaCheia(e.target); requestAnimationFrame(() => mostrarLegendaDaTelaCheia(e.target)); } });
document.addEventListener('wa-item-change', e => { if (e.target.matches && e.target.matches('wa-lightbox')) { mostrarLegendaDaTelaCheia(e.target, e.detail && e.detail.item); setTimeout(() => tocarVideoDaVez(e.target), 350); } });
/* video: comeca a tocar sozinho quando aparece (como na versao Shoelace); os outros param; ao fechar, tudo para */
function tocarVideoDaVez(lb, pararTudo) {
  const item = lb.querySelectorAll('wa-lightbox-item')[lb.index || 0];
  const alvo = !pararTudo && item && item.getAttribute('type') === 'video' ? new URL(item.getAttribute('src'), location.href).href : null;
  (lb.shadowRoot ? lb.shadowRoot.querySelectorAll('video') : []).forEach(v => {
    if (alvo && (v.currentSrc || v.src) === alvo) { const p = v.play(); if (p) p.catch(() => {}); } else v.pause();
  });
}
document.addEventListener('wa-after-show', e => { if (e.target.matches && e.target.matches('wa-lightbox')) tocarVideoDaVez(e.target); });
document.addEventListener('wa-hide', e => { if (e.target.matches && e.target.matches('wa-lightbox')) tocarVideoDaVez(e.target, true); });
document.addEventListener('keydown', e => {
  if (telaCheiaAberta() || gaveta.open) return;   // a tela cheia e a ficha cuidam das proprias teclas (setas, Esc, Tab)
  const ativo = document.activeElement;
  const noAtivo = ativo && ativo.closest && ativo.closest('.item-bump, .item-popup, .cartao-pagina');
  if ((e.key === 'Enter' || e.key === ' ') && noAtivo) { e.preventDefault(); abrirGaveta(noAtivo.closest('[data-etapa]').dataset.etapa); return; }
  if (ativo && (/^(BUTTON|A|INPUT|WA-BUTTON|SUMMARY)$/.test(ativo.tagName) || ativo.closest('wa-details, nav, wa-card')) && !vista.contains(ativo)) return;
  const passo = e.shiftKey ? 320 : 90;
  const mover = { ArrowLeft: [passo, 0], ArrowRight: [-passo, 0], ArrowUp: [0, passo], ArrowDown: [0, -passo] }[e.key];
  if (mover) { e.preventDefault(); estado.x += mover[0]; estado.y += mover[1]; aplicarVista(true); return; }
  if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomEm(estado.zoom * 1.25, vista.clientWidth / 2, vista.clientHeight / 2, true); }
  else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomEm(estado.zoom / 1.25, vista.clientWidth / 2, vista.clientHeight / 2, true); }
  else if (e.key === '0') { e.preventDefault(); voltarAoInicio(true); }
});
// quando o Tab chega num elemento fora da tela, a vista desliza ate ele
mundo.addEventListener('focusin', e => {
  vista.scrollTop = 0; vista.scrollLeft = 0;
  const r = e.target.getBoundingClientRect(), a = areaLivre(), v = vista.getBoundingClientRect();
  const fora = r.right < v.left + a.x || r.left > v.left + a.x + a.w || r.bottom < v.top + a.y || r.top > v.top + a.y + a.h;
  if (!fora) return;
  estado.x += (v.left + a.x + a.w / 2) - (r.left + r.width / 2);
  estado.y += (v.top + a.y + a.h / 2) - (r.top + r.height / 2);
  aplicarVista(true);
});

/* =====================================================================
   8. INICIO
   ===================================================================== */
/* ---------- ANOTACOES A MAO (roteiro: R.anotacoes) ----------
   Cada anotacao diz em que bloco entra (regiao) e em que item se prende (alvo = data-marca-id: degrau-A-3-1,
   preco-A-1-1, frase-escada-A, etapa-CK27...). O desenho e do motor marcas-a-mao.js. */
function numerarItensDosBlocos() {
  /* codigo automatico para as anotacoes: <bloco>-<n> no cartao (ordem de leitura), <bloco>-<n>-titulo, -preco, -texto */
  document.querySelectorAll('.regiao').forEach(rg => {
    const bloco = rg.dataset.regiao; if (bloco === 'funis') return;
    const cab = rg.querySelector('.titulo-regiao .numero-chave'); if (cab && !cab.dataset.marcaId) cab.dataset.marcaId = `${bloco}-cabecalho`;
    let n = 0;
    rg.querySelectorAll('.conteudo-bloco :is(.botao-cartao, .tile:not(.copia))').forEach(el => {
      if (el.closest('.tile.copia') || el.dataset.marcaId) return;
      n++; el.dataset.marcaId = `${bloco}-${n}`;
      const parte = (sel, nome) => { const x = el.querySelector(sel); if (x && !x.dataset.marcaId) x.dataset.marcaId = `${bloco}-${n}-${nome}`; };
      parte(':is(.titulo-legivel, .titulo-tile, .titulo-marco, .rotulo-numero, .quem)', 'titulo');
      parte('.valor', 'valor');
      parte(':is(.preco-legivel, .valor-numero)', 'preco');
      parte(':is(.texto-legivel, .gancho, .detalhe-numero)', 'texto');
    });
  });
}
function desenharAnotacoes() {
  numerarItensDosBlocos();
  const porRegiao = {};
  (R.anotacoes || []).forEach(a => { (porRegiao[a.regiao] = porRegiao[a.regiao] || []).push(a); });
  for (const [regiao, lista] of Object.entries(porRegiao)) {
    const bloco = document.querySelector(`.regiao[data-regiao="${regiao}"]`);
    if (!bloco) { console.warn('Anotacao para bloco que nao existe:', regiao); continue; }
    desenharMarcas(bloco, lista);
  }
}
/* Nomes de longe: nenhuma palavra pode quebrar no meio. Mede a maior palavra de cada nome e, se nao couber na
   largura do cartao, encolhe SO aquele nome (--encolher). A proporcao vale para qualquer zoom. */
let nomesDeLongeAjustados = false;
function ajustarNomesDeLonge() {
  document.querySelectorAll('.nome-distante').forEach(el => {
    if (!el.clientWidth) return;
    el.style.removeProperty('--encolher');
    let maior = 0;
    for (const palavra of el.textContent.trim().split(/\s+/)) {
      const s = document.createElement('span'); s.style.cssText = 'white-space:nowrap;display:inline-block'; s.textContent = palavra;
      el.appendChild(s); maior = Math.max(maior, s.offsetWidth); s.remove();
    }
    if (maior > el.clientWidth) el.style.setProperty('--encolher', (el.clientWidth / maior * 0.97).toFixed(3));
  });
}
/* ---------- MODO CLARO / NOTURNO ---------- */
const ICONE_SOL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>';
const ICONE_LUA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z"/></svg>';
function aplicarTema(claro) {
  /* tema claro DE VERDADE da Web Awesome (wa-light), e nao o escuro invertido: bordas, superficies e textos certos */
  document.documentElement.classList.toggle('modo-claro', claro);
  document.documentElement.classList.toggle('wa-dark', !claro);
  document.documentElement.classList.toggle('wa-light', claro);
  const b = document.getElementById('botao-tema'); if (!b) return;
  b.querySelector('.icone-tema').innerHTML = claro ? ICONE_LUA : ICONE_SOL;
  b.querySelector('.texto-tema').textContent = claro ? 'Modo noturno' : 'Modo claro';
}
/* todo painel SEMPRE abre no modo noturno. O claro vale so durante a visita (nada e lembrado:
   no file:// a memoria e a mesma para todos os quadros). A escolha que versoes anteriores guardavam e apagada. */
try { localStorage.removeItem('quadro-modo-claro'); } catch (e) { /* sem memoria */ }
aplicarTema(false);
document.getElementById('botao-tema')?.addEventListener('click', () => aplicarTema(!document.documentElement.classList.contains('modo-claro')));

/* ---------- LEADS AO VIVO: bolinhas correndo pelas ligacoes dos funis (desliga com "reduzir movimento") ---------- */
function animarLigacoes() {
  /* LEADS AO VIVO numa camada so de desenho (canvas) por cima do quadro.
     Um desenho por quadro, so do que esta na tela: centenas de bolinhas animadas dentro do SVG pesam
     tanto que o navegador deixa de carregar fontes e icones. */
  if (MOVIMENTO_REDUZIDO) return;
  let semente = 7; const sorteio = () => (semente = (semente * 9301 + 49297) % 233280) / 233280;
  const linhas = [];
  document.querySelectorAll('svg.camada-linhas').forEach(svg => {
    /* a linha ate a pagina falsa do cloaker nao leva leads: trafego real nao chega nela */
    [...svg.querySelectorAll('path')].filter(p => !p.classList.contains('trilho-brilho') && !p.classList.contains('falsa')).forEach(p => {
      /* trilho: brilho largo e fraco por baixo da linha (estatico, nao pesa) */
      const trilho = p.cloneNode(false); trilho.removeAttribute('id'); trilho.setAttribute('class', 'trilho-brilho' + (p.classList.contains('vermelha') ? ' vermelha' : ''));
      p.parentNode.insertBefore(trilho, p);
      const comp = p.getTotalLength(); if (comp < 40) return;
      const n = Math.ceil(comp / 4) + 1, xs = new Float32Array(n), ys = new Float32Array(n);
      for (let k = 0; k < n; k++) { const pt = p.getPointAtLength(comp * k / (n - 1)); xs[k] = pt.x; ys[k] = pt.y; }
      const quantos = Math.max(2, Math.min(5, Math.round(comp / 300))), leads = [];
      for (let j = 0; j < quantos; j++) leads.push({ vel: 260 + sorteio() * 360, fase: sorteio() * 10 });
      linhas.push({ svg, p, xs, ys, n, comp, leads, vermelha: p.classList.contains('vermelha'), opac: 1 });
    });
  });
  if (!linhas.length) return;
  const tela = document.createElement('canvas'); tela.className = 'camada-leads'; tela.setAttribute('aria-hidden', 'true');
  vista.appendChild(tela);
  const ctx = tela.getContext('2d');
  let largura = 0, altura = 0, dpr = 1, caixaVista = null;
  const medir = () => { dpr = Math.min(2, devicePixelRatio || 1); largura = vista.clientWidth; altura = vista.clientHeight; tela.width = largura * dpr; tela.height = altura * dpr; caixaVista = vista.getBoundingClientRect(); };
  medir(); addEventListener('resize', medir); new ResizeObserver(medir).observe(vista);   /* o menu recolhe/abre e a vista muda de lugar */
  const svgs = [...new Set(linhas.map(l => l.svg))];
  /* a bolinha segue a linha: se a linha some (de longe algumas apagam), a bolinha some junto. Conferido 4x por segundo. */
  const conferirLinhas = () => linhas.forEach(l => { let o = 1, e = l.p; while (e && e !== l.svg.parentNode) { o *= parseFloat(getComputedStyle(e).opacity) || 0; e = e.parentNode; } l.opac = o; });
  conferirLinhas(); setInterval(conferirLinhas, 250);
  function quadro(agora) {
    requestAnimationFrame(quadro);
    if (document.hidden) return;
    caixaVista = vista.getBoundingClientRect();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, largura, altura);
    const claro = document.documentElement.classList.contains('modo-claro');
    const z = estado.zoom, raio = Math.max(1.3, Math.min(2.4, 1.2 + z * 1.4));
    const matrizes = new Map();
    svgs.forEach(svg => { if (svg.checkVisibility && !svg.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return; const m = svg.getScreenCTM(); if (m) matrizes.set(svg, m); });
    const t = agora / 1000;
    for (const l of linhas) {
      if (!matrizes.has(l.svg) || l.opac < 0.15) continue;
      const m = l.p.getScreenCTM(); if (!m) continue;   /* a matriz da PROPRIA linha (ela pode estar num grupo deslocado) */
      ctx.globalAlpha = Math.min(1, l.opac);
      const cor = l.vermelha ? '255,74,61' : (claro ? '17,17,17' : '255,255,255');
      for (const ld of l.leads) {
        const bruto = ((t + ld.fase) * ld.vel / l.comp) % 1;
        const s = bruto * bruto * (3 - 2 * bruto) * 0.55 + bruto * 0.45;   // acelera na saida, freia na chegada
        const pos = s * (l.n - 1);
        /* rastro: 6 pontos atras da cabeca, 4 px de linha cada (em escala do quadro) */
        let px = null, py = null;
        for (let r = 6; r >= 0; r--) {
          const k = Math.max(0, Math.round(pos - r * 1.6));
          const x = m.a * l.xs[k] + m.c * l.ys[k] + m.e - caixaVista.left, y = m.b * l.xs[k] + m.d * l.ys[k] + m.f - caixaVista.top;
          if (r === 0 && (x < -20 || y < -20 || x > largura + 20 || y > altura + 20)) { px = null; break; }
          if (px !== null) { ctx.strokeStyle = `rgba(${cor},${(0.55 - r * 0.08).toFixed(2)})`; ctx.lineWidth = raio * (1.6 - r * 0.2); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke(); }
          px = x; py = y;
        }
        if (px === null) continue;
        /* brilho: um halo suave (gradiente) e a cabeca nitida */
        const g = ctx.createRadialGradient(px, py, 0, px, py, raio * 4);
        g.addColorStop(0, `rgba(${cor},.45)`); g.addColorStop(1, `rgba(${cor},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, raio * 4, 0, 6.2832); ctx.fill();
        ctx.fillStyle = `rgb(${cor})`; ctx.beginPath(); ctx.arc(px, py, raio, 0, 6.2832); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(quadro);
}
/* TRANSCRICAO DO CRIATIVO: abre na gaveta lateral, em paragrafos curtos para ler bem */
function abrirTranscricao(botao) {
  const caminho = botao.dataset.transcricao, titulo = botao.dataset.titulo || 'Transcrição';
  document.getElementById('gaveta-tipo').innerHTML = icone('file-lines') + '<span>Transcrição</span>';
  const conteudo = document.getElementById('gaveta-conteudo');
  gaveta.label = 'Transcrição: ' + titulo; gaveta.open = true;
  const texto = textoEmbutido(caminho);
  if (texto == null) { conteudo.innerHTML = `<h2 id="gaveta-titulo">${esc(titulo)}</h2><p class="texto">${TEXTO_NAO_ENCONTRADO}</p>`; return; }
  const frases = texto.split(/\n+/).map(t => t.trim()).filter(Boolean), blocos = [];
  for (let i = 0; i < frases.length; i += 3) blocos.push(frases.slice(i, i + 3).join(' '));
  conteudo.innerHTML = `<h2 id="gaveta-titulo">${esc(titulo)}</h2>${botao.dataset.gancho ? `<blockquote class="frase-literal"><p>“${esc(botao.dataset.gancho)}”</p><cite>Gancho (primeira frase)</cite></blockquote>` : ''}<wa-divider></wa-divider><div class="texto-transcricao">${blocos.map(b => `<p>${esc(b)}</p>`).join('')}</div><p class="fonte-ficha">${frases.length} frases · arquivo ${esc(caminho.split('/').pop())}</p>`;
}
document.addEventListener('click', ev => { const b = ev.target.closest('[data-transcricao]'); if (b) { ev.preventDefault(); ev.stopPropagation(); abrirTranscricao(b); } }, true);
async function iniciar() {
  /* com o dock a barra lateral nao aparece; no celular ela so abre pelo botao de tres riscos, e la os nomes precisam estar escritos (nada de menu so com icones) */
  const comDock = document.documentElement.classList.contains('modo-dock');
  try { if (!comDock && localStorage.getItem('quadro-menu-recolhido')) pagina.classList.add('menu-recolhido'); if (localStorage.getItem('quadro-mapa-recolhido')) cartaoMinimapa.classList.add('recolhido'); } catch (e) { /* sem memoria */ }
  /* TELA PEQUENA: menu recolhido abaixo de 1100px e mapa recolhido abaixo de 900px (o quadro precisa do espaco) */
  if (!comDock && innerWidth < 1100) pagina.classList.add('menu-recolhido');
  if (innerWidth < 900) cartaoMinimapa.classList.add('recolhido');
  await arrumarRegioes();
  preencherParteFixa();
  recolherMenu(pagina.classList.contains('menu-recolhido'));
  await esperarComponentes(document.body);
  desenharAnotacoes();
  animarLigacoes();
  calcularLimites();
  aplicarVista(false);
  montarMinimapa();
  voltarAoInicio(false);
  // atalhos de endereco, usados nas capturas de teste:
  //   #ver=longe|divisao|ascensao|perto|anotacoes  #regiao=chave  #abrir=ID  #foco=ID&zoom=0.3  #menu=recolhido  #resposta=aberta
  const pedido = new URLSearchParams(location.hash.slice(1));
  ligarDock(true);
  /* dock so com nomes: #dock=texto|icones no endereco > escolha guardada (so a explicita) > caso.json "dockSoTexto" > com icones */
  { const t = escolherOpcao({ texto: true, icones: false }[pedido.get('dock')], lerEscolha('quadro-dock-texto'), R.dockSoTexto === true);
    if (t.guardar) guardarEscolha('quadro-dock-texto', t.ligado);
    document.documentElement.classList.toggle('dock-so-texto', t.ligado); }
  const ver = pedido.get('ver');
  if (pedido.get('menu') === 'recolhido') recolherMenu(true);
  if (pedido.get('menu') === 'aberto') recolherMenu(false);
  if (pedido.get('menu')) await new Promise(r => setTimeout(r, 400));
  if (pedido.get('mapa')) recolherMapa(pedido.get('mapa') === 'recolhido');
  if (ver === 'longe') { enquadrar(quadros[0].caixa, false, 0.3); estado.zoom = Math.min(estado.zoom, 0.3); aplicarVista(false); }
  if (ver === 'divisao') centralizarNo('Q27', 0.55);
  if (ver === 'ascensao') { const n = nosDoQuadro['ascensao-2']; if (n) { const a = areaLivre(); estado.zoom = 0.5; estado.x = a.x + a.w / 2 - (n.x + n.w / 2) * 0.5; estado.y = a.y + a.h / 2 - (n.y + n.h / 2) * 0.5; aplicarVista(false); } }
  if (ver === 'perto') centralizarNo(pedido.get('etapa') || 'A1', 1.05);
  if (ver === 'anotacoes') centralizarNo(pedido.get('etapa') || 'AU', 0.62);
  if (pedido.get('regiao')) { const i = quadros.findIndex(q => q.chave === pedido.get('regiao')); if (i >= 0) { indiceDoQuadro = i; enquadrarQuadro(quadros[i], false); mostrarProximo(); } }
  if (pedido.get('foco')) { const n = nosDoQuadro[pedido.get('foco')]; const z = parseFloat(pedido.get('zoom') || '0.6'); if (n) { const a = areaLivre(); estado.zoom = z; estado.x = a.x + a.w / 2 - (n.x + n.w / 2) * z; estado.y = a.y + a.h / 2 - (n.y + n.h / 2) * z; aplicarVista(false); } }
  else if (pedido.get('zoom')) { zoomEm(parseFloat(pedido.get('zoom')), vista.clientWidth / 2, vista.clientHeight / 2, false); }
  if (pedido.get('resposta') === 'aberta') painelResposta.open = true;
  if (pedido.get('abrir')) { centralizarNo(pedido.get('abrir'), 0.6); abrirGaveta(pedido.get('abrir')); }
  document.documentElement.classList.remove('wa-cloak');
  document.documentElement.dataset.pronto = '1';
}
Promise.all([
  document.fonts.load('700 16px "Work Sans"'), document.fonts.load('400 16px "Work Sans"'), document.fonts.load('900 16px Archivo'),
  document.fonts.load('16px "Covered By Your Grace"'), document.fonts.load('16px "Architects Daughter"'), document.fonts.load('16px "Nothing You Could Do"'),
  Promise.race([Promise.all(['wa-page', 'wa-button', 'wa-icon', 'wa-lightbox-item', 'wa-drawer'].map(n => customElements.whenDefined(n))), new Promise(r => setTimeout(r, 1500))]),
]).catch(() => {}).then(iniciar);
window.addEventListener('resize', () => atualizarMinimapa());
