/* Componentes da Web Awesome Core 3.15.0 (licenca MIT) que entram no pacote embutido.
   So o que o quadro usa; o esbuild junta tudo num arquivo so.
   - wa-page: moldura da pagina (cabecalho + menu lateral que vira gaveta no celular).
   - wa-button / wa-button-group: todos os botoes (zoom, vista, menu, "leva para", transcricao).
   - wa-icon (+ registerIconLibrary): icones Font Awesome Free embutidos, sem internet.
   - wa-badge / wa-tag: selos de estado e fichas. wa-tooltip: dicas. wa-divider: divisorias.
   - wa-details: "Resposta desta pesquisa" (recolhivel). wa-card: cartoes de pagina e de material, minimapa.
   - wa-callout: post-its, aviso de promessa quebrada e estado vazio.
   - wa-progress-bar: barra da variante da frente nas pilhas de sorteio.
   - wa-drawer: ficha da etapa (foco preso, Esc, Fechar). wa-lightbox: tela cheia de midia.
   - wa-dropdown / wa-dropdown-item: menu "Entrar" de cada cartao da lista de casos (CASOS-HACKEADOS.html).
   - wa-input: caixa de busca da lista de casos.
   - A traducao em portugues faz os textos internos ("Fechar", "Proximo", "1 de 8") sairem em portugues. */
import { registerIconLibrary } from '@awesome.me/webawesome/dist/components/icon/library.js';
import '@awesome.me/webawesome/dist/translations/pt.js';
import '@awesome.me/webawesome/dist/components/page/page.js';
import '@awesome.me/webawesome/dist/components/button/button.js';
import '@awesome.me/webawesome/dist/components/button-group/button-group.js';
import '@awesome.me/webawesome/dist/components/icon/icon.js';
import '@awesome.me/webawesome/dist/components/badge/badge.js';
import '@awesome.me/webawesome/dist/components/tag/tag.js';
import '@awesome.me/webawesome/dist/components/tooltip/tooltip.js';
import '@awesome.me/webawesome/dist/components/divider/divider.js';
import '@awesome.me/webawesome/dist/components/details/details.js';
import '@awesome.me/webawesome/dist/components/card/card.js';
import '@awesome.me/webawesome/dist/components/callout/callout.js';
import '@awesome.me/webawesome/dist/components/drawer/drawer.js';
import '@awesome.me/webawesome/dist/components/lightbox/lightbox.js';
import '@awesome.me/webawesome/dist/components/lightbox-item/lightbox-item.js';
import '@awesome.me/webawesome/dist/components/progress-bar/progress-bar.js';
import '@awesome.me/webawesome/dist/components/dropdown/dropdown.js';
import '@awesome.me/webawesome/dist/components/dropdown-item/dropdown-item.js';
import '@awesome.me/webawesome/dist/components/input/input.js';
window.registerIconLibrary = registerIconLibrary;
