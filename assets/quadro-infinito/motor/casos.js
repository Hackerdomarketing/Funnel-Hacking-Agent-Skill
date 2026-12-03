/* =====================================================================
   CASOS HACKEADOS — monta a lista a partir de CASOS (lido das pastas pelo montar-lista-de-casos.js)
   O caso com quadro novo vem primeiro, em destaque; os outros em grupos por mes (do mais recente ao mais antigo).
   Cada cartao tem o menu "Entrar" (wa-dropdown): cada item e um link (para o quadro numa regiao, quadro antigo,
   mapa do funil em texto ou a pasta do caso).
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

function menuEntrar(caso, principal) {
  const itens = caso.entradas.map(e => e.separador ? '<wa-divider></wa-divider>'
    : `<wa-dropdown-item href="${esc(e.href)}"><wa-icon slot="icon" name="${e.icone}"></wa-icon>${esc(e.rotulo)}</wa-dropdown-item>`).join('');
  return `<wa-dropdown class="menu-entrar" placement="bottom-end" distance="6">
    <wa-button slot="trigger" size="${principal ? 'm' : 's'}" variant="${principal ? 'brand' : 'neutral'}" appearance="${principal ? 'accent' : 'filled-outlined'}" with-caret
      class="${principal ? 'botao-principal' : 'botao'}" aria-label="${esc((principal ? 'Entrar no quadro de ' : 'Abrir material de ') + caso.nome)}">
      <wa-icon slot="start" name="right-to-bracket"></wa-icon>${principal ? 'Entrar no quadro' : 'Entrar'}</wa-button>
    ${itens}</wa-dropdown>`;
}
function numeros(caso) {
  if (!caso.numeros.length) return '';
  return `<div class="numeros-caso">${caso.numeros.map(([v, r, alerta]) => `<span class="item-numero${alerta ? ' alerta' : ''}"><b>${esc(v)}</b> ${esc(r)}</span>`).join('')}</div>`;
}
function cartaoDestaque(c, ultimo) {
  return `<wa-card class="cartao-caso destaque" data-busca="${esc(semAcento([c.nome, c.empresa, c.descricao].join(' ')))}">
    <div class="linha-destaque">
      <div class="texto-destaque">
        <div class="selos">${ultimo ? '<wa-badge variant="neutral" appearance="outlined" pill>Último caso</wa-badge>' : ''}<wa-badge variant="neutral" appearance="filled" pill><wa-icon name="layer-group"></wa-icon> Quadro novo</wa-badge></div>
        <h3 class="nome-caso grande">${esc(c.nome)}${c.empresa ? `<span class="empresa-caso">${esc(c.empresa)}</span>` : ''}</h3>
        <p class="descricao-caso">${esc(c.descricao)}</p>
        ${numeros(c)}
        <div class="data-caso"><wa-icon name="clock"></wa-icon>Pesquisa de ${dataBR(c.atualizado)}</div>
      </div>
      <div class="acao-destaque">${menuEntrar(c, true)}<span class="dica-acao">Abre o quadro do caso</span></div>
    </div>
  </wa-card>`;
}
function cartaoCaso(c) {
  const temQuadroAntigo = c.entradas.some(e => / antigo$/.test(e.rotulo || ''));
  return `<wa-card class="cartao-caso" data-busca="${esc(semAcento([c.nome, c.empresa, c.descricao].join(' ')))}">
    <div class="cabeca-caso">
      <div class="nomes"><h3 class="nome-caso">${esc(c.nome)}</h3>${c.empresa ? `<div class="empresa-caso">${esc(c.empresa)}</div>` : ''}</div>
      ${menuEntrar(c, false)}
    </div>
    ${c.descricao ? `<p class="descricao-caso">${esc(c.descricao)}</p>` : ''}
    ${numeros(c)}
    <div class="pe-caso">
      <span class="data-caso"><wa-icon name="clock"></wa-icon>${c.atualizado ? dataBR(c.atualizado) : 'sem data registrada'}</span>
      <span class="estado-quadro">${temQuadroAntigo ? 'quadro antigo · novo ainda não montado' : 'quadro novo ainda não montado'}</span>
    </div>
  </wa-card>`;
}

function montarLista() {
  const lista = document.getElementById('lista');
  const destaque = CASOS.filter(c => c.quadroNovo), resto = CASOS.filter(c => !c.quadroNovo);
  let html = destaque.length ? `<section class="grupo" data-grupo="destaque"><h2 class="rotulo rotulo-grupo">${destaque.length > 1 ? 'Casos com quadro novo' : 'Último caso hackeado'}</h2>${destaque.map((c, i) => cartaoDestaque(c, i === 0)).join('')}</section>` : '';
  const meses = [...new Set(resto.map(c => c.mes))];
  meses.forEach(mes => {
    const deste = resto.filter(c => c.mes === mes);
    html += `<section class="grupo"><h2 class="rotulo rotulo-grupo">${esc(mes)}<span class="quantos">${deste.length} ${deste.length > 1 ? 'casos' : 'caso'}</span></h2>
      <div class="grade-casos">${deste.map(cartaoCaso).join('')}</div></section>`;
  });
  lista.innerHTML = html;
  document.getElementById('contagem').innerHTML = `<b>${CASOS.length} casos</b> · do mais recente ao mais antigo`;
  document.getElementById('rodape').textContent = `Lido das pastas de funnel-hacking/ (sem alterar nada) em ${GERADO_EM}. Números = arquivos salvos em cada caso.`;
}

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
  document.getElementById('contagem').innerHTML = busca ? `<b>${visiveis} de ${CASOS.length} casos</b> · busca: “${esc(texto.trim())}”` : `<b>${CASOS.length} casos</b> · do mais recente ao mais antigo`;
}

montarLista();
const busca = document.getElementById('busca');
['input', 'wa-clear'].forEach(ev => busca.addEventListener(ev, () => filtrar(busca.value || '')));
Promise.all([document.fonts.load('400 16px "Work Sans"'), document.fonts.load('16px Oswald'),
  Promise.race([Promise.all(['wa-button', 'wa-card', 'wa-dropdown'].map(n => customElements.whenDefined(n))), new Promise(r => setTimeout(r, 1500))])])
  .catch(() => {}).then(() => { document.documentElement.classList.remove('wa-cloak'); document.documentElement.dataset.pronto = '1'; });
