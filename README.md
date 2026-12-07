# Funnel Hacking

<a name="english"></a>

<p align="center">
  <img src="docs/banner-en.jpg" alt="Funnel Hacking. You see all of them. None of them see you. Hackers do Marketing. A hooded figure with glowing red eyes behind a giant cracked red title, while a wall of sales pages and checkouts shatters into glass shards." width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Claude%20Code-skill-E0312B?style=flat-square&labelColor=111111" alt="Claude Code skill">
  <img src="https://img.shields.io/badge/macOS%20%C2%B7%20Windows-supported-E0312B?style=flat-square&labelColor=111111" alt="Runs on macOS and Windows">
  <img src="https://img.shields.io/badge/research%20objectives-7-E0312B?style=flat-square&labelColor=111111" alt="7 research objectives">
  <img src="https://img.shields.io/badge/board-opens%20offline-E0312B?style=flat-square&labelColor=111111" alt="The board opens offline">
</p>

<p align="center"><a href="#pt-br">Leia em português (Brasil)</a></p>

**See your competitor's whole funnel, from the ad to what comes after the checkout, without buying anything.**

![Animation recorded on the board. First, only the ad: what the ad shows you. The camera pulls back: what it hides, the link splits visitors, 60% to a quiz and 40% to a video. Both routes reach the same checkout: R$ 97. And the R$ 97 door climbs to R$ 12,000. The whole funnel, without buying anything.](docs/demonstracao-do-anuncio-ao-funil-inteiro-en.gif)

<sub>Recorded on the real board of the fictional sample case that ships with the project. Captions added, navigation bar hidden and interface text translated for this page: the board runs in Portuguese.</sub>

Your competitor shows you the R$ 97 door. Funnel Hacking shows you the staircase up to R$ 12,000.

Funnel Hacking is a Claude Code skill. Give it a niche or a public URL. It finds the competitors and the pages, photographs each page on desktop and mobile, reads the prices at checkout and puts everything on one board that opens offline on your computer.

## Install

**macOS · Terminal**

```bash
curl -fsSL https://raw.githubusercontent.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill/main/install.sh | bash
```

**Windows · PowerShell**

```powershell
irm https://raw.githubusercontent.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill/main/install.ps1 | iex
```

The installer checks what your computer is missing and adds it (Node.js and Claude Code; on macOS, Homebrew too). It places the skill in `~/.claude/skills/funnel-hacking` (on Windows, `%USERPROFILE%\.claude\skills\funnel-hacking`), downloads the browser used for the screenshots and writes the activation phrases into `~/.claude/CLAUDE.md`. It is done when the terminal prints `Funnel Hacking instalado com sucesso!`.

## Your first research

1. Open Claude Code and type `/funnel-hacking`.
2. Answer with the objective and the target. For example: *"Objective 4. Map the complete funnel of https://… and show the price at each step."*

When it finishes, open **Documents → Funnel Hacking → the folder with the target's name** and double-click `QUADRO-INFINITO-<TARGET>.html`. That is the board. One level up, `CASOS-HACKEADOS.html` lists every case you have researched.

## Two ways of working in the dark

### 1. You don't know who is outselling you

