# Licencas das pecas de terceiros

Tudo o que o quadro infinito usa vem embutido na skill. Nada e baixado na hora de montar ou de abrir o quadro.
A versao Pro da Web Awesome nao e usada.

| Peca | Versao | Licenca | Onde fica | Arquivo da licenca |
|------|--------|---------|-----------|--------------------|
| Web Awesome (versao gratis) | 3.15.0 | MIT | `vendor/web-awesome.min.js`, `vendor/web-awesome.min.css` | `vendor/LICENSE-web-awesome.txt` |
| Font Awesome Free (icones) | 7.x (conjunto embutido na Web Awesome 3.15.0 + conjunto do prototipo) | Icones CC BY 4.0, fontes OFL 1.1, codigo MIT | `icones/font-awesome-free.json` | `icones/LICENSE-font-awesome.txt` |
| Rough.js | 4.6.6 | MIT (Preet Shihn) | dentro de `marcas/bibliotecas-das-marcas.js` | texto MIT abaixo |
| Perfect Arrows | 0.3.7 | MIT (Steve Ruiz) | dentro de `marcas/bibliotecas-das-marcas.js` | texto MIT abaixo |
| Peel.js | 1.0.1 | MIT (Andrew Plummer) | dentro de `marcas/bibliotecas-das-marcas.js` | texto MIT abaixo |
| Archivo | Google Fonts | SIL OFL 1.1 | `fontes/archivo-*.woff2` | `fontes/OFL.txt` |
| Work Sans | Google Fonts | SIL OFL 1.1 | `fontes/work-sans-latin.woff2` | `fontes/OFL.txt` |
| Oswald | 2.002 (Regular) | SIL OFL 1.1 | `fontes/oswald-regular.ttf` | `fontes/OFL.txt` |
| Covered By Your Grace | Google Fonts | SIL OFL 1.1 | `fontes/covered-by-your-grace-*.woff2` | `fontes/OFL.txt` |
| Architects Daughter | Google Fonts | SIL OFL 1.1 | `fontes/architects-daughter-*.woff2` | `fontes/OFL.txt` |
| Nothing You Could Do | Google Fonts | SIL OFL 1.1 | `fontes/nothing-you-could-do-*.woff2` | `fontes/OFL.txt` |

O logo `logo-hackers-do-marketing.png` e da propria marca Hackers do Marketing (nao e de terceiros).

## Texto da licenca MIT (Rough.js, Perfect Arrows, Peel.js)

Copyright (c) 2019 Preet Shihn (Rough.js)
Copyright (c) 2020 Steve Ruiz (Perfect Arrows)
Copyright (c) Andrew Plummer (Peel.js)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of
the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Como o pacote foi gerado

`ferramentas-de-desenvolvimento/empacotar-web-awesome.js` (so para quem mantem a skill) empacota a Web Awesome com o esbuild
(MIT), junta os icones extras e copia as pecas aprovadas. Quem usa a skill nao precisa rodar nada disso.

| Dependências embutidas na Web Awesome (Lit, Floating UI etc.) | — | BSD-3 / MIT | as licenças ficam no fim de `vendor/web-awesome.min.js` |
