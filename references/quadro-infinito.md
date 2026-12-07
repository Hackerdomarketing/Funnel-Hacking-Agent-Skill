# Quadro infinito — guia para preencher a ficha e montar o painel do caso

Este guia é para uma IA que nunca viu o painel. Leia inteiro antes de escrever o primeiro arquivo.
Exemplo completo e fictício (use como modelo de TODO campo):
`assets/quadro-infinito/exemplo/funnel-hacking/clinica-sorriso-exemplo/` (caso "Dra. Exemplo · Clínica Sorriso Exemplo")
e a ponta `assets/quadro-infinito/exemplo/funnel-hacking/laboratorio-exemplo/`.

## 1. O que é

O **quadro infinito** é o painel visual de UM caso pesquisado: uma página HTML única
(`<alvo>/QUADRO-INFINITO-<ALVO>.html`) que abre com dois cliques, sem internet, e mostra o funil inteiro (etapas,
ligações, preços, promessas, prints, vídeos, transcrições, escada de valor, anúncios, VSLs, concorrentes, pontas e as
marcas à mão). A lista de todos os casos fica em `[pasta-do-funnel-hacking]/CASOS-HACKEADOS.html` (refeita a cada montagem).

`[pasta-do-funnel-hacking]` = a pasta fixa onde mora TODA pesquisa e TODO painel: a pasta Documentos do usuário +
`Funnel Hacking` (Mac: `~/Documents/Funnel Hacking`; Windows: a pasta Documentos de verdade, mesmo no OneDrive). Para
saber o caminho completo (e criá-la na primeira vez), rode `node [base-da-skill]/scripts/quadro/pasta-do-funnel-hacking.js`.
Nunca salve pesquisa na pasta onde o Claude Code foi aberto.

Você **não desenha nada**: você escreve a **ficha** — 11 arquivos JSON em `<alvo>/quadro/` — e roda o **montador**.
O montador confere a ficha, mede as mídias, gera miniaturas, lê os textos (transcrições, mapas) e embute tudo no HTML.

## 2. Escopo desta etapa (leia duas vezes)

- **Só o painel.** Preencher a ficha é TRADUZIR o que a pesquisa já salvou. **Nunca pesquise nada nesta etapa**:
  não abra site, não busque anúncio, não baixe vídeo. O que não está nos arquivos salvos fica `null`, fora da ficha,
  ou marcado `[INFERIDO]` quando a própria pesquisa já o deduziu.
- **A pesquisa não muda.** Não crie, mova, renomeie nem edite nada em `_estado.md`, `objetivo-*`, `vsls-capturados/`,
  `criativos-anuncios/`, `funil-infiltrado/`, `swipefile/`. As mídias são só leitura: a ficha **aponta** para elas.
- A única pasta onde você escreve é `<alvo>/quadro/`. O montador escreve sozinho `quadro/miniaturas/`, o HTML do caso e
  a `CASOS-HACKEADOS.html`.

## 3. Onde cada coisa mora (árvore no computador do usuário)

```
[pasta-do-funnel-hacking]/            Documentos/Funnel Hacking (pasta fixa)
  CASOS-HACKEADOS.html               NOVO (montador) · lista de casos; botão "Voltar" do quadro
  <alvo>/                            pesquisa, não muda
    _estado.md                       pesquisa, não muda (só leitura)
    objetivo-1-concorrentes/ … objetivo-4-funis/ (screenshots/, funil-<alvo>.md, paginas-*.md …)
    vsls-capturados/  criativos-anuncios/  funil-infiltrado/  swipefile/     pesquisa, não muda
    quadro/                          NOVO · a FICHA (única pasta onde a IA escreve para o painel)
      caso.json  funil.json  escada.json  anuncios.json  vsls.json  prints.json
      produtos.json  diagnostico.json  concorrentes.json  pontas.json  anotacoes.json
      miniaturas/                    NOVO (montador) · miniaturas geradas; originais intocados
    QUADRO-INFINITO-<ALVO>.html      NOVO (montador) · o painel do caso, abre com dois cliques
  <outra-pasta-de-ponta>/            pesquisa, não muda · citada no pontas.json de um caso → some da lista de casos
```

## 4. De onde vem cada peça (mapa rápido)

| Peça | O que guarda | Arquivos da pesquisa de onde costuma sair |
|---|---|---|
| `caso.json` | quem é, título, resposta do caso, pesquisas feitas, rótulos | `_estado.md` (Alvo, Nicho, Log com datas e horas) |
| `funil.json` | etapas, ligações, funis, caminhos, portas, cadência, eventos, quem está por trás, quebras, trocas de nome | `objetivo-4-funis/funil-<alvo>.md`, `paginas-*.md`, `funil-infiltrado/mapa-visual.md`, `funil-infiltrado/dados/pagina-N.json`, prints |
| `escada.json` | escadas de valor (degraus = ofertas) | mapa do funil (preços e ofertas), `objetivo-2-ofertas/estruturas.md` |
| `anuncios.json` | contagem de anúncios e cada criativo | `criativos-anuncios/` (vídeos, imagens, `.txt`), `swipefile/criativos.md`, registro da Biblioteca de Anúncios no `_estado.md` |
| `vsls.json` | VSLs baixadas, etapa de cada uma | `vsls-capturados/*.mp4` + `*.txt`, `swipefile/` |
| `prints.json` | grupos de prints tela por tela | `objetivo-4-funis/screenshots/`, `funil-infiltrado/screenshots/` |
| `produtos.json` | ficha "Hackeando o produto" de cada produto | tudo acima (ver `references/ficha-hackeando-o-produto.md`) |
| `diagnostico.json` | fortes e fracos (só fatos) | mapa do funil, `objetivo-3-escalados/dossies/`, prints |
| `concorrentes.json` | concorrentes do mesmo ângulo e páginas mais escaladas | `objetivo-1-concorrentes/_concorrentes.md`, `objetivo-3-escalados/ranking.md` |
| `pontas.json` | pessoas/empresas achadas dentro do caso | pastas irmãs em `[pasta-do-funnel-hacking]` citadas no `_estado.md` |
| `anotacoes.json` | marcas à mão (círculo, sublinhado, notas) | o que você leu nas peças acima (sempre com fonte) |

**Tudo é opcional.** Peça ausente = região some do quadro e o item some do dock (o menu de baixo). Um caso que só tem
anúncios pode ter só `caso.json` + `anuncios.json`. Nunca invente dado para "encher" região.

## 5. Regras dos caminhos de mídia (o erro mais comum)