![Who is outselling you right now? Without Funnel Hacking: a shopkeeper, blindfolded and proud, polishing his one product while a long line forms at the competitor's door behind him. You "think" you know the market. With Funnel Hacking: the same man relaxed in an armchair, facing a wall with the whole market on it. 49 competitors in one real research run, the most scaled on top.](docs/cenario-nao-sabe-quem-vende-mais-en.jpg)

This is the worst place to be. You polish your own offer without knowing what is selling most in your market right now, or who is selling more than you.

Ask for objectives 1, 2 and 3. The skill lists the competitors of the niche, direct and indirect, and checks which ones are advertising. It scores the offers by signs of scale and ranks who is ahead. In one real research run it listed 49 competitors: 35 direct, 7 indirect and 7 that compete for the same attention.

### 2. You study the competitor by hand

![What happens after the sales page? Without Funnel Hacking: a man on his knees at dawn, eye on the keyhole of a giant vault door, pushing his credit card through a slot, receipts all over the floor. You "buy" to understand. With Funnel Hacking: the vault wide open and the same man walking in, hands in his pockets, with the pages of the funnel lit up inside. The whole funnel, without buying.](docs/cenario-pesquisa-na-mao-en.jpg)

You already know you have to study the competition. So you search by hand and find one, two, maybe three names. You spend hours on it and still see only the sales page. What happens after it stays behind the door: where the next links lead, what is offered there, how the money is really made. Sometimes the only way in is to buy the competitor's course.

Objectives 4 and 7 open that door. The skill finds the pages of the funnel, reads the prices and the extra offers at checkout, photographs every page on desktop and mobile, and never buys anything.

<sub>Illustrations. The 49 comes from a real research run by the author. The other numbers come from the skill's own instructions.</sub>

| | By hand | With Funnel Hacking |
|---|---|---|
| Competitors found | One, two, maybe three | Dozens in one run: 49 in a real research |
| What is selling now | A guess | Offers scored on 7 signs of scale and ranked |
| After the sales page | Hidden, unless you buy | Checkout, extra offers at payment and the pages that follow, mapped without buying |
| Money spent to look | The price of each competitor's course | None: the skill never buys |
| Finding the pages | You follow the links you can see | Sitemaps, `robots.txt` and 20+ search queries per domain |
| Screenshots | One by one, when you remember | Every page, full length, desktop and mobile |
| When a source blocks you | You stop | 7 or more alternate routes before it writes "not found" |
| Where it all ends up | Tabs, folders, a spreadsheet | One offline board per case |

## The 7 research objectives

Pick one, or run 1 → 2 → 3 in a row: each one feeds the next.

| # | You ask | You get |
|---|---|---|
| 1 | "Who are my competitors in this niche?" | The competitors of the niche, direct and indirect, each checked for signs of active advertising |
| 2 | "Which offers are scaled in this niche?" | Offers scored on 7 signs of scale, with the structure of each one: headline, price, bonuses, guarantee. You choose what goes to the boards (all, the top 3 or the top 5), and each company or expert gets its own dated board |
| 3 | "Who is the most scaled, and how do they operate?" | A ranking by scale and a deep file on the top 5 to 10: domains, traffic, tools, funnel pages, social presence, ads |
| 4 | "Map this competitor's complete funnel" | Every page found and classified, the flow with prices, the extra offers at checkout, and two screenshots per page |
| 5 | "Download this sales video" | The MP4, captured from players such as Vturb, ConverteAI, Bunny, Wistia, Vimeo and Voomly, with 5 methods in sequence, and its transcript: your API key first, then a tool you already have, then a local model |
| 6 | "Find this PDF, book or lead magnet" | A search across 20+ sources, validated links and the downloaded file, for material you are entitled to access |
| 7 | "Walk through this funnel" | A browser that goes page by page, fills forms with fictitious data, screenshots every step and stops at the checkout |

## What the board shows

Every case becomes one page you open with a double click, with no internet needed. A dock at the bottom takes you to each area: the funnel, the value ladder, the entry doors, the ads, the sales videos, the page-by-page walkthrough, the competitors and the most scaled ones. Click a product and a side drawer opens with a 20-question product sheet, each answer with its source. Order bumps sit under the step where they appear (any checkout, or an upsell page) as the checkbox the buyer sees, and one click opens all of them side by side. Pop-ups show as a small window: exit-intent ones above their page, lead-capture ones below it, with an arrow to where their button leads. In the case list, the ⋮ menu deletes a case after you confirm, sending its folder to the Trash.

![Board of the sample case: video ads lead to a link that splits visitors, 60% to a quiz and 40% to a sales video, and both routes meet at a R$ 97 checkout](docs/quadro-do-funil-en.jpg)

![Walkthrough area of the board: the quiz of the sample case shown screen by screen, with notes on how the quiz closes and what happens after the purchase](docs/prints-da-infiltracao-en.jpg)

<sub>Real board of the fictional sample case, interface text translated for this page. Original captures: <a href="docs/quadro-do-funil-pt.jpg">the funnel</a> and <a href="docs/prints-da-infiltracao-pt.jpg">the walkthrough</a>.</sub>

The board states what was seen and what was inferred, and flags what is technically broken, such as a checkout that is offline. It records what exists, with numbers and sources. What to do with it is your call.

## See the sample before installing

With Git and Node.js on your computer (tested with Node.js 22), these three lines download the project and build the board of the fictional case. No Claude account is needed.

```sh
git clone --depth 1 https://github.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill.git
cd Funnel-Hacking-Agent-Skill
node scripts/quadro/montar-quadro.js --caso assets/quadro-infinito/exemplo/funnel-hacking/clinica-sorriso-exemplo
```

The terminal prints `✅ Quadro montado:` followed by the path of the HTML file. Open it in your browser.

## Requirements

- Claude Code on macOS or Windows.
- Node.js. The installer adds it when it is missing.
- Internet for the research. The finished board opens offline.
- Only for objective 5 (sales videos): `yt-dlp` and `ffmpeg`.

## What ships, and what a research creates

**In the project**

| Path | Role |
|---|---|
| [`SKILL.md`](SKILL.md) | The instructions the agent follows, objective by objective |
| [`references/`](references/) | The method guide, the board guide, the 20-question product sheet and the fallback routes |
| [`scripts/`](scripts/) | The funnel crawler, the screenshot tool, the video downloader, the local transcriber, the search-query generator and the daily updater |
| [`scripts/quadro/`](scripts/quadro/) | The board builder (`montar-quadro.js`), its checker and the panel helper that opens the case list and deletes cases |
| [`assets/quadro-infinito/`](assets/quadro-infinito/) | The board engine, fonts, icons and the fictional sample case |
| [`tests/`](tests/) | Automated tests for the board, the installers and the updater (`npm install`, then `npm test`) |
| [`ferramentas-de-desenvolvimento/`](ferramentas-de-desenvolvimento/) | Maintainer tools: rebuild the bundled UI library and the sample case media. Not installed with the skill |

**Created by each research**, inside `Documents/Funnel Hacking/<target>/`

| Path | What it holds |
|---|---|
| `_estado.md` | The log of the research, used to resume it |
| `objetivo-N-…/` | The written reports of each objective |
| `screenshots/` | Two full-page images of every page: desktop and mobile |
| `swipefile/`, `vsls-capturados/` | Headlines and offers collected, and the downloaded videos |
| `quadro/` | The data sheet the board is built from |
| `QUADRO-INFINITO-<TARGET>.html` | The board of the case |

## Ground rules

- It never buys anything and never creates real accounts. Forms receive fictitious data, and the browser stops at checkout and login pages.
- It notes whether a page uses Meta or Google tracking, and never records the tracking IDs.
- It uses public sources only. Paid spy tools that require a login are out.
- Videos protected by DRM are not captured.
- The skill, its reports and the board are written in Brazilian Portuguese, and marketplace research is tuned to Brazilian platforms such as Hotmart, Kiwify, Eduzz and Monetizze. Page discovery and screenshots work on any public URL.

## Updates

With internet, the installed skill looks for a new version once a day and updates itself.

## Author

Method and skill by **Hackers do Marketing**.

---

<a name="pt-br"></a>

# Funnel Hacking em português

<p align="center">
  <img src="docs/banner-pt.jpg" alt="Funnel Hacking. Você vê todos eles. Nenhum deles vê você. Hackers do Marketing. Uma figura encapuzada de olhos vermelhos atrás de um título vermelho gigante e rachado, enquanto uma vitrine de páginas de venda e checkouts explode em cacos de vidro." width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Claude%20Code-skill-E0312B?style=flat-square&labelColor=111111" alt="Skill para Claude Code">
  <img src="https://img.shields.io/badge/Mac%20%C2%B7%20Windows-funciona-E0312B?style=flat-square&labelColor=111111" alt="Funciona no Mac e no Windows">
  <img src="https://img.shields.io/badge/objetivos%20de%20pesquisa-7-E0312B?style=flat-square&labelColor=111111" alt="7 objetivos de pesquisa">
  <img src="https://img.shields.io/badge/quadro-abre%20sem%20internet-E0312B?style=flat-square&labelColor=111111" alt="O quadro abre sem internet">
</p>

<p align="center"><a href="#english">Read in English</a></p>

**Veja o funil inteiro do seu concorrente, do anúncio até o que vem depois do checkout, sem comprar nada.**

![Animação gravada no quadro. Primeiro, só o anúncio: o que o anúncio te mostra. A câmera recua: o que ele esconde, o link divide os visitantes, 60% para um quiz e 40% para um vídeo. Os dois caminhos chegam ao mesmo checkout: R$ 97. E a porta de R$ 97 sobe para R$ 12.000. O funil inteiro, sem comprar nada.](docs/demonstracao-do-anuncio-ao-funil-inteiro-pt.gif)

<sub>Gravado no quadro real do caso fictício de exemplo que vem no projeto. As legendas foram acrescentadas e a barra de navegação foi escondida para a gravação.</sub>

Seu concorrente te mostra a porta de R$ 97. A Funnel Hacking te mostra a escada até R$ 12.000.

A Funnel Hacking é uma skill para Claude Code. Entregue um nicho ou um endereço público. Ela acha os concorrentes e as páginas, fotografa cada página no computador e no celular, lê os preços no checkout e junta tudo num quadro que abre no seu computador, sem internet.

## Instalação

**Mac · Terminal**

```bash
curl -fsSL https://raw.githubusercontent.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill/main/install.sh | bash
```

**Windows · PowerShell**

```powershell
irm https://raw.githubusercontent.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill/main/install.ps1 | iex
```

O instalador confere o que falta no seu computador e instala (Node.js e Claude Code; no Mac, também o Homebrew). Ele coloca a skill em `~/.claude/skills/funnel-hacking` (no Windows, `%USERPROFILE%\.claude\skills\funnel-hacking`), baixa o navegador usado nos prints e grava as frases de ativação em `~/.claude/CLAUDE.md`. Terminou quando o terminal mostrar `Funnel Hacking instalado com sucesso!`.

## Sua primeira pesquisa

1. Abra o Claude Code e digite `/funnel-hacking`.
2. Responda com o objetivo e o alvo. Por exemplo: *"Objetivo 4. Mapeie o funil completo de https://… e mostre o preço em cada etapa."*

Quando terminar, abra **Documentos → Funnel Hacking → a pasta com o nome do alvo** e dê dois cliques em `QUADRO-INFINITO-<ALVO>.html`. Esse é o quadro. Na pasta de cima, `CASOS-HACKEADOS.html` lista todos os casos que você já pesquisou.

## Dois jeitos de trabalhar no escuro

### 1. Você não sabe quem está vendendo mais que você

![Quem está vendendo mais que você agora? Sem a Funnel Hacking: um lojista de olhos vendados, orgulhoso, caprichando no único produto do balcão enquanto uma fila enorme se forma na porta do concorrente, atrás dele. Você "acha" que conhece o mercado. Com a Funnel Hacking: o mesmo homem relaxado numa poltrona, diante de uma parede com o mercado inteiro. 49 concorrentes numa única pesquisa real, os mais escalados no topo.](docs/cenario-nao-sabe-quem-vende-mais-pt.jpg)

Este é o pior lugar para estar. Você capricha na sua oferta sem saber o que está vendendo mais no seu mercado agora, nem quem está vendendo mais do que você.

Peça os objetivos 1, 2 e 3. A skill lista os concorrentes do nicho, diretos e indiretos, e confere quais estão anunciando. Ela pontua as ofertas pelos sinais de escala e ranqueia quem está na frente. Numa pesquisa real, ela listou 49 concorrentes: 35 diretos, 7 indiretos e 7 que disputam a mesma atenção.

### 2. Você pesquisa o concorrente na mão

![O que acontece depois da página de vendas? Sem a Funnel Hacking: um homem ajoelhado de madrugada, olho no buraco da fechadura de um cofre gigante, enfiando o cartão de crédito numa fenda, com recibos pelo chão. Você "compra" para entender. Com a Funnel Hacking: o cofre escancarado e o mesmo homem entrando de mãos nos bolsos, com as páginas do funil iluminadas lá dentro. O funil inteiro, sem comprar nada.](docs/cenario-pesquisa-na-mao-pt.jpg)

Você já sabe que precisa estudar a concorrência. Então pesquisa na mão e acha um, dois, talvez três nomes. Gasta horas nisso e continua vendo só a página de vendas. O que acontece depois dela fica atrás da porta: para onde vão os próximos links, o que é oferecido ali, como o dinheiro é ganho de verdade. Às vezes o único jeito de entrar é comprar o curso do concorrente.

Os objetivos 4 e 7 abrem essa porta. A skill acha as páginas do funil, lê os preços e as ofertas extras do checkout, fotografa cada página no computador e no celular, e nunca compra nada.

<sub>Ilustrações. O 49 vem de uma pesquisa real do autor. Os outros números vêm das instruções da própria skill.</sub>

| | Na mão | Com a Funnel Hacking |
|---|---|---|
| Concorrentes encontrados | Um, dois, talvez três | Dezenas de uma vez: 49 numa pesquisa real |
| O que está vendendo agora | Um palpite | Ofertas pontuadas em 7 sinais de escala e ranqueadas |
| Depois da página de vendas | Escondido, a não ser que você compre | Checkout, ofertas extras no pagamento e as páginas seguintes, mapeados sem comprar |
| Dinheiro gasto para olhar | O preço do curso de cada concorrente | Nenhum: a skill nunca compra |
| Achar as páginas | Você segue os links que consegue ver | Sitemaps, `robots.txt` e mais de 20 buscas por domínio |
| Prints | Um por um, quando você lembra | Toda página, inteira, no computador e no celular |
| Quando uma fonte bloqueia | Você para | 7 ou mais rotas alternativas antes de escrever "não encontrado" |
| Onde tudo vai parar | Abas, pastas, uma planilha | Um quadro offline por caso |

## Os 7 objetivos de pesquisa

Escolha um, ou rode 1 → 2 → 3 em sequência: cada um alimenta o seguinte.

| # | Você pede | Você recebe |
|---|---|---|
| 1 | "Quem são meus concorrentes neste nicho?" | Os concorrentes do nicho, diretos e indiretos, cada um conferido por sinais de anúncio ativo |
| 2 | "Quais ofertas estão escaladas neste nicho?" | Ofertas pontuadas em 7 sinais de escala, com a estrutura de cada uma: headline, preço, bônus, garantia. Você escolhe o que vai para os quadros (todas, as 3 ou as 5 mais escaladas), e cada empresa ou especialista ganha um quadro próprio, com data |
| 3 | "Quem está mais escalado e como opera?" | Um ranking por escala e um dossiê profundo dos 5 a 10 primeiros: domínios, tráfego, ferramentas, páginas do funil, redes sociais, anúncios |
| 4 | "Mapeie o funil completo deste concorrente" | Cada página achada e classificada, o fluxo com os preços, as ofertas extras do checkout e dois prints por página |
| 5 | "Baixe esta VSL" | O MP4, capturado de players como Vturb, ConverteAI, Bunny, Wistia, Vimeo e Voomly, com 5 métodos em sequência, e a transcrição: primeiro pela sua chave de API, depois por uma ferramenta que você já tem, depois por um modelo baixado |
| 6 | "Busque este PDF, livro ou isca" | Uma busca em mais de 20 fontes, links validados e o arquivo baixado, para material que você tem direito de acessar |
| 7 | "Infiltre este funil" | Um navegador que anda página por página, preenche formulários com dados fictícios, tira print de cada etapa e para no checkout |

## O que o quadro mostra

Cada caso vira uma página que abre com dois cliques, sem precisar de internet. Uma barra embaixo leva a cada área: o funil, a escada de valor, as portas de entrada, os anúncios, as VSLs, a infiltração com prints, os concorrentes e os mais escalados. Clique num produto e abre uma gaveta lateral com a ficha de 20 perguntas daquele produto, cada resposta com a fonte. Os order bumps ficam embaixo da etapa onde aparecem (qualquer checkout ou uma página de upsell), como a caixa de marcar que o comprador vê, e um clique abre todos eles juntos. Os pop-ups aparecem como uma janelinha: o de intenção de saída acima da página, o de captura embaixo dela, com a seta para onde o botão deles leva. Na lista de casos, o menu ⋮ exclui um caso depois de você confirmar, mandando a pasta para a Lixeira.

![Quadro do caso de exemplo: anúncios em vídeo levam a um link que divide os visitantes, 60% para um quiz e 40% para um vídeo de vendas, e os dois caminhos se encontram num checkout de R$ 97](docs/quadro-do-funil-pt.jpg)

![Área de infiltração do quadro: o quiz do caso de exemplo mostrado tela por tela, com notas sobre como o quiz fecha e o que acontece depois da compra](docs/prints-da-infiltracao-pt.jpg)

<sub>Quadro real, montado com o caso fictício de exemplo que vem no projeto.</sub>

O quadro diz o que foi visto e o que foi deduzido, e aponta o que está tecnicamente quebrado, como um checkout fora do ar. Ele registra o que existe, com número e fonte. O que fazer com isso é decisão sua.

## Veja o exemplo antes de instalar

Com Git e Node.js no computador (testado com Node.js 22), estas três linhas baixam o projeto e montam o quadro do caso fictício. Não precisa de conta no Claude.

```sh
git clone --depth 1 https://github.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill.git
cd Funnel-Hacking-Agent-Skill
node scripts/quadro/montar-quadro.js --caso assets/quadro-infinito/exemplo/funnel-hacking/clinica-sorriso-exemplo
```

O terminal mostra `✅ Quadro montado:` seguido do caminho do arquivo HTML. Abra esse arquivo no navegador.

## Requisitos

- Claude Code no Mac ou no Windows.
- Node.js. O instalador coloca quando falta.
- Internet para pesquisar. O quadro pronto abre sem internet.
- Só para o objetivo 5 (VSLs): `yt-dlp` e `ffmpeg`.

## O que vem no projeto e o que cada pesquisa cria

**No projeto**

| Caminho | Função |
|---|---|
| [`SKILL.md`](SKILL.md) | As instruções que o agente segue, objetivo por objetivo |
| [`references/`](references/) | O guia do método, o guia do quadro, a ficha de 20 perguntas do produto e as rotas alternativas |
| [`scripts/`](scripts/) | O navegador de funis, a ferramenta de prints, o baixador de vídeo, o transcritor local, o gerador de buscas e o atualizador diário |
| [`scripts/quadro/`](scripts/quadro/) | O montador do quadro (`montar-quadro.js`), o conferidor e o ajudante do painel, que abre a lista de casos e exclui casos |
| [`assets/quadro-infinito/`](assets/quadro-infinito/) | O motor do quadro, fontes, ícones e o caso fictício de exemplo |
| [`tests/`](tests/) | Testes automáticos do quadro, dos instaladores e do atualizador (`npm install` e depois `npm test`) |
| [`ferramentas-de-desenvolvimento/`](ferramentas-de-desenvolvimento/) | Ferramentas de quem mantém o projeto: refazem a biblioteca visual embutida e as mídias do caso de exemplo. Não são instaladas com a skill |

**Criado por cada pesquisa**, dentro de `Documentos/Funnel Hacking/<alvo>/`

| Caminho | O que guarda |
|---|---|
| `_estado.md` | O registro da pesquisa, usado para retomar |
| `objetivo-N-…/` | Os relatórios escritos de cada objetivo |
| `screenshots/` | Duas imagens inteiras de cada página: computador e celular |
| `swipefile/`, `vsls-capturados/` | Headlines e ofertas coletadas, e os vídeos baixados |
| `quadro/` | A ficha de dados que alimenta o quadro |
| `QUADRO-INFINITO-<ALVO>.html` | O quadro do caso |

## Regras do jogo

- Nunca compra nada e nunca cria conta de verdade. Formulários recebem dados fictícios, e o navegador para nas páginas de checkout e de login.
- Anota se a página usa rastreio da Meta ou do Google, e nunca registra os números de identificação desse rastreio.
- Usa só fontes públicas. Ferramentas pagas de espionagem que exigem login ficam de fora.
- Vídeos protegidos por DRM não são capturados.
- A skill, os relatórios e o quadro são escritos em português do Brasil, e a pesquisa em plataformas é voltada às brasileiras, como Hotmart, Kiwify, Eduzz e Monetizze. A descoberta de páginas e os prints funcionam em qualquer endereço público.

## Atualizações

Com internet, a skill se atualiza sozinha uma vez por dia, se houver versão nova.

## Autor

Método e skill da **Hackers do Marketing**.
