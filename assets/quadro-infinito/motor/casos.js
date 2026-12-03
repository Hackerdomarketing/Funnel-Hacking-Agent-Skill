/* =====================================================================
   CASOS HACKEADOS — monta a lista a partir de CASOS (lido das pastas pelo montar-lista-de-casos.js)
   So o ULTIMO QUADRO MONTADO (o caso mais recente que tem quadro novo) vem em destaque; os outros em cartoes pequenos por mes (do mais recente ao mais antigo).
   Cada cartao com quadro novo tem UM botao, "Entrar no quadro" (link direto, sem menu); sem quadro, so o aviso.
   ===================================================================== */
// (o 'use strict' fica no inicio do <script> de casos-hackeados.html: so vale como primeira instrucao do script)
const CACHE_DE_ICONES = {};
function enderecoDoIcone(nome) {
  if (CACHE_DE_ICONES[nome]) return CACHE_DE_ICONES[nome];
  const i = ICONES[nome] || ICONES['circle-question'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${i[0]} ${i[1]}" fill="currentColor"><path d="${i[2]}"/></svg>`;
  return (CACHE_DE_ICONES[nome] = 'data:image/svg+xml,' + encodeURIComponent(svg));
}
window.registerIconLibrary('default', { resolver: nome => enderecoDoIcone(nome) });
// Os icones fixos do HTML ganham o nome so AGORA, depois de registrar a biblioteca: com o nome ja no HTML, a Web Awesome
// tentaria buscar o icone na internet (Font Awesome Kit) antes do registro. Assim nada sai da pagina.
document.querySelectorAll('wa-icon[data-icone]').forEach(i => i.setAttribute('name', i.dataset.icone));

function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const dataBR = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';
const semAcento = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// O botao faz UMA coisa: entrar no quadro infinito do caso (link direto, sem menu). Sem quadro novo, nao ha botao.
function botaoEntrar(caso, principal) {
  const quadro = caso.entradas.find(e => e.rotulo === 'Abrir quadro');
  if (!caso.quadroNovo || !quadro) return '';
  return `<wa-button class="botao-entrar${principal ? ' botao-principal' : ''}" href="${esc(quadro.href)}" size="${principal ? 'm' : 's'}"
    variant="${principal ? 'brand' : 'neutral'}" appearance="${principal ? 'accent' : 'filled-outlined'}" aria-label="${esc('Entrar no quadro de ' + caso.nome)}">
    <wa-icon slot="start" name="right-to-bracket"></wa-icon>Entrar no quadro</wa-button>`;
}
function numeros(caso) {
  if (!caso.numeros.length) return '';
  return `<div class="numeros-caso">${caso.numeros.map(([v, r, alerta]) => `<span class="item-numero${alerta ? ' alerta' : ''}"><b>${esc(v)}</b> ${esc(r)}</span>`).join('')}</div>`;
}
// nome e empresa: endereco de site nao vira titulo em caixa alta (fica como foi escrito / em minusculo)
function nomeDoCaso(c, grande) {
  return `<h3 class="nome-caso${grande ? ' grande' : ''}${c.nomeEDominio ? ' dominio' : ''}">${esc(c.nome)}</h3>`;
}
function empresaDoCaso(c) {
  return c.empresa ? `<div class="empresa-caso${c.empresaEDominio ? ' dominio' : ''}">${esc(c.empresa)}</div>` : '';
}
function estadoDoQuadro(c) {
  const temQuadroAntigo = c.entradas.some(e => / antigo$/.test(e.rotulo || ''));
  return `<span class="estado-quadro">${temQuadroAntigo ? 'quadro antigo · novo ainda não montado' : 'quadro novo ainda não montado'}</span>`;
}
const textoDeBusca = c => esc(semAcento([c.nome, c.empresa, c.descricao].join(' ')));

// "Último quadro montado": o caso mais recente COM quadro novo (marcado pelo montador em c.destaque). O unico cartao grande.
function cartaoDestaque(c) {
  return `<wa-card class="cartao-caso destaque" data-busca="${textoDeBusca(c)}">
    <div class="linha-destaque">
      <div class="texto-destaque">
        <div class="selos"><wa-badge variant="neutral" appearance="outlined" pill>Último quadro montado</wa-badge>${c.quadroNovo ? '<wa-badge variant="neutral" appearance="filled" pill><wa-icon name="layer-group"></wa-icon> Quadro novo</wa-badge>' : ''}</div>
        <div class="nomes">${nomeDoCaso(c, true)}${empresaDoCaso(c)}</div>
        ${c.descricao ? `<p class="descricao-caso">${esc(c.descricao)}</p>` : ''}
        ${numeros(c)}
        <div class="data-caso"><wa-icon name="clock"></wa-icon>${c.atualizado ? `Pesquisa de ${dataBR(c.atualizado)}` : 'sem data registrada'}</div>
      </div>
      <div class="acao-destaque">${botaoEntrar(c, true)}<span class="dica-acao">${c.quadroNovo ? 'Abre o quadro do caso' : 'quadro novo ainda não montado'}</span></div>
    </div>
  </wa-card>`;
}
function cartaoCaso(c) {
  return `<wa-card class="cartao-caso" data-busca="${textoDeBusca(c)}">
    <div class="nomes">${nomeDoCaso(c, false)}${empresaDoCaso(c)}</div>
    ${c.descricao ? `<p class="descricao-caso">${esc(c.descricao)}</p>` : ''}
    ${numeros(c)}
    <div class="pe-caso">
      <span class="data-caso"><wa-icon name="clock"></wa-icon>${c.atualizado ? dataBR(c.atualizado) : 'sem data registrada'}</span>
      ${c.quadroNovo ? botaoEntrar(c, false) : estadoDoQuadro(c)}
    </div>
  </wa-card>`;
}

// CASOS ja vem do mais recente ao mais antigo. Destaque = o mais recente COM quadro novo (marcado pelo montador);
// todos os outros, com ou sem quadro, em grupos por mes, na mesma ordem
function montarLista() {
  const lista = document.getElementById('lista');
  const ultimo = CASOS.find(c => c.destaque);
  const resto = CASOS.filter(c => c !== ultimo);
  let html = ultimo ? `<section class="grupo" data-grupo="destaque"><h2 class="rotulo rotulo-grupo">Último quadro montado</h2>${cartaoDestaque(ultimo)}</section>` : '';
  const meses = [...new Set(resto.map(c => c.mes))];
  meses.forEach(mes => {
    const deste = resto.filter(c => c.mes === mes);
    html += `<section class="grupo"><h2 class="rotulo rotulo-grupo">${esc(mes)}<span class="quantos">${deste.length} ${deste.length > 1 ? 'casos' : 'caso'}</span></h2>
      <div class="grade-casos">${deste.map(cartaoCaso).join('')}</div></section>`;
  });
  lista.innerHTML = html;
  document.getElementById('contagem').innerHTML = `<b>${CASOS.length} ${CASOS.length === 1 ? 'caso' : 'casos'}</b> · do mais recente ao mais antigo`;
  document.getElementById('rodape').textContent = `Lido das pastas de ${PASTA_RAIZ} (sem alterar nada) em ${GERADO_EM}.`;
}

/* ---------- MODO CLARO / NOTURNO: sempre abre no noturno; o claro vale so durante a visita (nada e lembrado) ---------- */
const ICONE_SOL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>';
const ICONE_LUA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z"/></svg>';
function aplicarTema(claro) {
  const raiz = document.documentElement;
  raiz.classList.toggle('modo-claro', claro);
  raiz.classList.toggle('wa-dark', !claro);
  raiz.classList.toggle('wa-light', claro);
  const botaoDoTema = document.getElementById('botao-tema'); if (!botaoDoTema) return;
  botaoDoTema.querySelector('.icone-tema').innerHTML = claro ? ICONE_LUA : ICONE_SOL;
  botaoDoTema.querySelector('.texto-tema').textContent = claro ? 'Modo noturno' : 'Modo claro';
}
try { localStorage.removeItem('quadro-modo-claro'); } catch (e) { /* sem memoria */ }
aplicarTema(false);
document.getElementById('botao-tema')?.addEventListener('click', () => aplicarTema(!document.documentElement.classList.contains('modo-claro')));

function filtrar(texto) {
  const busca = semAcento(texto).trim();
  let visiveis = 0;
  document.querySelectorAll('.cartao-caso').forEach(c => {
    const mostra = !busca || c.dataset.busca.includes(busca);
    c.hidden = !mostra;
    if (mostra) visiveis++;
  });
  document.querySelectorAll('.grupo').forEach(g => { g.hidden = !g.querySelector('.cartao-caso:not([hidden])'); });
  document.getElementById('nada').hidden = visiveis > 0;
  document.getElementById('contagem').innerHTML = busca ? `<b>${visiveis} de ${CASOS.length} casos</b> · busca: “${esc(texto.trim())}”` : `<b>${CASOS.length} ${CASOS.length === 1 ? 'caso' : 'casos'}</b> · do mais recente ao mais antigo`;
}

montarLista();
const busca = document.getElementById('busca');
['input', 'wa-clear'].forEach(ev => busca.addEventListener(ev, () => filtrar(busca.value || '')));
Promise.all([document.fonts.load('400 16px "Work Sans"'), document.fonts.load('16px Oswald'),
  Promise.race([Promise.all(['wa-button', 'wa-card'].map(n => customElements.whenDefined(n))), new Promise(r => setTimeout(r, 1500))])])
  .catch(() => {}).then(() => { document.documentElement.classList.remove('wa-cloak'); document.documentElement.dataset.pronto = '1'; });