1. **Relativo à pasta do caso**, sempre com `/` (mesmo no Windows; `\` é convertido, mas escreva `/`).
   Ex.: `objetivo-4-funis/screenshots/05-vsl-celular.png`. Nunca caminho absoluto (`/Users/...`, `C:\...`).
2. **Forma preferida: caminho inteiro, com extensão.** É a que o exemplo usa em todos os campos.
3. **Nome curto** (sem `/` e sem extensão) só é aceito em três campos, que o motor completa sozinho:
   - `anuncios.json` → `criativos[].arquivo` = `criativos-anuncios/<nome>.mp4`
   - `vsls.json` → `lista[].arquivo` = `vsls-capturados/<nome>.mp4`
   - `prints.json` → `porGrupo.*[].arquivo` e `funil.json` → `etapas[].imagens[]` = `objetivo-4-funis/screenshots/<nome>.png`
     (a pasta muda com `caso.json` → `caminhos.originais`, ex.: `"funil-infiltrado/screenshots/"`).
   Um nome com extensão e sem `/` (ex.: `01.png`) é lido como arquivo NA RAIZ do caso.
4. `..` é proibido, com DUAS exceções: `pontas.json` → `lista[].pasta` (ex.: `"../laboratorio-exemplo"`) e as provas
   de `produtos.json` (prints/vídeos de uma resposta) quando estão salvas na pesquisa de outra pasta
   (ex.: `"../empresa-exemplo/vsls-capturados/depoimento.mp4"`). O arquivo precisa existir. Nos dois casos é UM `..`
   só, no começo (pasta irmã do caso): `"../../x"`, `"a/../../x"` e `".."` no meio são recusados.
5. **Dentro de uma ponta**, `prints`, `mapa` e `estado` são relativos à **pasta da ponta** (`lista[].pasta`), não à do caso.
6. `vsls.json` → `videoDaEtapa` e `marcaDaVsl` usam **exatamente a mesma string** de `lista[].arquivo`.
7. Transcrição: se omitida, o motor procura o `.txt` com o mesmo nome do vídeo (`criativo-01.mp4` → `criativo-01.txt`).
   Todo vídeo do caso (criativo, VSL, aula) é transcrito pela ordem de prioridade da seção "TRANSCRICAO DE VIDEO E AUDIO"
   do SKILL.md: chave de API → ferramenta já instalada → modelo baixado (o mais leve primeiro, `large-v3` só se ficar ruim).
8. **Medidas nunca**: duração de vídeo, largura e altura de print são medidas pelo montador. Não escreva.
9. O conferidor verifica que cada arquivo citado existe; arquivo renomeado = erro com o campo e o nome.
10. Campo de mídia (`arquivo`, `imagem`, `imagens`, `prints`, `poster`, `video`, `transcricao`, `mapa`, `estado`) nunca
    recebe endereço da internet (`https://...`): o quadro abre sem internet, use o arquivo salvo. Link de texto
    (`destino`, `url`, `link`, `endereco`) continua livre. Atalho (link simbólico) que leva para fora da pasta-mãe do caso (a `[pasta-do-funnel-hacking]`) é recusado.
11. `funil.json` → `etapas[].id` só com letras, números, `-` e `_` (ex.: `CK01`). Contagens (`anuncios.json` →
    `resumo.total/ativos/parados`, `resumo.textos[i][0]`, `resumo.destinos[i][1]`, `criativos[].anuncios/ativos`;
    `concorrentes.json` → `escalados.lista[].anuncios/ativos`) são **números sem aspas**.
12. `etapas[].imagens[]` aceita nome curto como `prints.json`: `"capa"` = pasta dos prints (`caminhos.originais`) + `capa.png`.

## 6. Regras de conteúdo

Quem confere o quê: o **conferidor** (programa) recusa a ficha por "promessa quebrada" e por número de pixel/GTM em
**qualquer** campo, por chave de produto fora das 20, por `trocasDeNome` sem `explicacao` e pelas regras das marcas.
As palavras de comando (copie, modele, teste, use, ponha, faça, imite) ele confere **só nas notas de `anotacoes.json`**.
Em todos os outros campos (promessas, resumos, descrições, diagnóstico, fichas de produto...) essas palavras **não são
conferidas pelo programa**: a regra "nunca sugerir copiar, modelar ou testar" fica por conta de você, a IA.


- **Toda afirmação tem `fonte`** (de que arquivo, print, minuto de vídeo saiu). O que não foi visto: `null` ou `[INFERIDO]`.
  `fonte` (e `fonteDaFrase`, `fonteDaNota`) é **citação em texto livre**, não caminho de mídia: pode citar vários
  arquivos (`"funil-x.md, seção 2; vsls-capturados/vsl-1.txt (03:10)"`) e o conferidor não procura esses arquivos.
- **Nunca sugerir copiar, modelar ou testar.** Nada de "copie", "modele", "modelável", "teste", "use", "ponha",
  "faça", "imite" em nenhum texto; nada de campo `copiar`. O painel só aponta o fato (com número e fonte); quem decide é o usuário.
  Nas notas de `anotacoes.json` o bloqueio é por palavra solta: vale **mesmo dentro de nome entre aspas** (ex.: uma nota
  citando a página "Faça o teste" é recusada). Nesses casos descreva sem citar ("o quiz de 1 minuto") ou ponha o nome
  em outro campo (etapa, legenda), nunca na nota.
- **Nada de "promessa quebrada".** Quebra é só **técnica**: checkout morto, "Produto indisponível", página fora do ar
  ou desatualizada, vídeo removido, link que cai em erro. Julgamento de copy fica de fora.
- **Proibido o número do pixel da Meta e do GTM** (regra 16a do SKILL.md). Escreva só `tem pixel da Meta: sim` /
  `tem GTM: sim`. Nunca `GTM-XXXX`, nunca os 15-16 dígitos do `fbq('init', ...)`. (O quadro também esconde esses
  números se vierem de um texto da pesquisa, mas a ficha não pode tê-los.)
- **Ficha do produto sem as perguntas que comparam com "o seu"** — só as 20 chaves de `references/ficha-hackeando-o-produto.md`.
- **Jargão do concorrente** que você trocar por um nome claro vai em `funil.json` → `trocasDeNome`, sempre com `explicacao`.
- **Marcas à mão**: só `papel` `detalhe` ou `conclusao`; toda nota com `fonte`; `tipo: 'elipse'` proibido;
  no máximo 1 `circulo` por região (bloco); exatamente UMA `conclusao` no painel, com pelo menos 2 `apoios` de detalhe.

## 7. As 11 peças, campo a campo

Notação: `campo` (tipo) — o que é. Exemplo vem do caso Clínica Sorriso Exemplo.

### 7.1 `caso.json` — identidade e resposta

Fonte: `_estado.md` (Alvo, Nicho, Log). Exemplo inteiro em `.../clinica-sorriso-exemplo/quadro/caso.json`.

- `identidade` (objeto)
  - `pessoa` (texto) — `"Dra. Exemplo"`
  - `empresa` (texto) — `"Clínica Sorriso Exemplo"`
  - `nicho` (texto) — `"Odontologia estética"`
  - `chips` (lista de textos) — etiquetas do topo: `["Dra. Exemplo · Clínica Sorriso Exemplo", "3 portas de entrada", "20 anúncios lidos", "11 prints", "1 VSL baixada", "20/11/2026"]`.
    Opcional, texto livre (mostrado como está). Única regra: o chip que contém a palavra "prints" dá o número de prints
    do caso (o motor lê o número dele). Os números do bloco "O caso em números" NÃO vêm dos chips: o motor conta sozinho
    (anúncios, portas, VSLs, etapas, quebras) a partir das outras peças.
- `titulo` (texto) — `"Dra. Exemplo · Clínica Sorriso Exemplo"` (sem ele: pessoa · empresa).
- `subtitulo` (texto) — `"Caso fictício de exemplo · leitura de 20/11/2026"`.
- `resposta` (lista de frases) — a resposta do caso no topo. O motor troca estas chaves pelos números contados nos dados
  (só estas; chave desconhecida vira texto vazio):

  | Chave | O que o motor põe no lugar |
  |---|---|
  | `{precoEntrada}` | os `preco` das etapas `forma: "checkout"` dos funis da PRIMEIRA faixa, juntos com " ou " (ex.: `R$ 97 ou R$ 147`) |
  | `{precoTopo}` | o maior preço de todas as etapas dos funis (`preco`, ou "R$ ..." escrito no `nome`) |
  | `{portas}` | quantas linhas há em `funil.json` → `portas` |
  | `{anuncios}` | `anuncios.json` → `resumo.total` |
  | `{ativos}` | `anuncios.json` → `resumo.ativos` |
  | `{vsls}` | quantas VSLs há em `vsls.json` → `lista` |
  | `{prints}` | o número do chip que contém "prints" (sem esse chip: "—") |
  | `{quebras}` | quantas etapas têm quebra técnica (`quebrasTecnicas` + `promessa.quebra`) |
  | `{primeiraQuebra}` | o texto `promessa.quebra` da primeira dessas etapas (vazio se não houver) |

  Ex.: `"{portas} portas de entrada, {anuncios} anúncios lidos ({ativos} ativos), {vsls} VSL baixada e {prints} prints."`
  Use a chave só quando a peça que a alimenta existe (sem `anuncios.json`, `{anuncios}` sai `0`).
- `pesquisas` (lista, opcional) — uma linha por objetivo pesquisado; liga o dock (menu de baixo) à pesquisa.
  Cada item do dock tem um objetivo fixo; o `objetivo` da pesquisa acende estes itens:

  | `objetivo` | Itens do dock (regiões) que ele acende |
  |---|---|
  | `"2"` | Anúncios (`criativos`) |
  | `"3"` | Concorrentes (`concorrentes`) |
  | `"4"` | Funil completo (`funis`), Escada de valor (`escada`), Portas (`portas`), Cadência (`cadencia`), Eventos (`eventos`), Quem está por trás (`quem`), Diagnóstico (`diagnostico`) |
  | `"5"` | VSLs (`vsls`) |
  | `"7"` | Infiltração com prints (`prints`) |
  | `"caso"` | Mais escalados (`escalados`) e Pontas do caso (`pontas`) |

  Item com dados mas sem pesquisa `feita` do seu objetivo aparece com a etiqueta "Falta". Região sem dados some, com ou sem pesquisa.
  Campos de cada pesquisa:
  - `objetivo` (texto) — `"2"` anúncios, `"3"` concorrentes, `"4"` funil, `"5"` VSL, `"7"` infiltração com prints, `"caso"` pontas e mais escalados.
  - `nome` (texto) — `"Anúncios (20 lidos)"`
  - `data` (texto curto) — `"20/11"`
  - `quando` (texto `AAAA-MM-DD HH:MM`) — `"2026-11-20 09:40"`, a hora do `_estado.md`. A mais recente ganha o ponto "Novo" no dock.
  - `regiao` (texto) — região que ela alimentou (`criativos`, `funis`, `vsls`, `prints`, `concorrentes`, `pontas`).
  - `feita` (sim/não) — `true`; `false` = iniciada e pausada (o dock mostra "Falta"). Opcional: `nota` (texto).
- `rotulos` (objeto, opcional; **todos** os rótulos abaixo são opcionais — sem eles o motor usa um texto genérico) —
  textos do caso que o motor não pode adivinhar. São só estes (outros são ignorados):
  - `empresa` — `"Clínica Sorriso Exemplo"`
  - `criativos` → `galeria` — `"Criativos de anúncio da Clínica Sorriso Exemplo"`
  - `pontas` → `titulo` / `texto` — título e frase do bloco de pontas.
  - `escalados` → `sobretitulo` — `"Investigação do caso"`; `escalados` → `fonte` — `"Biblioteca de Anúncios (leitura de 20/11/2026)"`; opcional `escalados` → `texto`.
    Opcionais da nota "duas contagens": `escalados` → `quemNaContagemDupla` (como a nota chama a página, ex.: `"a Dra. Exemplo"`;
    sem ele, o `quem`) e `escalados` → `fonteDaContagemDupla` (fonte da nota; sem ele, `"<fonte> × anúncios do caso"`).
  - `concorrentes` → `texto` — `"Só o nome e o destino do anúncio de cada um."`; `concorrentes` → `fonteDaNota` — `"busca por palavra na Biblioteca de Anúncios"`.
  - `contagemDuplaDe` — nome da página (igual a `concorrentes.json` → `escalados.lista[].quem`) que mostra a nota "duas contagens".
  - opcional `vsls` → `notaBotao` — frase com `{momento}` e `{porcento}` sobre o botão travado da VSL.
  - opcional `menu` — troca o nome completo (o do balão) de um item do dock: `{ "pontas": "Pontas da Clínica Sorriso Exemplo" }`.
    A chave é a região; o nome curto escrito no botão não muda.
- Opcionais raros: `caminhos` (`{ "originais": "funil-infiltrado/screenshots/" }`), `mosaico` (não mexa: a ordem aprovada é o padrão), `dockSoTexto` (`true` = dock só com nomes).

### 7.2 `funil.json` — o funil (a peça maior)

Fonte: `objetivo-4-funis/funil-<alvo>.md` (mapa com [CONFIRMADO]/[INFERIDO]), `paginas-*.md`, `funil-infiltrado/`, prints.

- `faixas` (objeto: letra → faixa) — uma faixa por negócio/linha do quadro. Chave = letra (`"A"`, `"B"`).
  Cada faixa: `titulo` (`"Clínica (funil pago)"`, aparece no quadro), `subtitulo` (`"anúncio → quiz ou VSL → avaliação R$ 97 → WhatsApp → tratamento"`), `botao` (rótulo curto, `"Clínica"`).
- `etapas` (lista) — uma por página/passo. Campos:
  - `id` (texto curto único) — `"CK1"`. Use o código do mapa do funil (A1, R1, Q1, V1, CK1, OB1, W1...).
  - `faixa` (letra) — `"A"`.
  - `forma` (texto) — tipo da etapa; valores: `anuncio`, `link`, `rotador` (sorteio de página), `quiz`, `pagina`,
    `video` (VSL), `checkout`, `bump` (order bump: caixa de adicionar dentro da etapa), `popup` (janela que abre por cima de uma página), `whatsapp`, `aula`, `formulario`, `consultor`, `cota` (produto final), `perfil`,
    `instagram`, `obrigado`, `zoom` (evento ao vivo).
  - `nome` (texto) — `"PagaFácil R$ 97 — Avaliação com escaneamento 3D"`. Preço no nome vira preço se não houver `preco`.
  - `nomeCurto` (texto, `\n` quebra linha) — o que se lê de longe: `"PagaFácil\nR$ 97"`.
  - `selo` (texto, só `anuncio`) — `"9 ativos"`.
  - `resumo` (texto) — 1 linha no cartão: `"Avaliação de 40 min com escaneamento 3D. 3x R$ 34,30."`
  - `promessa` (objeto) — as 3 linhas da etapa:
    `promete` (o que o lead ouve/vê ali), `emTroca` (o que a etapa pede: clique, dados, minutos, dinheiro),
    `entrega` (o que vem de fato no passo seguinte), `fraseLiteral` (frase EXATA copiada da página, nunca parafraseada),
    `fonte` (de onde: `"Cabeçalho do checkout (prints 06 e 07)"`), `quebra` (só falha técnica:
    `"Checkout fora do ar: o link de pagamento devolve \"Produto indisponível\" (404) desde 20/11."`).
  - `anuncio` (objeto, só `anuncio`) — `criativo` (`"01"`, liga ao criativo de `anuncios.json`, que aparece na etapa),
    `texto` (texto do anúncio), `dominio` (`"SORRISO.EXAMPLE.COM"`), `titulo` (`"Teste de 1 minuto"`).
  - `dominio` (texto) — endereço curto mostrado no cartão: `"pagafacil.example.com/avaliacao-97"`.
  - `endereco` (texto) — endereço completo/caminho: `"sorriso.example.com/avaliacao → pagafacil.example.com/avaliacao-97"`.
  - `descricao` (texto) — "O que a pesquisa viu", na gaveta lateral.
  - `cloaker` (objeto, só quando a pesquisa achou um cloaker — o "porteiro" que mostra uma página FALSA, inofensiva, a robôs e
    revisores e a página REAL só a quem clica no anúncio de verdade). Ponha as DUAS páginas como etapas:
    na falsa `{ "papel": "falsa", "real": "<id da real>", "quemVe": "Quem chega sem o passe: revisor, robô, link copiado.",
    "fonte": "cloaker/relatorio-do-cloaker.md, testes 1 a 13" }`; na real `{ "papel": "real", "quemVe": "Quem toca no anúncio
    de verdade.", "fonte": "..." }`. O motor dá à falsa contorno vermelho, o selo "PÁGINA FALSA · cloaker" e a linha de quem
    a vê; põe a falsa na mesma coluna da real, ao lado; a ligação até a falsa é tracejada, sem leads ao vivo, com o rótulo
    "o que robôs e revisores veem" quando não houver outro. A real recebe o fluxo: porta → real com linha cheia.
    Conferidor: `papel` só "falsa"/"real"; `fonte` obrigatória; `real` aponta para uma etapa que existe com `papel: "real"`;
    toda ligação até a falsa precisa de `"tracejada": true`. Ex.: `{ "de": "LP", "para": "FA", "rotulo": "sem o passe", "tracejada": true }`.
  - `rotador` (lista de pares, só `rotador`) — `[["Quiz", 60], ["Página com VSL", 40]]` (nome, porcentagem medida).
  - `imagens` (lista de caminhos) — prints da etapa: `["objetivo-4-funis/screenshots/06-ck97-celular.png", ...]`.
    Ponha "celular" ou "desktop" no nome do arquivo quando a pesquisa já fez assim: o motor usa isso na legenda.
    Na legenda da tela cheia, arquivo numerado com 3 dígitos (`004-quiz-capa.png`) aparece só como "print 004"; os outros, pelo nome.
  - `player` (objeto, só VSL) — `duracao` (`"12:40"`, a duração dita pela pesquisa), `pontoDoBotaoEmPorcento` (`85.8` = 10:52 de 12:40),
    `rotuloDoBotao` (`"botão libera 10:52"`).
  - `preco` (texto) — `"R$ 97"` (checkout e cota).
  - `fichas` (lista de listas de 1 texto) — etiquetas pequenas: `[["PagaFácil"], ["kit R$ 147 como adicional"], ["cartão / Pix"]]`.
  - `status` (texto, opcional) — o motor lê exatamente estes valores: `"inferido"` (etapa deduzida, não aberta: selo
    "Deduzida"/"Inferido"), `"quebrado"` (selo vermelho "Quebrado"), `"parado"` (cartão apagado, selo "Parado").
    Sem `status` (ou qualquer outro valor) = "Confirmado". Não escreva `"confirmado"`: basta omitir.
    Qual usar:
    | Situação no material salvo | `status` |
    |---|---|
    | Há print, página salva, transcrição ou mapa que MOSTRA a etapa | (omitir) = confirmado |
    | O texto da pesquisa (mapa, `_estado.md`) diz que existe, mas nada dela foi capturado (marcado `[INFERIDO]` no mapa) | `"inferido"` |
    | A etapa foi vista com falha técnica (404, "Produto indisponível", checkout morto, página fora do ar, vídeo removido) | `"quebrado"` + `promessa.quebra` (o texto da falha) + a etapa em `quebrasTecnicas` |
    | Anúncio/página vista, mas desligada (ex.: anúncios inativos) | `"parado"` |
    Para a quebra contar no diagnóstico, nos números e na resposta, use `quebrasTecnicas` + `promessa.quebra` (o `status`
    sozinho só muda o selo do cartão). Etapa vista só em parte: deixe sem status e diga o que faltou em `descricao`;
    se ela não foi aberta, `"inferido"`. Ex. de checkout morto: `{ "id": "CKM", "forma": "checkout", "status": "quebrado",
    "promessa": { ..., "quebra": "Checkout fora do ar: o link devolve \"Produto indisponível\" (404) desde 20/11." } }`
    + `"quebrasTecnicas": { "CKM": "checkout fora do ar (404)" }`.
  - **Anexos de uma etapa: order bump e pop-up.** Os dois aparecem DENTRO de uma página e NÃO são um passo seguinte:
    cada um é uma etapa própria com `dentroDe: "<id da etapa onde a pesquisa o viu>"`, no MESMO funil dela. O quadro os
    desenha menores, embaixo do cartão dessa etapa (o pop-up de intenção de saída fica ACIMA dela), na mesma coluna e
    na mesma fase.
  - **Order bump** (caixa "adicionar ao pedido": o comprador marca e paga tudo junto) — `forma: "bump"`. Vale para a
    etapa onde a caixa APARECEU, qualquer que seja: checkout de frontend, de backend ou de highend, ou a página de um
    upsell (funis americanos usam bump até no upsell). Campos: `preco`, `imagens` (o print recortado da caixa),
    `promessa.fraseLiteral` (o texto exato da caixa: é o "copy" do bump), `resumo` (a oferta: o que é, de quanto por
    quanto) e `descricao`. **Sem ligação** (nem até ele, nem dele para outra etapa). O quadro o mostra como a caixa de
    marcar; clicar em qualquer bump abre a gaveta com todos os bumps daquela etapa. A escada pode citá-lo como degrau
    pelo id. O mesmo bump em 2 etapas = uma etapa de bump para cada uma (ids diferentes), e os dois ids no `etapas`
    da ficha do produto em `produtos.json`. Ex.: `{ "id": "OB1", "forma": "bump", "dentroDe": "CK1", "nome": "Kit de
    Paletas R$ 17", "preco": "R$ 17", "imagens": ["screenshots/08-adicional-1.png"], "promessa": { "fraseLiteral":
    "Com a paleta, sai sabendo também em que cor.", "fonte": "screenshots/02-checkout-desktop.png" } }`.
    Na etapa, as `fichas` podem dizer quantos são (`["2 order bumps"]`).
  - **Pop-up** (janela que abre por cima de uma página) — `forma: "popup"`, `dentroDe: "<id da página>"`. Campos:
    `tipo` = `"saida"` (intenção de saída: abre quando o mouse sai da página; costuma ter só texto e botão),
    `"captura"` (pede nome, e-mail, WhatsApp...) ou `"outro"`; `titulo` (o texto principal EXATO); `campos` (só na
    captura, na ordem: `["Nome", "E-mail"]`); `botao` (o texto do botão); `gatilho` (quando abre: `"ao tentar sair da
    página"`, `"10 s depois de abrir"`, `"ao rolar até a metade"`); `imagens` (print do pop-up); `descricao`.
    Ligação: nenhuma CHEGA nele (ele abre na página); a que SAI dele vai para onde o botão leva (página de desconto,
    obrigado da captura, WhatsApp...) e o quadro a desenha partindo do próprio pop-up. Ex.: `{ "id": "PP1", "forma":
    "popup", "dentroDe": "PV1", "tipo": "saida", "nome": "Pop-up de saída da página de vendas", "titulo": "Espere!
    Leve com 20% de desconto.", "botao": "Quero o desconto", "gatilho": "ao tentar sair da página" }` +
    `{ "de": "PP1", "para": "DS1", "rotulo": "botão do pop-up" }`.
  - **Upsell de 1 clique** (página que aparece DEPOIS do pagamento oferecendo outro produto) é outra coisa: etapa
    própria (`forma: "pagina"`, `"video"` ou `"checkout"`, com `preco`), ligada ao checkout com `rotulo: "1 clique"`.
    No exemplo: `CK2` "Kit de clareamento caseiro R$ 147 (1 clique)", `status: "inferido"` porque a página de 1 clique
    não foi aberta. O conferidor recusa checkout ligado a checkout com cara de order bump ("adicional", "order bump",
    "no checkout" no rótulo ou no nome): ou é `bump`, ou o rótulo da ligação diz `"1 clique"`.
- `ligacoes` (lista) — setas entre etapas: `de` (id), `para` (id), `rotulo` (opcional, `"60%"`, `"1 clique"`),
  `tracejada` (`true` = caminho deduzido), `fonte` (de onde a pesquisa VIU o lead passar de uma etapa para a outra:
  `"objetivo-4-funis/funil-x.md, botão \"Assistir agora\" da página"`).
  Ligação sem `rotulo` é normal (a maioria não tem); só ponha rótulo quando a pesquisa mediu ou viu algo (porcentagem, "1 clique").
  Ligação de um funil para outro vira uma pílula (ver "Ascensão" abaixo).

  **Portas de entrada paralelas (erro comum das IAs).** Quando o caso tem várias peças de
  venda da FRENTE (VSL, quiz, página de vendas, captura, webinar/aula, evento ao vivo) que vendem o MESMO produto, elas
  são PORTAS PARALELAS: cada uma liga ao seu checkout (o mesmo checkout, ou outro checkout do mesmo produto). Nunca ligue
  uma peça da frente na outra (VSL → VSL, quiz → VSL de outra variante, página → página) só porque as duas existem: só
  ligue quando a pesquisa VIU o lead ser mandado de uma para a outra (botão, redirecionamento, sequência de episódios na
  mesma página) e ponha essa prova em `fonte`. Sem prova = portas paralelas, sem ligação entre elas. Variantes A/B de um
  teste não são cadeia: é um sorteio (`rotador`) ou a mesma etapa de origem abrindo as variantes lado a lado
  (`QZ → QVA` e `QZ → QVB`), nunca `QVA → QVB`. Remarketing também é porta paralela (o anúncio leva à página de
  remarketing; a pesquisa não vê o lead "sair" da página principal para ela). Peças DEPOIS de um checkout (upsell,
  downsell) não entram na regra: são pós-compra.
  **Checkout e pós-compra do produto ficam no MESMO funil das portas que vendem esse produto.** Porta num funil e
  checkout em outro faz o quadro desenhar um funil depois do outro (parece que um leva ao outro) — o conferidor recusa.
  Exceção: página-vitrine que leva a 2+ funis (link da bio, calendário de eventos) pode ficar num funil próprio.
  - N portas → 1 checkout (tudo no mesmo `funis[].etapas`; o motor põe as portas na mesma coluna, uma embaixo da outra,
    e as setas convergem no checkout):
    ```json
    "funis": [{ "numero": 1, "faixa": "A", "titulo": "Produto X: três portas, um checkout",
                "etapas": ["A1", "PV", "QZ", "QV", "PVO", "CK1", "UP1", "DS1"] }],
    "ligacoes": [
      { "de": "A1", "para": "PV" }, { "de": "PV", "para": "CK1" },
      { "de": "QZ", "para": "QV", "fonte": "objetivo-4-funis/funil-x.md (o quiz termina na VSL)" }, { "de": "QV", "para": "CK1" },
      { "de": "PVO", "para": "CK1" },
      { "de": "CK1", "para": "UP1" }, { "de": "UP1", "para": "DS1", "rotulo": "recusa" }
    ]
    ```
  - N portas → N checkouts do mesmo produto (ex.: página principal R$ 197 e página de remarketing R$ 147): mesmo funil,
    cada porta com sua seta para o seu checkout (`LP1 → CK1`, `RM1 → CK2`), sem `LP1 → RM1`. Se forem funis separados
    (ex.: um funil só do remarketing), cada funil leva o seu próprio checkout, e não há ligação entre as portas.
  **Ascensão** (pílula vermelha "Ascensão para o backend" / "Ascensão para o highend" / "Ascensão no backend" /
  "Ascensão no highend"): o motor decide pelo PREÇO, nunca pelo simples fato de a ligação cruzar funis. Origem = o preço
  da etapa de saída ou do checkout/produto antes dela no funil (o que o lead já comprou); destino = o preço da etapa de
  chegada ou do primeiro checkout/produto depois dela. Níveis (constantes únicas em `motor/adaptador.js`,
  `FRONTEIRAS_DE_PRECO` e `SOBE_DENTRO_DO_NIVEL`, ajustáveis): frontend = R$ 0 (grátis conta) até menos de R$ 697;
  backend = R$ 697 até menos de R$ 4.000; highend = R$ 4.000 ou mais. É ascensão: frontend → backend, frontend → highend,
  backend → highend (segunda ascensão: um caminho pode ter duas pílulas) e produto mais caro dentro do backend ou do
  highend. Não é: produto mais caro dentro do frontend (é aumento de ticket), mesmo preço, descendo, preço desconhecido
  (sem "R$", outra moeda) — nesses casos a pílula é neutra, "Segue no Funil N". Por isso dê `preco` aos checkouts e cotas.
- `funis` (lista) — como o quadro agrupa as etapas: `numero` (1, 2, 3...), `faixa` (`"A"`), `titulo` (`"Avaliação de R$ 97"`),
  `explicacao` (`"Anúncio, sorteio entre quiz e VSL, checkout e WhatsApp."`), `etapas` (ids, na ordem).
  Toda etapa deve estar em algum funil, senão não aparece.
  O checkout e o pós-compra de um produto ficam no funil das portas que vendem esse produto (ver "Portas de entrada paralelas").
- `caminhosDoLead` (lista) — `titulo`, `descricao`, `etapas` (ids em ordem): `"Do anúncio em vídeo até o tratamento"`.
- `portas` (lista de listas de 4 textos) — `[número, porta, caminho, estado]`:
  `["1", "Anúncios em vídeo (9 ativos)", "/teste → sorteio 60% quiz / 40% VSL → PagaFácil R$ 97", "CONFIRMADO"]`.
  `estado`: `"CONFIRMADO"` = porta vista e seguida até o fim (sem selo). Tudo o que vem depois de `CONFIRMADO` vira
  selo de exceção no cartão (`"CONFIRMADO parado"`, `"CONFIRMADO (checkout morto)"`; vários selos separados por ` · `;
  palavras com "mort"/"quebr" ficam vermelhas). Porta conhecida só em parte: `"INFERIDO"` (nada dela capturado),
  `"CONFIRMADO · fim inferido"` (o começo foi visto, o fim só deduzido) ou
  `"CONFIRMADO · fim não visto"` (o texto inteiro vira selo e conta como "com exceção").
- `etapaDaPorta` (objeto: número da porta → id) — `{ "1": "A1", "2": "A2", "3": "A2", "4": "B1" }` (diz a faixa de cada porta).
- `cadencia` (lista de listas de 3 textos) — `[quando, passo, texto]`: `["Dia 0 · 1 min", "Quiz de 4 perguntas", "Na última tela..."]`.
  Linha que começa com `"Problema"` conta como problema (vermelho).
- `eventos` (lista de listas de 4 textos) — `[evento, datas, preço, mecânica]`: `["Mentoria Consultório Cheio (turma de dezembro)", "início 08/12", "R$ 1.997", "checkout quebrado"]`.
  Mecânica com "quebrad"/"mort" conta como checkout quebrado.
- `quem` (lista de listas de 3 textos) — `[papel, nome, detalhe]`: `["Clínica (funil pago)", "Clínica Sorriso Exemplo", "Vende a avaliação de R$ 97 pela PagaFácil; ...; tem pixel da Meta: sim"]`.
- `quebrasTecnicas` (objeto: id → texto curto) — `{ "CKM": "checkout da mentoria fora do ar (404)" }`. A etapa citada
  precisa de `promessa.quebra` (o texto mostrado vem de lá). Só falhas técnicas.
- `trocasDeNome` (lista) — `{ "de": "Protocolo Sorriso 360", "para": "Tratamento completo (\"Protocolo Sorriso 360\")", "explicacao": "Nome que a clínica dá ao pacote..." }`.
  Troca o texto em todo o quadro. `explicacao` obrigatória. Opcional `modo: "texto inteiro"` (só troca quando o texto é exatamente `de`).

### 7.3 `escada.json` — escada de valor

Fonte: preços e ofertas do mapa do funil.

- `escadas` (lista) — uma por faixa/negócio:
  - `faixa` (letra) — `"A"`.
  - `frase` (texto) — `"A avaliação de R$ 97 abre a porta; o tratamento de R$ 12.000 é o que paga a clínica."`
  - `fonteDaFrase` (id de etapa) — `"CT"`.
  - `degraus` (lista de degraus; cada degrau é uma LISTA de ofertas lado a lado) —
    `[[{ "nome": "Avaliação com escaneamento 3D", "etapas": ["CK1"] }], [{ "nome": "Kit de clareamento caseiro", "etapas": ["CK2"] }], ...]`.
    Cada oferta: `nome` e `etapas` (ids). O preço do degrau vem do `preco` das etapas citadas (nunca escreva preço aqui);
    sem preço: "Grátis" (se a promessa diz gratuito) ou "Preço não visto". Altura = ordem do degrau, não o preço.

### 7.4 `anuncios.json` — anúncios e criativos

Fonte: `criativos-anuncios/` e o registro da Biblioteca de Anúncios (`_estado.md`, `swipefile/criativos.md`).

O que é opcional e o que acontece sem ele:
- Basta ter `criativos` (mesmo só com `numero` + `imagem` ou `arquivo` + `gancho`) para a região Anúncios aparecer.
  `resumo.total` > 0 também alimenta "O caso em números".
- `criativos[].anuncios` / `ativos`: se NENHUM criativo tem essas contagens, a região mostra uma faixa só, neutra
  ("Criativos · N criativos · contagem não vista"), sem dizer "no ar" ou "parado". Se alguns têm e outros não, os sem
  contagem contam como 0 e vão para a faixa "Parados" — então, havendo contagem, dê-a para todos. Sem esses números, **nenhum
  criativo ganha o selo vermelho "Mais escalado"** (o selo vai para o(s) de maior `anuncios` e maior `ativos`).
- `inicio` / `fim` ausentes: o tile fica sem período. Dê os dois ou nenhum. O maior `fim` é a data mostrada no selo.
- `criativos[].destinos` é só registro (o motor não lê). Quem liga anúncios aos funis é `resumo.destinos`: sem ele,
  **nenhum funil ganha o selo "Mais escalado"** e some a nota "Para onde os anúncios levam".
- `resumo.textos` ausente: some a nota "Texto que mais roda". `maisAntigo`/`maisAntigoAtivo`/`criativosDoMaisAntigoAtivo`/
  `destinoDoMaisAntigoAtivo` ausentes: some a nota "Anúncio mais antigo" (dê os quatro juntos ou nenhum).

- `resumo` (objeto):
  - `total` / `ativos` / `parados` (números) — `20` / `12` / `8`.
  - `textos` (lista de `[quantos, texto]`) — `[9, "Seu sorriso combina com lentes? Faça o teste de 1 minuto."]`.
  - `destinos` (lista de `[url, quantos]`) — `["https://sorriso.example.com/teste", 9]`. Dá o selo "Mais escalado" ao funil cujo `dominio`/`endereco` bate com a url.
  - `maisAntigo` (data `AAAA-MM-DD`) — primeiro anúncio da página: `"2026-10-28"`.
  - `maisAntigoAtivo` (data) — `"2026-11-03"`; `criativosDoMaisAntigoAtivo` (lista de números) — `["02"]`; `destinoDoMaisAntigoAtivo` (lista) — `["sorriso.example.com/avaliacao"]`.
- `criativos` (lista):
  - `numero` (texto) — `"01"` (o mesmo de `funil.json` → `anuncio.criativo`).
  - `arquivo` (caminho do VÍDEO) — `"criativos-anuncios/criativo-01.mp4"`. Criativo só de imagem: sem `arquivo`.
  - `transcricao` (caminho `.txt`) — `"criativos-anuncios/criativo-01.txt"` (botão "Transcrição"; só para vídeo).
  - `imagem` (caminho, sempre inteiro) — capa do vídeo ou a própria imagem: `"criativos-anuncios/criativo-02.png"`.
  - `gancho` (texto) — primeira frase: `"Eu escondia o sorriso em todas as fotos."`
  - `anuncios` / `ativos` (números) — `9` / `9`.
  - `inicio` / `fim` (datas) — `"2026-11-10"` / `"2026-11-20"`.
  - `destinos` (lista) — `["sorriso.example.com/teste"]`.
  - **Criativo sem mídia guardada** (vídeo apagado, nunca baixado): entra igual, SEM `arquivo` e SEM `imagem`, com os dados
    que a pesquisa guardou. Vira um cartão compacto com o aviso pequeno "vídeo não guardado" (nada de imagem quebrada) e
    conta nos totais e nas faixas. Campos extras: `tipo` (`"video"` ou `"imagem"`: o que o criativo era), `duracao`
    (texto da pesquisa, `"1:26"`), `pagina` (página que anunciou, `"Página Exemplo"`). Precisa de ao menos `gancho` ou
    `duracao` ou `inicio`. Ex.: `{ "numero": "03", "tipo": "video", "duracao": "1:26", "gancho": "Conheça a proposta...",
    "pagina": "Página Exemplo", "anuncios": 1, "ativos": 1, "inicio": "2026-10-27", "fim": "2026-10-27" }`. Não ponha o
    número do anúncio na biblioteca como texto visível. Todo criativo que a pesquisa registrou (tabela, JSON da biblioteca)
    entra na lista, com ou sem mídia.

### 7.5 `vsls.json` — VSLs baixadas

Fonte: `vsls-capturados/*.mp4` e `*.txt`.

- `lista` (lista):
  - `rotulo` (texto) — `"Sorriso sem medo"`. Para variantes A/B use `"<nome> variante A"`, `"<nome> variante B"` (o quadro agrupa).
  - `arquivo` (caminho) — `"vsls-capturados/vsl-sorriso-sem-medo.mp4"`.
  - `transcricao` (caminho) — `"vsls-capturados/vsl-sorriso-sem-medo.txt"`.
  - `origem` (texto) — página onde roda: `"sorriso.example.com/teste?v=b"`.
  - `oque` (texto) — o arco do vídeo: `"VSL da página B do sorteio: sorriso escondido → lentes sem desgaste → avaliação R$ 97"`.
  - `gancho` (texto) — `"Se você esconde o sorriso nas fotos, este vídeo é para você."`
- `videoDaEtapa` (objeto: id → arquivo) — `{ "V1": "vsls-capturados/vsl-sorriso-sem-medo.mp4" }` (a etapa mostra o vídeo).
- `marcaDaVsl` (objeto: arquivo → id) — `{ "vsls-capturados/vsl-sorriso-sem-medo.mp4": "V1" }` (o tile usa o `player` dessa etapa para a marca do botão).
- `duplicadas` (objeto: arquivo → arquivo) — mesmo vídeo em 2 contas; `{}` quando não há.
- `aberturas` (objeto) — `quiz` (como o quiz fecha) e `aula` (o que acontece depois da compra), notas do bloco de prints.
- `aviso` (texto) — aviso sobre VSLs que faltam; `""` quando não há.

### 7.6 `prints.json` — tela por tela

Fonte: `objetivo-4-funis/screenshots/` ou `funil-infiltrado/screenshots/`.

- `grupos` (lista) — filas mostradas no bloco Prints: `chave` (`"quiz"`), `titulo` (`"Quiz \"Seu sorriso combina com lentes?\""`), `sequencia` (`true` = na ordem do lead).
- `porGrupo` (objeto: chave → lista de prints). Cada print: `arquivo` (caminho), `titulo` (`"4 · Resultado"`), `legenda` (`"nome do lead + R$ 97"` ou `""`).
  O grupo `eventos` aparece no bloco "Eventos e vendedores" (não precisa estar em `grupos`).
- Como dividir: um grupo por ETAPA do funil ou por FAMÍLIA de páginas que o lead vê em sequência (ex.: `quiz` = as telas
  do quiz; `paginas` = página da VSL, checkout e obrigado; `mentoria` = as páginas do outro funil). Prints de evento,
  aula, inscrição em evento ou vendedor vão no grupo `eventos`. Cada print vai em UM grupo só (não repita o mesmo arquivo
  em dois grupos). Ordem dentro do grupo = ordem em que o lead vê. Poucas filas (2 a 4) leem melhor que muitas.

### 7.7 `produtos.json` — ficha "Hackeando o produto"

Fonte: tudo o que a pesquisa salvou. Uma ficha por PRODUTO descoberto (do caso e, se a pesquisa salvou, dos
concorrentes dele). Só o que está no material salvo; nada inventado; nenhum conselho.

- `lista` (lista) — **uma ficha por OFERTA que o lead pode comprar ou pegar** (cada degrau pago ou grátis da escada:
  avaliação, kit, tratamento, mentoria...), não uma por funil. Um order bump (`forma: "bump"`) com preço próprio também é uma oferta.
  Itens:
  - `produto` (texto) — `"Avaliação com escaneamento 3D"`.
  - `etapas` (ids) — onde a ficha aparece (cartões de checkout/cota/consultor/aula/zoom e degraus com essas etapas ganham o selo "Ficha hackeada · N respostas").
  - `respostas` (objeto) — só estas 20 chaves (qualquer outra é recusada), cada uma `{ "valor": ..., "fonte": "..." }`:

    | Chave | Pergunta |
    |---|---|
    | `concorrente` | Nome do concorrente (pessoa/empresa) |
    | `instagram` | @ ou link do Instagram |
    | `produto` | Nome e o que é o produto |
    | `paginaDeVendas` | Link(s) da página de vendas / checkout |
    | `promessa` | Promessa do produto |
    | `problema` | Problema que ele diz resolver |
    | `comoResolve` | Como ele diz resolver (algumas linhas) |
    | `comoDemonstraMetodo` | Como demonstra o método/mecanismo (texto + prints, formato `{ texto, imagens }`) |
    | `formatoDeEntrega` | Formato de entrega (consulta, curso, comunidade, planilha...) |
    | `quantosBonus` | Quantos bônus |
    | `bonus` | Cada bônus: nome, o que é, formato, preço (lista de objetos) |
    | `outrosMateriais` | Outros materiais (suporte, lives...) |
    | `pontosFortes` | Pontos fortes (fatos do material) |
    | `pontosFracos` | Pontos fracos (fatos do material) |
    | `maiorVantagem` | Maior vantagem de comprar, segundo o próprio material |
    | `anunciosPrometem` | O que os anúncios prometem |
    | `preco` | Preço (e parcelas) |
    | `garantia` | Garantia |
    | `provas` | Provas/depoimentos (quantos, formato) |
    | `estrategiaDeVendas` | Estratégia: VSL, webinar, lançamento, perpétuo, quiz, consultor... |

    - `valor` pode ser texto, lista de textos (`["Preço baixo de entrada", "Contato humano em até 10 minutos"]`), `null`
      (não encontrado: `"garantia": { "valor": null, "fonte": "Nenhuma página fala em garantia" }` — ou `"fonte": "não encontrado"`), ou objeto
      `{ "texto": "...", "imagens": ["objetivo-4-funis/screenshots/04-quiz-fim.png"] }` (prints relativos ao caso).
    - `bonus`: uma entrada por bônus encontrado (lista de objetos com nome, o que é, formato, preço).
    - Resposta desconhecida: `{ "valor": null, "fonte": "não encontrado" }`, ou simplesmente omita a chave. Nunca chute.
    - `fonte`: sempre. Nada de perguntas que comparam com "o seu" produto (não existem nesta ficha).

### 7.8 `diagnostico.json` — fortes e fracos

Fonte: fatos do mapa do funil e dos prints. Só fatos técnicos/observáveis, sem conselho.

- `fortes` / `fracos` (objetos) — `titulo` (`"Fortes"`) e `itens` (lista de frases): `"O checkout da mentoria está fora do ar: quem vem das aulas não consegue pagar."`
  As etapas com quebra técnica aparecem sozinhas no diagnóstico.

### 7.9 `concorrentes.json` — mesmo ângulo e mais escalados

Fonte: `objetivo-1-concorrentes/`, `objetivo-3-escalados/`, registro da Biblioteca de Anúncios.

**Sem dados de concorrentes salvos (Objetivo 1/3 não feito): NÃO crie `concorrentes.json`.** As regiões Concorrentes e
Mais escalados somem sozinhas. Nunca ponha o próprio caso sozinho em `escalados.lista` para "encher" a região, nem
invente concorrente. A região Concorrentes aparece quando `lista` tem item; Mais escalados, quando algum
`escalados.lista[]` tem `anuncios`. O próprio caso pode estar em `escalados.lista` (com `estado: "este caso"`) só ao
lado de outras páginas medidas.

- `titulo` (texto) — `"Concorrentes que anunciam o mesmo ângulo (\"lentes sem desgaste\")"`.
- `fonte` (texto) — `"Biblioteca de Anúncios, busca por palavra (Brasil, todos os status), 20/11/2026"`.
- `lista` (lista de `[nome, destino]`) — `["Odonto Brilho Exemplo", "odontobrilho.example.com/avaliacao-gratis"]`.
- `nichoTemDados` (sim/não) — muda só a nota do bloco: `true` = "A pesquisa de concorrentes do nicho (Objetivo 3) tem dados
  próprios"; `false` (ou ausente) = "...foi iniciada e pausada sem dados salvos". Use `true` quando existe
  `objetivo-3-escalados/` com ranking/dossiês; `false` quando a lista veio só de uma busca por palavra.
- `escalados` (objeto) — páginas que anunciam no mesmo motor:
  - `lista` — cada uma: `quem` (`"Odonto Brilho Exemplo"`), `detalhe` (`"rede com 4 unidades"`), `anuncios` (34), `ativos` (30),
    `textoAnuncios` (`"34 anúncios, 30 ativos"`), `destino` (`"odontobrilho.example.com/avaliacao-gratis"`), `estado` (`"este caso"`, `"ativo"`).
  - `limite` (texto) — o que não dá para saber: `"O campo \"Pago por\" vem vazio em todos os anúncios lidos. ..."`.

### 7.10 `pontas.json` — pessoas e empresas achadas no caso

Fonte: pastas irmãs em `[pasta-do-funnel-hacking]` investigadas à parte (citadas no `_estado.md` do caso).

- `lista` (lista):
  - `grupo` (texto) — `"Parceiros da clínica"` (agrupa os cartões).
  - `pasta` (caminho com `../`, opcional) — `"../laboratorio-exemplo"`. Pasta citada aqui some da lista de casos.
  - `nome` (texto) — `"Laboratório Prótese Exemplo"`; `papel` (texto) — `"Faz as lentes de cerâmica da clínica"`.
  - `prints` (caminhos relativos à PASTA DA PONTA) — `["objetivo-4-funis/screenshots/01-parceiros-celular.png", ...]`.
  - `totalPrints` (número) — `2`; `videos` (número) — `0`.
  - `mapa` (caminho relativo à ponta) — `"objetivo-4-funis/funil-laboratorio-exemplo.md"` (abre "Mapa do funil" na gaveta).
  - `estado` (caminho relativo à ponta) — `"_estado.md"` (usado como "Registro da busca" quando não há `mapa`).
  - `achados` (lista de frases) — `"A página de parceiros cita a Clínica Sorriso Exemplo entre 40 clínicas atendidas."`
  Ponta sem pasta (só o nome, papel e achados) é aceita: `{ "grupo": ..., "nome": "PagaFácil Exemplo", "papel": ..., "achados": [...] }`.

### 7.11 `anotacoes.json` — marcas à mão

**Marcas são OPCIONAIS**: ficha sem `anotacoes.json` (ou com `"lista": []`) é aceita e o quadro sai normal. Se fizer
marcas e houver uma `conclusao`, os `apoios` podem estar em regiões diferentes (ex.: um detalhe na escada e outro no funil).
Poucas marcas; cada uma acrescenta um fato que o leitor não veria sozinho. Regras (🔒 = o conferidor recusa):
- 🔒 Toda nota tem `papel`: `"detalhe"` (um fato conferível) ou `"conclusao"` (o porquê da operação).
- 🔒 Detalhe tem `prova`: `"numero"` (e o texto TEM um número), `"contradicao"` (diz X e faz Y) ou `"divisao"` (divisão
  escondida, ex.: 60% / 40%). 🔒 Detalhe não repete palavra do título do bloco.
- 🔒 Toda nota tem `fonte` (citação: medido em X amostras, print N, minuto do vídeo).
- 🔒 Exatamente UMA `conclusao` no painel inteiro, com `apoios` = pelo menos 2 `id` de notas `detalhe` que existem.
- 🔒 No máximo 1 `circulo` por região; todo círculo tem uma nota no MESMO `alvo` (ou uma seta de uma nota até ele) com fonte;
  círculo nunca em selo, título, menu, foto ou vídeo (alvos que começam com `selo-`, `titulo-`, `menu-`, `foto-`, `video-`,
  `miniatura-`); item com círculo não leva outra marca. Prefira circular o nome ou o preço, não o cartão inteiro.
- 🔒 `elipse` não existe; 🔒 nada de campo `copiar` nem palavras de comando na nota (ver seção 6).
- Sobre concorrente, só o que foi medido ou dito por ele. Nada de enfeite: sem fato novo, sem marca.

- `lista` (lista de marcas). Campos:
  - `regiao` (texto) — bloco onde entra: `escada`, `funis`, `portas`, `cadencia`, `diagnostico`, `criativos`, `vsls`, `prints`, `eventos`, `quem`, `escalados`, `concorrentes`, `pontas`, `numeros`.
  - `tipo` (texto) — use `nota`, `circulo` e `sublinhado`. `elipse` é proibido. Prefira sempre nota/sublinhado:
    a nota já desenha sozinha uma seta até o `alvo` quando não cabe ao lado dele.
  - `alvo` (código do item; alvo que não existe é ignorado e a marca não aparece):
    - funil: `etapa-<id>` (`"etapa-R1"`, `"etapa-CK1"`);
    - escada: `degrau-<faixa>-<nº do degrau>-<nº da oferta>` (cartão inteiro, ex.: `degrau-A-1-1`), `nome-A-3-1`
      (nome da oferta), `preco-A-1-1` (preço), `frase-escada-A` (frase da escada);
    - todos os outros blocos: `<regiao>-<n>` = n-ésimo cartão do bloco na ordem de leitura (`"portas-3"`, `"vsls-1"`,
      `"criativos-2"`, `"diagnostico-1"`), e as partes dele `<regiao>-<n>-titulo`, `-valor`, `-preco`, `-texto`;
      `<regiao>-cabecalho` = o número grande do título do bloco.
    Círculo nunca em selo, título, menu, foto ou vídeo; prefira `nome-...` ou `preco-...` a `degrau-...`.
  - Só para `nota`: `id` (texto, para ser citado em `apoios`), `papel` (`detalhe` ou `conclusao`), `texto`
    (`*palavra*` fica em destaque), `fonte` (obrigatória), `prova` (só detalhe: `numero` — o texto tem número —,
    `contradicao` ou `divisao`), `apoios` (só conclusão: ≥2 ids de detalhes), `tamanho` (letra, px: `28`),
    `largura` (px: `330`), `estilo` (`cursiva` para a conclusão; `postit` para post-it), `giro` (graus: `-2`).
  - Só para `circulo`: `folga` / `folgaY` (espaço em px em volta: `30` / `2`), `soTexto` (`true` = em volta só do texto).
  - Só para `sublinhado`: `alvo`; opcional `vezes` (2 = traço duplo).
  - Tipos raros (evite; só se a nota sozinha não resolver), lidos assim pelo motor:
    `seta` / `seta-grossa` — `de` (OBRIGATÓRIO: o `id` de uma nota da mesma região, de onde a seta sai) e `alvo` (o item);
    `setas-lista` — `de` (id da nota) e `alvos` (lista de itens); opcional `curva` (número). Seta sem `de` quebra o desenho.
    O conferidor aceita a seta como "nota do círculo" quando ela liga uma nota (`de`) ao mesmo `alvo` do círculo.
    `risco` (um X grosso sobre o item) e `rasura` (um traço sobre o texto; opcional `texto` acima) — só `alvo`. Um item
    com círculo não pode ter também `risco`, `rasura` ou `sublinhado`.
  - Exemplo do exemplo: 1 conclusão cursiva em `nome-A-3-1` com `apoios: ["det-entrada", "det-sorteio"]`, 1 círculo no mesmo
    item, 1 sublinhado em `preco-A-1-1`, detalhe com `prova: "divisao"` em `etapa-R1`, post-it em `portas-3`.
  - A nota de detalhe não pode repetir palavra do título do bloco (ex.: em `portas`, não use "portas", "entrada").

## 8. Comandos

`[base-da-skill]` = pasta da skill instalada (Mac/Linux `~/.claude/skills/funnel-hacking`; Windows
`%USERPROFILE%\.claude\skills\funnel-hacking`). Dê sempre o caminho COMPLETO da pasta do caso em `--caso`, entre aspas
(a `[pasta-do-funnel-hacking]` tem espaço no nome).

0. Pasta fixa (ao iniciar a skill): `node [base-da-skill]/scripts/quadro/pasta-do-funnel-hacking.js` → imprime o caminho
   completo de `[pasta-do-funnel-hacking]` e cria a pasta se faltar. Toda pesquisa vai para `[pasta-do-funnel-hacking]/<alvo>/`.

1. Conferir a ficha (não grava nada):
   `node [base-da-skill]/scripts/quadro/conferir-ficha.js --caso <pasta-do-caso>` → `✅ Ficha conferida` ou a lista de `❌`.
2. Montar o quadro (confere antes; se houver erro, não grava nada):
   `node [base-da-skill]/scripts/quadro/montar-quadro.js --caso <pasta-do-caso> [--abrir]`
   Ex.: `node [base-da-skill]/scripts/quadro/montar-quadro.js --caso "[pasta-do-funnel-hacking]/clinica-sorriso-exemplo" --abrir`
   Saída: `✅ Quadro montado: .../QUADRO-INFINITO-CLINICA-SORRISO-EXEMPLO.html` e `✅ Lista de casos: .../CASOS-HACKEADOS.html`.
   Caso dentro da `[pasta-do-funnel-hacking]` (mesmo em subpastas): a lista fica nela, sozinha. `--raiz <pasta>` só para
   caso guardado fora dela. `--abrir` abre no navegador.
3. Casos sem quadro (ao iniciar a skill): `node [base-da-skill]/scripts/quadro/casos-sem-quadro.js --montar`, de **qualquer
   pasta**: sem `--raiz`, ele olha a `[pasta-do-funnel-hacking]` (para olhar outra pasta: `--raiz <pasta>`). Lista `montar` (tem ficha, falta o HTML ou ele está velho — monta na hora),
   `preencher` (tem material de pesquisa salvo, sem ficha; casos antigos sem `_estado.md` entram só dentro de "Casos com Hacking Etico Feito/"), `ok` (em dia) e, se houver, `sem material` (só o `_estado.md`, ou pasta vazia: nada para preencher, não tente).
   Um caso que falha na conferência não derruba os outros: o comando mostra os `❌` e segue; sai com código 0 e fecha com um resumo.

**Regra: abrir sempre de dentro da pasta do caso.** O HTML acha as imagens e vídeos por caminho relativo: se ele for movido ou
copiado para fora de `<alvo>/`, as mídias somem. Para mostrar a alguém, mande a pasta inteira do caso.

## 9. Ao iniciar a skill (casos sem painel)

1. Rode `node [base-da-skill]/scripts/quadro/pasta-do-funnel-hacking.js` (caminho da `[pasta-do-funnel-hacking]`) e, de
   qualquer pasta, `node [base-da-skill]/scripts/quadro/casos-sem-quadro.js --montar` (sem `--raiz`: olha a
   `[pasta-do-funnel-hacking]`). Ele monta sozinho os casos da lista `montar`.
2. Para cada caso da lista `preencher`, **um por vez**, diga ao usuário em uma linha ("Montando o painel de <alvo>...") e:
   leia `_estado.md` e os arquivos salvos → escreva `quadro/*.json` seguindo este guia → rode o montador.
   **Nunca pesquise nada** nesta etapa. Pontas (pastas citadas no `pontas.json` de outro caso) não entram.
3. No fim, diga o que foi montado e o que ficou faltando (com o motivo). Isso não bloqueia o pedido do usuário: se houver
   muitos casos para preencher, avise e deixe para depois do pedido.

## 10. Comportamentos esperados do motor (não são erro)

- **Contagem do bloco Prints inclui o grupo `eventos`.** O número "N prints" do bloco "Quiz e páginas, tela por tela"
  soma todos os grupos de `prints.porGrupo`, inclusive `eventos`, que aparece no bloco "Eventos e vendedores" e não nas
  filas do bloco Prints. No exemplo: "11 prints · 2 filas" com 8 prints nas filas + 3 no bloco Eventos. Só viram fila os
  grupos listados em `prints.grupos`.
- **Ponto "Novo" no dock por objetivo.** O dock marca "Novo" em todo item cujo objetivo é o da pesquisa mais recente
  (`caso.pesquisas[].quando`). "Mais escalados" e "Pontas do caso" são os dois do objetivo `caso`: quando a pesquisa
  mais recente é a `caso`, os dois ganham o ponto. Para um ponto só, a mais recente deve ser de um objetivo que um item só usa (2, 3, 5, 7).
- Durações dos tiles de vídeo são as MEDIDAS do arquivo (o montador mede); o texto da ficha (`player.duracao`) é o que a pesquisa disse.
- Escada: o cabeçalho mostra "menor preço → maior preço" de todos os degraus, mesmo se um degrau do meio for mais barato que a entrada.
- Região sem dados some (e o item do dock também). Caso parcial monta sem erro.
- Sem Playwright: as miniaturas usam a própria mídia; sem `ffprobe`: vídeos sem duração medida. Nenhum dos dois impede a montagem.

## 11. Checklist antes de rodar o montador

- [ ] Li `_estado.md` e só usei arquivos que a pesquisa salvou (nada pesquisado agora).
- [ ] Escrevi só em `<alvo>/quadro/`; nada da pesquisa foi movido, renomeado ou editado.
- [ ] Todo JSON é um objeto `{ ... }` válido (aspas duplas, sem vírgula sobrando).
- [ ] Todo caminho é relativo ao caso, com `/`, com extensão, e o arquivo existe; prints de ponta relativos à ponta.
- [ ] Todo id citado (funis, caminhos, ligações, escada, produtos, videoDaEtapa, quebrasTecnicas) existe em `funil.json` → `etapas`.
- [ ] Toda etapa está em um `funis[].etapas`.
- [ ] Peças de venda da frente do mesmo produto são portas paralelas: nenhuma ligada na outra sem `fonte`; checkout e pós-compra no funil das portas.
- [ ] Cloaker achado: as duas páginas no funil, a falsa com `cloaker.papel: "falsa"` (ligação tracejada) e a real com `"real"`.
- [ ] Todo criativo registrado pela pesquisa está em `anuncios.json` (sem mídia: `tipo`, `duracao`, `gancho`, datas).
- [ ] Toda afirmação tem `fonte`; o não visto é `null` ou `[INFERIDO]` / `status: "inferido"`.
- [ ] Nenhuma medida (duração, largura, altura) escrita à mão.
- [ ] Sem "copie/modele/teste/use/ponha/faça/imite", sem "promessa quebrada", sem número de pixel/GTM.
- [ ] Ficha do produto só com as 20 chaves; jargão trocado tem `explicacao`.
- [ ] Marcas: ≤1 círculo por região, nenhuma elipse, 1 conclusão com ≥2 detalhes, toda nota com `papel` e `fonte`.
- [ ] `node [base-da-skill]/scripts/quadro/montar-quadro.js --caso <pasta>` terminou com `✅ Quadro montado`.

## 12. Quando o conferidor reclama (mensagens reais e o que fazer)

O conferidor imprime `❌` por problema e termina com `N problema(s) na ficha. O quadro não foi montado.`

| Mensagem (exemplo real) | O que fazer |
|---|---|
| `vsls.json não é um JSON válido (linha 1): Unexpected token '}' ...` | Conserte a sintaxe na linha indicada (vírgula, aspas, colchete). |
| `escada.json: escadas[0].degraus[0].etapas: a etapa CK99 não existe em funil.json (etapas[].id).` | Corrija o id ou crie a etapa em `funil.json`. |
| `prints.json: porGrupo.quiz[0].arquivo: o arquivo "objetivo-4-funis/screenshots/01-quiz-capa.png" não existe na pasta do caso.` | Liste a pasta e copie o nome exato (com extensão). Não renomeie o arquivo da pesquisa. |
| `prints.json: porGrupo.quiz[1].arquivo: o caminho "../outro/x.png" sai da pasta do caso (".."). Só pontas.json (lista[].pasta) e as provas de produtos.json podem começar com "../".` | Use caminho dentro do caso; material de outra pasta vai como ponta. |
| `funil.json: etapas[0].promessa.entrega usa "promessa quebrada". As quebras do funil são técnicas (...)` | Tire o julgamento; registre só o que existe ou a falha técnica. |
| `funil.json (quem[1][2]): tem o número do GTM — é proibido guardar o número do pixel da Meta ou do GTM; escreva só "tem GTM: sim" / "tem pixel da Meta: sim"` | Apague o número; deixe só "tem GTM: sim". O mesmo vale para "tem o número do pixel da Meta". |
| `caso.json (rastreio.pixelId): tem o número do pixel da Meta — ...` | Campo com nome de pixel/fbq/GTM não guarda número nenhum: troque por `"tem pixel da Meta: sim"`. |
| `anuncios.json: criativos[0].imagem: "https://..." é um endereço da internet. O quadro abre sem internet: use o arquivo salvo ...` | Aponte para o arquivo que a pesquisa salvou na pasta do caso. |
| `funil.json: etapas[2].id "LP 01" tem caractere não permitido. ...` | Troque por `LP01` (e em todo lugar que cita o id). |
| `anuncios.json: resumo.total: "12" precisa ser um número (sem aspas).` | Escreva `12`, sem aspas. |
| `produtos.json: lista[0].respostas tem a chave "comparadoComOSeu", que não existe na ficha do produto. Chaves permitidas: ...` | Use só as 20 chaves; apague perguntas que comparam com "o seu". |
| `funil.json: trocasDeNome[1] ("X") não tem "explicacao". Todo jargão trocado precisa de uma explicação em linguagem simples.` | Escreva a `explicacao`. |
| `anotacoes.json: bloco "escada" tem 2 círculos (anotações 2, 7). Só 1 por bloco: o achado nº 1.` | Deixe um círculo; o outro vira só nota. |
| `anotacoes.json: anotação 7: círculo em "preco-A-1-1" sem nota explicando por quê. Ponha uma nota no mesmo item ou uma seta da nota até ele.` | Ponha uma nota (com fonte) no mesmo `alvo`. |
| `anotacoes.json: anotação 7: "preco-A-1-1" tem círculo e também sublinhado. Uma marca só por item.` | Uma marca por item. |
| `anotacoes.json: anotação 8: a marca "elipse" é proibida neste projeto. Use o círculo vermelho liso (1 por bloco) ou nenhuma marca.` | Troque por círculo (se for o achado nº 1) ou apague. |
| `anotacoes.json: anotação 1 ("O dinheiro está no *tratamento*: a a"): conclusão precisa de pelo menos 2 apoios que existam (ids de notas de detalhe).` | Cite 2 ids de notas `detalhe` em `apoios`. |
| `anotacoes.json: anotação 9 ("Copie este anúncio"): o texto sugere o que fazer (copiar, modelar, testar...). A nota só aponta o fato.` | Reescreva como fato com número e fonte. |
| `anotacoes.json: anotação 9 ("Copie este anúncio"): prova "numero" mas o texto não traz número.` | Ponha o número no texto ou troque a `prova`. |
| `anotacoes.json: anotação 10 ("sem papel"): sem papel. Toda nota é papel "detalhe" ou "conclusao".` | Dê `papel` (e `prova` se for detalhe). |
| `... repete o título do bloco ("..."). A marca tem que acrescentar, não repetir.` | Tire a palavra que já está no título do bloco. |
| `funil.json: ligacoes[3] (P1 (página) → RM1 (página)): duas peças de venda da frente ligadas uma na outra. São portas de entrada paralelas? ...` | Se a pesquisa viu o lead passar de uma para a outra (botão, redirecionamento), ponha `fonte` na ligação. Senão, apague a ligação: cada porta liga ao seu checkout. |
| `funil.json: a porta QV (VSL) do Funil 2 leva ao checkout CK1 do Funil 4. Checkout e pós-compra do produto ficam no MESMO funil das portas ...` | Junte portas, checkout e pós-compra do produto num funil só (ids iguais; só `funis[].etapas` muda). |
| `funil.json: ligacoes[1] (LP → FA): FA é a página FALSA do cloaker. A ligação até ela é tracejada ...` | Ponha `"tracejada": true` na ligação; o fluxo vai para a página real. |
| `anuncios.json: criativos[3] não tem vídeo nem imagem guardados e também nenhum dado salvo ...` | Preencha `gancho`, `duracao` e as datas com o que a pesquisa guardou. |

Aviso (`⚠️`, não impede): `círculo no cartão inteiro "degrau-...". Prefira o nome ("nome-...") ou o preço ("preco-...").`

Problemas que o conferidor não pega, mas aparecem no quadro: etapa fora de `funis` (não aparece), `marcaDaVsl`/`videoDaEtapa`
com string diferente de `lista[].arquivo` (vídeo não liga à etapa), `criativo` de `anuncio` que não existe em `anuncios.json`
(anúncio sem vídeo), ponta sem `mapa` nem `estado` (gaveta sem texto). Abra o HTML e confira cada região.
