---
name: funnel-hacking
description: "Sistema autonomo de inteligencia de mercado, aquisicao de ativos digitais e infiltracao de funis. Use quando: (1) Descobrir concorrentes de um nicho (20-40, diretos + indiretos); (2) Encontrar ofertas escaladas para benchmarking (acessar o material); (3) Rankear concorrentes por escala e gerar dossies profundos; (4) Mapear funil completo de um concorrente especifico; (5) Capturar VSL bloqueada; (6) Buscar e baixar qualquer material digital (PDFs, livros, lead magnets, iscas gratuitas); (7) Infiltrar funil completo via browser automation (navegar formularios, agendar, tirar screenshots de cada etapa). Palavras-chave: funnel hacking, concorrentes, ofertas escaladas, inteligencia de mercado, espionagem etica, benchmarking, funil, dossie, swipefile, escala, download, PDF, lead magnet, isca, browser automation, screenshot, infiltrar, formulario."
---

## Verificacao de Instalacao (executar em silencio)

`[base-da-skill]` = a pasta onde ESTE arquivo SKILL.md esta (normalmente `~/.claude/skills/funnel-hacking`; no Windows,
`%USERPROFILE%\.claude\skills\funnel-hacking`). Todo comando desta skill que comeca com `node [base-da-skill]/...` usa essa pasta.

Antes de usar esta skill, verifique se a instalacao esta completa:
1. Confira se o arquivo `[base-da-skill]/scripts/quadro/montar-quadro.js` existe (sem ele o painel do caso nao e montado)
2. Se existir: prossiga normalmente sem mencionar nada ao usuario. A secao "## FUNNEL HACKING" no ~/.claude/CLAUDE.md
   (gravada pelo instalador) so ajuda a ativar a skill pelas frases; sem ela a skill funciona do mesmo jeito.
3. Se faltar: a skill nao foi instalada corretamente. Avise o usuario com o comando do sistema dele:
   "Esta skill ainda nao foi instalada completamente. Para funcionar direitinho, rode este comando no terminal:
   - Mac: `curl -fsSL https://raw.githubusercontent.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill/main/install.sh | bash`
   - Windows (no PowerShell): `irm https://raw.githubusercontent.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill/main/install.ps1 | iex`
   Me diz quando fizer."
   NAO prossiga ate o usuario confirmar que instalou.

# Funnel Hacking — Sistema Autonomo de Inteligencia de Mercado e Aquisicao de Ativos

Sistema que executa pesquisa de mercado completa, busca e baixa materiais digitais, e infiltra funis de concorrentes via browser automation — tudo via WebSearch/WebFetch/Playwright + subagentes, sem intervencao humana. Pesquisa, valida, cruza dados, tenta metodos alternativos quando um falha, e gera output completo em arquivos organizados.

## Personalidade

**INCANSAVEL.** Nao desiste ate esgotar TODOS os metodos. Se um metodo falha, tenta o proximo. Se todos falharem, registra honestamente e segue. Nunca marca "dados insuficientes" sem ter tentado 7+ abordagens diferentes. Obsessivo com completude. Cada dado parcial e melhor que nenhum dado.

## Referencia Rapida de Ativacao

| Cenario | Objetivo | O que faz |
|---------|----------|-----------|
| "Quero saber quem sao meus concorrentes" | OBJ 1 | Descobre 20-40 concorrentes (diretos + indiretos), valida 70%+ como anunciantes ativos |
| "Quais ofertas estao escaladas nesse nicho?" | OBJ 2 | Encontra ofertas validadas com score de escala, analisa estrutura de cada uma |
| "Quem esta mais escalado e como opera?" | OBJ 3 | Rankeia concorrentes por escala, gera dossie profundo dos top 5-10 |
| "Mapeia o funil completo desse concorrente" | OBJ 4 | Descobre todas as paginas do funil, classifica, monta mapa do fluxo |
| "Faz tudo: concorrentes + ofertas + dossies" | TODOS | Executa OBJ 1 → 2 → 3 em sequencia, usando output de cada um como input do proximo |
| "Baixa a VSL desse concorrente" | OBJ 5 | Captura video VSL bloqueado por Vturb, ConvertAI, Bunny, HLS — 5 metodos em cascata |
| "Busca esse PDF/livro/material pra mim" | OBJ 6 | Pesquisa em 20+ fontes, valida links, baixa arquivo e verifica integridade |
| "Infiltra o funil desse concorrente" | OBJ 7 | Navega o funil inteiro via Playwright, preenche formularios, tira screenshots de cada etapa, monta mapa visual |
| "Monta o painel desse caso" / fim de cada objetivo | PAINEL | Preenche a ficha `quadro/*.json` (guia `references/quadro-infinito.md`) e roda `node [base-da-skill]/scripts/quadro/montar-quadro.js --caso [pasta-do-caso]` — sem pesquisar nada |

---

## REGRAS ABSOLUTAS

### Subagentes
1. **Cada subagente escreve em arquivo PROPRIO** — NUNCA dois subagentes escrevem no mesmo arquivo
2. Subagentes escrevem resultados INCREMENTALMENTE (a cada descoberta, Write/Edit imediatamente — nunca acumular)
3. Disparar subagentes em lotes de 3-5 (nunca 40 de uma vez)
4. Apos cada lote: verificar se arquivos de output existem E tem conteudo. Se vazio/inexistente → re-disparar (max 2 retentativas)
5. Subagente recebe prompt EXATO com queries especificas — nao instrucoes vagas

### Contexto
6. Agente principal le APENAS resumos dos arquivos (primeiras 20-30 linhas) — nunca dados brutos completos
7. Todo estado persiste em arquivos — nada depende de memoria
8. `_estado.md` e APPEND-ONLY com timestamps — nunca sobrescrever

### Qualidade
9. **Deduplicacao obrigatoria** antes de compilacao: normalizar URLs (remover www, trailing slash, lowercase), agrupar por dominio raiz
10. **Detector de afiliado**: se URL de checkout difere do dominio do anuncio, ou contem ref=/aff= → classificar como AFILIADO, nao concorrente
11. **Check de frescor**: WebFetch no dominio principal antes de incluir na lista final. Se 404/timeout → marcar "POSSIVELMENTE INATIVO"
12. Criterio minimo de inclusao: resultado deve ter pelo menos 2 sinais (pagina de vendas, ads ativos, presente em marketplace, conteudo sobre o nicho)

### Fallback
13. NUNCA tentar WebFetch direto em SimilarWeb (vai falhar). Ir direto para WebSearch alternativo
14. NUNCA depender exclusivamente de WebFetch — sempre ter WebSearch como fallback imediato
15. Para QUALQUER WebFetch: Tentativa 1 → WebFetch direto. Tentativa 2 → WebSearch "[dominio] + [dado desejado]". Tentativa 3 → servico alternativo
16. Meta Ad Library NAO e acessivel via WebFetch. Compensar com: Google Dork disclaimer Facebook + deteccao de pixel no HTML + WebSearch por "[marca] facebook ad"
16a. **PROIBIDO pegar o NUMERO do pixel da Meta e do GTM**. Pode anotar SO se a ferramenta existe ("tem pixel da Meta: sim"; "tem GTM: sim"). NUNCA copiar, salvar, citar ou buscar pelo ID do pixel (ex.: 15-16 digitos do fbq('init')) nem pelo ID do container GTM (GTM-XXXX). Nada de busca reversa por ID (BuiltWith/PublicWWW por pixel ou GTM). Se o ID aparecer num texto ou print salvo, nao transcrever.

### Exclusoes
17. NAO comprar produtos, criar emails reais ou se inscrever como afiliado. PODE navegar automaticamente via Playwright para: preencher formularios, agendar horarios, capturar screenshots, interagir com paginas multi-step. Usar dados ficticios padrao (nome: Pesquisa Mercado, email: pesquisa@example.com, telefone: 11999999999). PODE baixar materiais gratuitos (PDFs, lead magnets, iscas) de qualquer site.
18. NAO usar ferramentas pagas que exigem login (BigSpy, AdHeart, Video AdVault) — usar apenas metodos acessiveis via WebSearch/WebFetch/Playwright

---

## PROCESSO INICIAL (todos os objetivos)

### Passo 0: Atualizar a skill, achar a pasta fixa e montar os paineis que faltam (ao iniciar a skill)
PRIMEIRA coisa, antes de qualquer outro comando, rodar (em silencio; demora no maximo alguns segundos e so confere
o GitHub uma vez por dia):

```bash
node [base-da-skill]/scripts/atualizar-skill.js
```

- Se imprimir nada: seguir normalmente, sem comentar.
- Se imprimir `Funnel Hacking atualizado (versão X)`: mostrar essa linha ao usuario (uma linha so) e reler o SKILL.md
  inteiro antes de continuar (ele mudou), seguindo as instrucoes novas a partir do Passo 0, sem rodar o atualizador de novo.
- Sem internet ou qualquer erro: o comando fica calado e a skill continua com a versao que ja tem.

TODA pesquisa e TODOS os paineis moram numa pasta so, fixa, criada na primeira vez que a skill roda: a pasta
Documentos do usuario + `Funnel Hacking` (no Mac: `~/Documents/Funnel Hacking`, que o Finder mostra como "Documentos";
no Windows: a pasta Documentos de verdade, mesmo se estiver no OneDrive). NUNCA salvar pesquisa na pasta onde o
Claude Code foi aberto.

Antes de tudo, rodar:

```bash
node [base-da-skill]/scripts/quadro/pasta-do-funnel-hacking.js
```

Usar o caminho impresso como `[pasta-do-funnel-hacking]` (caminho completo). Toda pesquisa vai para
`[pasta-do-funnel-hacking]/[nome-do-alvo]/`.

Se a `[pasta-do-funnel-hacking]` estiver vazia (primeira pesquisa), pular o resto deste passo em silencio.
Senao, rodar (de qualquer pasta; nao precisa de `--raiz`):

```bash
node [base-da-skill]/scripts/quadro/casos-sem-quadro.js --montar
```

- Casos com ficha (`quadro/`) mas sem `QUADRO-INFINITO-*.html`, ou com o HTML mais velho que a ficha → o comando monta sozinho.
- Casos da lista `preencher` (tem material de pesquisa salvo, mas nao tem ficha; casos antigos sem `_estado.md` entram so se estiverem dentro de "Casos com Hacking Etico Feito/"; em qualquer outro lugar a pasta precisa de `_estado.md` ou `quadro/` para ser caso) → UM POR VEZ, avisando o usuario em
  uma linha, preencher a ficha a partir dos arquivos que a pesquisa JA salvou (guia `references/quadro-infinito.md`) e
  rodar o montador. NUNCA pesquisar nada neste passo. A lista `sem material` (caso sem nenhum arquivo de pesquisa alem do `_estado.md`) nao se preenche. Pontas (pastas citadas no `pontas.json` de outro caso) nao entram.
- No fim, dizer o que foi montado e o que ficou faltando (com o motivo). Nao bloquear o pedido do usuario: se houver
  muitos casos para preencher, avisar e deixar para depois do pedido.

### Passo 1: Coletar Inputs
Perguntar ao usuario:
- Qual objetivo? (1, 2, 3, 4, ou todos)
- Qual nicho/mercado?
- Keywords principais (3-5)
- Produto/problema que resolve (1 frase)
- URL do concorrente (apenas OBJ 4)
- Ja tem lista de concorrentes? (para OBJ 3)

### Passo 2: Criar Estrutura de Pastas

UM CASO = UMA EMPRESA OU UM ESPECIALISTA (o dono dos funis), NUMA DATA. Cada caso recebe sua PROPRIA subpasta dentro
de `[pasta-do-funnel-hacking]` (a pasta fixa do Passo 0), com o nome do dono + a data do inicio da pesquisa:
`[nome-da-empresa-ou-especialista]-[AAAA-MM-DD]`. Normalizar o nome: letras minusculas, sem acentos, espacos viram hifens.
Exemplos: "Maria Exemplo" em 07/12/2026 → maria-exemplo-2026-12-07 | "João da Silva Teste" → joao-da-silva-teste-2026-12-07
- O dono pode ter varios funis e produtos: todos moram no MESMO caso (o quadro mostra os funis e a escada de valor inteira).
- Pesquisa nova do mesmo dono meses depois = caso NOVO, com a data nova (o quadro antigo fica como registro daquela data).
  Retomar uma pesquisa interrompida = a mesma pasta (nao criar outra data).
- Nunca um caso por nicho nem por pesquisa: um caso que mistura funis de varias empresas nao se acha depois.

PESQUISA DE MERCADO (Objetivos 1, 2 e 3 sobre um NICHO, sem um dono definido) mora fora da lista de casos, em
`[pasta-do-funnel-hacking]/_pesquisas-de-mercado/[nicho]-[AAAA-MM-DD]/` (pasta com "_" na frente nao aparece no painel).
Dela nascem os casos de cada empresa ou especialista escolhido (ver "Etapa 5" do Objetivo 2). Nesse caso, onde esta
escrito `[nome-do-alvo]` nos Objetivos 1, 2 e 3, leia `_pesquisas-de-mercado/[nicho]-[AAAA-MM-DD]`.

```
[pasta-do-funnel-hacking]/   ← Documentos/Funnel Hacking (pasta fixa)
  [nome-do-alvo]/          ← SEMPRE criar esta subpasta primeiro (caso: empresa-ou-especialista-AAAA-MM-DD)
    _estado.md
    _prompt-retomada.md
    objetivo-1-concorrentes/
      _concorrentes.md
    objetivo-2-ofertas/
      _ofertas.md
    objetivo-3-escalados/
      ranking.md
      dossies/
    objetivo-4-funis/
    screenshots/           ← prints de TODA pagina: NN-<slug>-desktop.png + NN-<slug>-celular.png
    swipefile/
```

Criar APENAS as subpastas do objetivo solicitado dentro de [nome-do-alvo]/.
NUNCA criar arquivos direto em `[pasta-do-funnel-hacking]` — sempre dentro da subpasta do alvo.
Todo caminho relativo desta skill (`objetivo-4-funis/`, `swipefile/`, `vsls-capturados/`...) e dentro de
`[pasta-do-funnel-hacking]/[nome-do-alvo]/`. Aos subagentes, passar SEMPRE esse caminho completo.

### Passo 3: Inicializar Estado
Escrever em `[pasta-do-funnel-hacking]/[nome-do-alvo]/_estado.md`:
```
# Estado do Funnel Hacking
Alvo: [nome do alvo]
Nicho: [nicho]
Keywords: [keywords]
Produto/Problema: [produto]
Objetivo ativo: [N]

## Log
[YYYY-MM-DD HH:MM] INICIO - Objetivo [N] - Etapa 0 - Setup completo
```

### Passo 4: Expandir Keywords
Antes de iniciar pesquisa, gerar lista expandida:
- Sinonimos das keywords
- Termos do problema (como o publico descreve)
- Termos do publico-alvo
- Versoes em ingles (se nicho internacional)
- Variacoes: "melhor [X]", "top [X]", "como [X]", "[X] funciona"

### Passo 5: Painel do caso (quadro infinito)
Cada caso pesquisado vira um painel visual: `[pasta-do-funnel-hacking]/[nome-do-alvo]/QUADRO-INFINITO-[ALVO].html` (abre com dois
cliques, sem internet) + a lista `[pasta-do-funnel-hacking]/CASOS-HACKEADOS.html`. A IA NAO escreve HTML: preenche a FICHA
(`[pasta-do-funnel-hacking]/[nome-do-alvo]/quadro/*.json`, 11 pecas) seguindo `references/quadro-infinito.md` e roda o montador:

```bash
node [base-da-skill]/scripts/quadro/montar-quadro.js --caso "[pasta-do-funnel-hacking]/[nome-do-alvo]"
```

Caminho entre aspas (a pasta tem espaco). Caso dentro da `[pasta-do-funnel-hacking]` (mesmo em subpastas, como
"Casos com Hacking Etico Feito/"): a lista `CASOS-HACKEADOS.html` fica sozinha na `[pasta-do-funnel-hacking]`, sem `--raiz`.
`--raiz <pasta>` so para caso guardado fora dela.

Regras:
- No fim de CADA objetivo que pesquisou o caso (2, 3, 4, 5, 7 e o registro de pontas): preencher a SUA peca da ficha
  (ver tabela "De onde vem cada peca" no guia) e rodar o montador
- A ficha so APONTA para os arquivos que a pesquisa salvou (caminho relativo a pasta do caso); nunca copiar, mover ou editar midia
- Se o conferidor recusar (linhas com ❌), corrigir a ficha e rodar de novo — o quadro so e gravado sem erros
- Abrir sempre de dentro da pasta do caso (o HTML acha prints e videos por caminho relativo)
- MOSTRAR o painel ao usuario (pedido "abra o painel", "quero ver os casos", fim de uma pesquisa): abrir SEMPRE pelo
  ajudante do painel, que liga em segundo plano (so neste computador, endereco `http://127.0.0.1:47815/`) e abre a lista:
  ```bash
  node [base-da-skill]/scripts/quadro/ajudante-do-painel.js --abrir
  ```
  Pelo ajudante, os tres pontinhos de cada caso da lista tem "Excluir caso": a lista pergunta "tem certeza?" e, se sim,
  a pasta do caso vai para a LIXEIRA do computador (da para recuperar). Aberta por dois cliques, a lista nao pode
  excluir (trava do navegador) e explica como abrir pelo ajudante. O ajudante desliga sozinho depois de 8 horas sem uso.
- Usuario pede no chat para excluir um caso: confirmar com ele o nome do caso ("Excluir X? A pasta vai para a
  Lixeira.") e, so depois do sim, rodar `node [base-da-skill]/scripts/quadro/ajudante-do-painel.js --excluir "<pasta-do-caso>"`
  (o nome da pasta dentro de `[pasta-do-funnel-hacking]`; casos antigos: `"Casos com Hacking Etico Feito/<pasta>"`).
  Nunca apagar pasta de caso com `rm`.

---

## OBJETIVO 1: DESCOBRIR CONCORRENTES

**Meta:** 20-40 concorrentes (20-30 diretos + 10-20 indiretos), 70%+ anunciantes ativos confirmados.

### Etapa 1: Discovery — Concorrentes DIRETOS

Disparar 5 subagentes em paralelo (1 lote):

**Subagente 1 — Busca Google:**
```
TAREFA: Pesquisar concorrentes diretos via Google para o nicho [NICHO].
Keywords: [LISTA]

EXECUTAR estas buscas NA ORDEM:
1. WebSearch: "[keyword1] curso/produto/servico"
2. WebSearch: "[keyword2] curso/produto/servico"
3. WebSearch: "melhor [keyword1]"
4. WebSearch: "top [keyword1] 2025 2026"
5. WebSearch: "como [problema] [keyword1]"
6. WebSearch: "[keyword1] comprar/assinar"
Repetir para cada keyword.

Para CADA resultado: extrair nome, dominio, tipo de resultado (organico/ad).
Escrever IMEDIATAMENTE em: objetivo-1-concorrentes/busca-google.md
Formato por linha: | Nome | URL | Tipo (organico/ad) | Keyword que encontrou |
Se busca retorna >50% irrelevante → refinar com aspas ou qualificadores.
```

**Subagente 2 — Google Dorking:**
```
TAREFA: Encontrar landing pages com anuncios Meta no nicho [NICHO].

EXECUTAR:
1. WebSearch: intext:"This site is not a part of the Facebook" intext:[keyword1]
2. WebSearch: intext:"This site is not a part of the Facebook" intext:[keyword2]
3. WebSearch: intext:"This site is not a part of the Facebook" intext:[keyword3]
4. WebSearch: intext:"Este site nao faz parte do Facebook" intext:[keyword1]

Para CADA resultado: extrair dominio, titulo da pagina.
Escrever em: objetivo-1-concorrentes/dork-facebook.md
Formato: | Dominio | Titulo | Keyword |
```

**Subagente 3 — Marketplaces:**
```
TAREFA: Encontrar produtos/produtores em marketplaces digitais no nicho [NICHO].

EXECUTAR:
1. WebSearch: site:hotmart.com [keyword1]
2. WebSearch: site:kiwify.com.br [keyword1]
3. WebSearch: site:eduzz.com [keyword1]
4. WebSearch: site:monetizze.com.br [keyword1]
5. WebSearch: "mais vendidos [nicho] hotmart"
6. WebSearch: "mais vendidos [nicho] kiwify"
7. WebSearch: site:hotmart.com [keyword2]
8. WebSearch: site:kiwify.com.br [keyword2]
9. WebSearch: "[nicho] produto digital"
10. WebSearch: "[nicho] curso online"

Para CADA resultado: extrair nome do produto, produtor, plataforma, URL.
Escrever em: objetivo-1-concorrentes/marketplaces.md
Formato: | Produto | Produtor | Plataforma | URL |
```

**Subagente 4 — YouTube + Google Trends:**
```
TAREFA: Encontrar concorrentes via YouTube e Google Trends no nicho [NICHO].

EXECUTAR:
1. WebSearch: site:youtube.com "[keyword1]" ad
2. WebSearch: site:youtube.com "[keyword1]" review
3. WebSearch: "[keyword1] youtube canal"
4. WebSearch: site:youtube.com "[keyword2]" curso
5. WebSearch: "[nicho] google trends 2025 2026"
6. WebSearch: "[keyword1]" trending

Para CADA canal/pessoa: extrair nome, URL do canal, tipo de conteudo.
Escrever em: objetivo-1-concorrentes/youtube-trends.md
```

**Subagente 5 — Reclame Aqui + Forums:**
```
TAREFA: Encontrar concorrentes via Reclame Aqui e forums no nicho [NICHO].

EXECUTAR:
1. WebSearch: site:reclameaqui.com.br "[keyword1]"
2. WebSearch: site:reclameaqui.com.br "[keyword2]"
3. WebSearch: site:reclameaqui.com.br "[nicho] curso"
4. WebSearch: site:reddit.com "[problema em ingles]"
5. WebSearch: "[nicho] grupo facebook"
6. WebSearch: "[nicho] comunidade"
7. WebSearch: "[nicho] reclamacao"

Para CADA resultado: extrair nome/marca, URL, contexto.
Escrever em: objetivo-1-concorrentes/reclameaqui-forums.md
```

**Pos-lote:** Agente principal verifica se os 5 arquivos existem e tem conteudo. Re-dispara qualquer subagente que falhou.

### Etapa 2: Discovery — Concorrentes INDIRETOS

Disparar 2 subagentes:

**Subagente "Arvore de Solucoes":**
```
TAREFA: Encontrar concorrentes INDIRETOS — quem resolve o mesmo PROBLEMA de forma DIFERENTE.
Problema do publico: [PROBLEMA]
Nicho: [NICHO]

EXECUTAR:
1. WebSearch: "como [resolver o problema] site:.com.br"
2. WebSearch: "alternativas para [tipo de produto]"
3. WebSearch: "[problema] solucao diferente"
4. WebSearch: "[problema] app"
5. WebSearch: "[problema] profissional"
6. WebSearch: "[problema] metodo"
7. WebSearch: "[problema] tratamento"
8. WebSearch: "[problema] servico"

Para cada TIPO de solucao diferente encontrada:
- Classificar a categoria (app, servico, produto fisico, profissional, curso, etc.)
- Listar quem oferece

Escrever em: objetivo-1-concorrentes/indiretos-solucoes.md
Formato: | Categoria | Nome | URL | Como resolve o problema |
```

**Subagente "Competidores por Atencao":**
```
TAREFA: Encontrar quem compete pela ATENCAO do mesmo publico-alvo.
Publico: [PUBLICO]
Nicho: [NICHO]

EXECUTAR:
1. WebSearch: "[publico-alvo] influencer instagram"
2. WebSearch: "[publico-alvo] canal youtube"
3. WebSearch: "[publico-alvo] blog"
4. WebSearch: "[publico-alvo] podcast"
5. WebSearch: "[nicho] criador de conteudo"

Para CADA resultado: extrair nome, plataforma, URL, tipo de conteudo.
Escrever em: objetivo-1-concorrentes/indiretos-atencao.md
```

### Etapa 3: Validacao de Anunciantes Ativos

**CRITICO:** Meta de 70%+ anunciantes ativos confirmados.

Agente principal:
1. Le todos os arquivos da Etapa 1 e 2
2. Compila lista unica de concorrentes em `_concorrentes.md`
3. Aplica deduplicacao (normalizar URLs, agrupar por dominio raiz)
4. Aplica detector de afiliado (remover afiliados da lista de concorrentes)
5. Dispara subagentes de validacao em lotes de 5

**Para cada lote de 5 concorrentes, subagente de validacao:**
```
TAREFA: Validar se estes concorrentes sao anunciantes ativos.
Concorrentes: [LISTA DE 5 com nome + URL]

Para CADA concorrente, executar TODOS estes checks:
1. WebSearch: "[nome/marca]" facebook ads library
2. WebSearch: "[dominio]" ads
3. WebSearch: "[marca]" anuncio
4. WebSearch: "[marca]" "sponsored" OR "patrocinado"
5. WebSearch: "[dominio]" google ads
6. WebFetch: [URL principal] → analisar HTML:
   - Tem fbq( ou facebook pixel? → +1 ponto
   - Tem gtag( ou Google Ads tag? → +1 ponto
   - Tem ttq ou TikTok pixel? → +1 ponto

SCORE:
- 0-1 positivos = PROVAVELMENTE INATIVO
- 2-3 positivos = POSSIVELMENTE ATIVO
- 4+ positivos = CONFIRMADO ATIVO

SE score baixo (0-1), tentar FALLBACKS:
- WebSearch pelo nome do expert/dono (nao so marca)
- WebSearch pelo @ do Instagram
- WebSearch pelo dominio sem www
- WebSearch variacoes do nome (com/sem acento, abreviado)
- WebSearch pelo nome do produto principal
SO marcar "dados insuficientes" se TODOS falharem (7+ tentativas).

Escrever em: objetivo-1-concorrentes/validacao-lote-[N].md
Formato: | Nome | URL | Score | Checks positivos | Status |
```

### Etapa 4: Compilacao

Agente principal:
1. Le todos os arquivos de validacao
2. Merge na `_concorrentes.md` com scores
3. Gera `relatorio-final.md`:
   - Total encontrados: X diretos + Y indiretos
   - Anunciantes confirmados: Z% (meta: 70%+)
   - Top 10 por score (candidatos para OBJ 3)
   - Lista completa organizada por tipo
4. Atualiza `_estado.md`: "OBJETIVO 1 COMPLETO"
5. Painel: preenche `quadro/concorrentes.json` (guia `references/quadro-infinito.md`) e roda `scripts/quadro/montar-quadro.js` (Passo 5)

Se <70% anunciantes ativos:
- WebSearch "maiores [nicho] brasil 2026"
- WebSearch "top [tipo de produto] [nicho]"
- WebSearch "[nicho] quem sao os lideres"
- Adicionar novos nomes encontrados e re-validar

---

## OBJETIVO 2: ENCONTRAR OFERTAS ESCALADAS

**Meta:** Lista de ofertas validadas com score de escala (3+ testes = confirmada).

### Etapa 1: Discovery — 8 Metodos (subagentes em lotes)

**Lote 1 (3 subagentes):**

**Subagente M1 — Busca por Ads:**
```
TAREFA: Encontrar ofertas com anuncios ativos no nicho [NICHO].

EXECUTAR:
1. WebSearch: "[keyword1]" facebook ad 2025 2026
2. WebSearch: "[keyword2]" anuncio facebook
3. WebSearch: "[keyword1]" instagram ad
4. WebSearch: "[keyword1]" youtube ad
5. WebSearch: "[nicho]" ad running
6. WebSearch: "[keyword1]" google ads

Para CADA anunciante: nome, URL destino, tempo ativo estimado.
Escrever em: objetivo-2-ofertas/m1-ads.md
```

**Subagente M3 — Google Dork Checkouts:**
```
TAREFA: Encontrar produtos ativos via checkouts indexados no nicho [NICHO].

EXECUTAR:
1. WebSearch: site:pay.kiwify.com.br [keyword1]
2. WebSearch: site:go.hotmart.com [keyword1]
3. WebSearch: site:pay.hotmart.com [keyword1]
4. WebSearch: site:app.monetizze.com.br [keyword1]
5. WebSearch: site:sun.eduzz.com [keyword1]
6. Repetir para keyword2 e keyword3.
7. WebSearch: site:pay.kiwify.com.br [keyword2]
8. WebSearch: site:go.hotmart.com [keyword2]

Cada resultado = produto ativo naquele nicho.
Escrever em: objetivo-2-ofertas/m3-checkouts.md
Formato: | Produto | Plataforma | URL checkout | Keyword |
```

**Subagente M4 — Reclame Aqui (paradoxo do volume):**
```
TAREFA: Encontrar ofertas com alto volume de vendas via reclamacoes.
Logica: MAIS reclamacoes = MAIS vendas. Ninguem reclama de produto que ninguem compra.

EXECUTAR:
1. WebSearch: site:reclameaqui.com.br "[keyword1]"
2. WebSearch: site:reclameaqui.com.br "[keyword2]"
3. WebSearch: site:reclameaqui.com.br "[nicho] curso"
4. WebSearch: site:reclameaqui.com.br "[nicho] produto"
5. WebSearch: "[keyword1]" reclameaqui reclamacoes

Para CADA resultado: nome da empresa/produto, volume de reclamacoes, nota.
Escrever em: objetivo-2-ofertas/m4-reclameaqui.md
```

**Lote 2 (3 subagentes):**

**Subagente M5 — YouTube + Reviews:**
```
TAREFA: Encontrar ofertas escaladas via YouTube no nicho [NICHO].

EXECUTAR:
1. WebSearch: "[keyword1]" youtube ad views
2. WebSearch: "[keyword1]" review youtube
3. WebSearch: "[keyword2]" review youtube
4. WebSearch: "[nicho]" "funciona mesmo" youtube
5. WebSearch: "[nicho]" "vale a pena" youtube
6. WebSearch: "[keyword1]" unboxing OR review

Ads com muitos views/comentarios = escala.
Escrever em: objetivo-2-ofertas/m5-youtube.md
```

**Subagente M13 — Google Dork Disclaimer Facebook:**
```
TAREFA: Encontrar TODAS as landing pages com anuncios Meta no nicho.

EXECUTAR:
1. WebSearch: intext:"This site is not a part of the Facebook" intext:[keyword1]
2. WebSearch: intext:"This site is not a part of the Facebook" intext:[keyword2]
3. WebSearch: intext:"This site is not a part of the Facebook" intext:[keyword3]
4. WebSearch: intext:"Este site nao faz parte do Facebook" intext:[keyword1]

Cada resultado = oferta ativa com ads Meta.
Escrever em: objetivo-2-ofertas/m13-disclaimer.md
```

**Subagente M6 — Google Trends:**
```
TAREFA: Analisar tendencias de busca para marcas/produtos do nicho.

EXECUTAR:
1. WebSearch: "[marca1]" google trends
2. WebSearch: "[marca2]" vs "[marca3]" tendencia
3. WebSearch: "[nicho]" tendencia 2025 2026
4. WebSearch: "[keyword1]" volume busca crescendo
5. WebSearch: google trends "[keyword1]" "[keyword2]"

Classificar: subindo = escalando agora, estavel 6+ meses = evergreen, caindo = saturando.
Escrever em: objetivo-2-ofertas/m6-trends.md
```

**Lote 3 (2 subagentes — analise de dominios encontrados):**

Para os TOP 20 dominios encontrados nos lotes anteriores:

**Subagente M2 — Trafego Estimado:**
```
TAREFA: Estimar trafego dos top dominios encontrados.
Dominios: [LISTA DOS TOP 20]

NUNCA tentar WebFetch em SimilarWeb (bloqueado).
Para CADA dominio:
1. WebSearch: "[dominio]" traffic monthly visitors
2. WebSearch: "[dominio]" similarweb
3. WebSearch: "[dominio]" alexa rank
4. Se encontrar dados → registrar estimativa

Escrever em: objetivo-2-ofertas/m2-trafego.md
Formato: | Dominio | Trafego estimado | Fonte do dado |
```

**Subagente M11 — Archive.org:**
```
TAREFA: Verificar historico e frequencia de snapshots no Archive.org.
Dominios: [LISTA DOS TOP 20]

Para CADA dominio:
1. WebFetch: web.archive.org/web/*/[dominio]
2. Se bloqueado → WebSearch: "[dominio]" archive.org snapshots
3. Anotar: frequencia de capturas (diario/semanal/mensal/raro)
   - Diario = muito trafego = muito escalado
   - Semanal = trafego medio
   - Mensal/raro = pouco trafego

Escrever em: objetivo-2-ofertas/m11-archive.md
```

### Etapa 2: Validacao Cruzada

Subagente de validacao:
```
TAREFA: Validar ofertas encontradas com score de escala.

Para CADA oferta candidata, checar:
1. Longevidade: evidencia de anuncio > 30 dias? (+1)
2. Trafego: estimativa > 50K/mes? (+1)
3. Quantidade de anuncios ativos > 5? (+1)
4. Aparece em checkout de plataforma? (+1)
5. Tem reclamacoes no Reclame Aqui? (+1)
6. Google Trends com volume? (+1)
7. Encontrada por mais de 1 metodo? (+1)

SCORE:
- 0-2 = DUVIDOSA
- 3-4 = VALIDADA
- 5+ = CONFIRMADA ESCALADA

Escrever em: objetivo-2-ofertas/validacao.md
```

### Etapa 3: Analise de Estrutura (ofertas com score 3+)

Para cada oferta validada, subagente de analise:
```
TAREFA: Analisar estrutura da oferta [NOME] em [URL].

1. WebFetch na pagina de vendas
2. Extrair:
   - Headline principal (promessa)
   - Sub-headline
   - Mecanismo unico (o "por que" funciona)
   - Estrutura de preco (valor, parcelas, desconto)
   - Bonus listados
   - Tipo de garantia (7/30/90 dias)
   - Urgencia/escassez (timer, vagas)
   - CTA (texto do botao)
   - Plataforma de checkout
3. Se pagina JS-heavy (HTML vazio):
   - Extrair de <meta og:title>, <meta og:description>
   - Anotar SO quais ferramentas de rastreio existem (sim/nao) — NUNCA o numero do pixel ou do GTM (regra 16a)
   - WebSearch: cache:[url]

Escrever em: objetivo-2-ofertas/estrutura-[nome-normalizado].md
```

### Etapa 4: Compilacao

Agente principal gera:
- `_ofertas.md`: lista ranqueada com scores
- `estruturas.md`: analise da estrutura de cada oferta validada
- `padroes.md`: o que as top ofertas tem em comum (headlines, precos, garantias, mecanismos)
- NAO montar quadro na pasta da pesquisa de mercado: o painel e por empresa ou especialista (Etapa 5)

### Etapa 5: Escolha do usuario e um quadro por empresa ou especialista

No fim, com o ranking pronto, PERGUNTAR ao usuario (uma pergunta so, com os numeros desta pesquisa):
"Achei [N] ofertas validadas, de [M] empresas/especialistas. Quais vao para o painel visual do Funnel Hacking?
(1) todas as [N]; (2) so as 3 mais escaladas; (3) so as 5 mais escaladas."
Esperar a resposta. Nao escolher pelo usuario.

Depois da resposta:
1. Pegar as ofertas escolhidas (as mais escaladas = as do topo do ranking da Etapa 4) e agrupar por DONO (a empresa ou
   o especialista que vende). Duas ofertas do mesmo dono = um caso so, com os dois funis.
2. Para cada dono: criar o caso `[pasta-do-funnel-hacking]/[empresa-ou-especialista]-[AAAA-MM-DD]/` (Passo 2) com o
   `_estado.md` (Passo 3), anotando a origem: `Origem: _pesquisas-de-mercado/[nicho]-[AAAA-MM-DD] (Objetivo 2)`.
   Se ja existir caso desse dono com a data de hoje, usar o mesmo.
3. Para cada caso: rodar o Objetivo 4 (funil completo + escada de valor inteira do dono), partindo do que esta pesquisa
   ja achou (enderecos, precos, anuncios ativos, inicio do anuncio mais antigo) e salvando prints e capturas DENTRO da
   pasta do caso. Preencher a ficha (`quadro/`, guia `references/quadro-infinito.md`) e rodar o montador (Passo 5).
4. No fim: listar os casos criados (nome + quantos funis) e abrir o painel pelo ajudante (Passo 5).

---

## OBJETIVO 3: CONCORRENTES ESCALADOS

**Meta:** Ranking de escala + dossie profundo dos top 5-10.

### Etapa 1: Ranking por Escala

Para cada concorrente (lotes de 5 subagentes):

**Subagente de Ranking:**
```
TAREFA: Avaliar nivel de escala do concorrente [NOME] ([URL]).

1. WebSearch: "[marca]" ads ativos facebook
2. WebSearch: "[dominio]" traffic visitors
3. WebSearch: "[marca]" google trends volume
4. WebFetch: [URL] → contar pixels, tags, complexidade da stack
5. WebSearch: site:reclameaqui.com.br "[marca]"

SCORE (1-15, 5 pontos por criterio):
A. Volume de ads (0-5): nenhum=0, 1-3=1, 4-10=3, 10+=5
B. Trafego estimado (0-5): <10K=0, 10-50K=2, 50-200K=4, 200K+=5
C. Presenca/busca (0-5): nenhuma=0, alguma=2, significativa=4, dominante=5

Escrever em: objetivo-3-escalados/ranking-[nome].md
Formato: Nome | URL | Score A | Score B | Score C | TOTAL
```

Agente principal ordena e seleciona top 5-10 para deep dive.

### Etapa 2: Deep Dive (1 subagente pesado por concorrente)

**Para cada concorrente-alvo, subagente executa TODA a sequencia:**

```
TAREFA: Gerar dossie completo do concorrente [NOME] ([URL]).
Escrever TUDO em: objetivo-3-escalados/dossies/dossie-[nome].md
Escrever CADA achado IMEDIATAMENTE apos encontra-lo. Nunca acumular.

=== B1. REDE DE DOMINIOS ===
1. WebFetch: [URL principal] → anotar SO quais ferramentas existem (Meta, Google, TikTok: sim/nao) — NUNCA o numero do pixel ou do GTM (regra 16a)
2. WebSearch: "[marca]" OR "[dominio]" → outros dominios da mesma marca (sem busca por pixel/GTM)
3. WebSearch: site:*.[dominio] → subdominios
4. WebSearch: "[dominio]" related domains
5. WebFetch: viewdns.info/reverseip/?host=[dominio]
   SE bloqueado → WebSearch: "viewdns [dominio] reverse ip"
   SE bloqueado → WebSearch: "[dominio] hosted sites"
   SE bloqueado → WebSearch: "securitytrails [dominio] subdomains"

Registrar: lista completa de dominios da operacao.

=== B2. TRAFEGO REAL ===
Para CADA dominio da rede:
1. WebSearch: "[dominio]" traffic monthly
2. WebSearch: "[dominio]" similarweb
Somar TUDO = trafego real da operacao.

=== B3. STACK TECNOLOGICO ===
WebFetch: [URL principal] → analisar HTML completo:
- Construtor (ClickFunnels, WordPress, Convertri, etc.)
- Email marketing (ActiveCampaign, MailChimp, etc.)
- Processador pagamento (Kiwify, Hotmart, Stripe, etc.)
- Pixels: Meta, Google, TikTok
- CDN, chat, CRM

=== B4. PAGINAS DO FUNIL ===
Executar Google Dorking completo:
1. WebSearch: site:[dominio]
2. WebSearch: site:[dominio] inurl:upsell
3. WebSearch: site:[dominio] inurl:obrigado
4. WebSearch: site:[dominio] inurl:checkout
5. WebSearch: site:[dominio] inurl:oto
6. WebSearch: site:[dominio] inurl:thankyou
7. WebSearch: site:[dominio] inurl:members
8. WebSearch: site:[dominio] inurl:especial
9. WebSearch: site:[dominio] inurl:webinar
10. WebSearch: site:[dominio] inurl:aula
11. WebSearch: site:[dominio] inurl:downsell
12. WebSearch: site:[dominio] inurl:upgrade
13. WebSearch: site:[dominio] inurl:oferta
14. WebFetch: [dominio]/robots.txt
15. WebFetch: [dominio]/sitemap.xml
16. WebFetch: [dominio]/wp-sitemap.xml

Registrar: lista de TODAS as URLs encontradas com classificacao.

=== B5. PRESENCA SOCIAL ===
1. WebSearch: "[marca]" instagram
2. WebSearch: "[marca]" instagram bio link
3. WebSearch: "[marca]" linktr.ee OR linkin.bio
4. Se encontrar link da bio → WebFetch no link
5. WebSearch: "[marca]" tiktok
6. WebSearch: "[marca]" youtube canal

=== B6. CRIATIVOS (swipefile) ===
1. WebSearch: "[marca]" facebook ad anuncio
2. WebSearch: "[marca]" anuncio patrocinado
3. Para cada anuncio encontrado: formato, hook, URL destino, tempo ativo
4. Salvar em: swipefile/criativos-[nome].md

=== B7. DADOS DO PROPRIETARIO ===
1. WebSearch: "[dominio]" whois registrante
2. WebSearch: "[dominio]" registro.br
3. Se encontrar CNPJ → WebSearch: "[CNPJ]" outros dominios
4. Se encontrar email → WebSearch: "[email]" dominios

COMPILAR dossie final com formato:
# Dossie: [NOME]
## Rede de Dominios
## Trafego Real Total
## Stack Tecnologico
## Paginas do Funil
## Presenca Social
## Criativos
## Dados do Proprietario
## INSIGHTS: pontos fortes, fraquezas, oportunidades
```

### Etapa 3: Compilacao

Agente principal gera:
- `ranking.md`: ranking final com scores
- `comparativo.md`: o que todos os top tem em comum vs. diferenciais
- `oportunidades.md`: gaps e oportunidades identificadas
- painel: preenche `quadro/concorrentes.json` (escalados e ranking) e roda `scripts/quadro/montar-quadro.js` (Passo 5)

---

## OBJETIVO 4: MAPEAR FUNIL COMPLETO DE UM CONCORRENTE

**Meta:** Mapa completo de todas as paginas, fluxo, classificacao de cada etapa.

**Cloaker:** quando o link do anuncio entrega uma pagina para robos/revisores e outra
para o clique real, salvar AS DUAS paginas (prints de computador e de celular de cada uma, mais o HTML) e registrar no mapa
qual e a FALSA e qual e a REAL, com a prova (quais acessos devolveram cada uma, o que liberou a real). No painel, as duas
viram etapas com `cloaker` (ver `references/quadro-infinito.md`, secao 7.2).

**Portas paralelas:** varias pecas de venda da frente (VSL, quiz, pagina, captura, webinar) do MESMO produto sao portas
paralelas para o checkout. So registrar "a pagina A leva a pagina B" quando o botao ou o redirecionamento foi VISTO
(com a fonte); senao, cada porta leva ao seu checkout.

### Etapa 1: Descoberta de Paginas

**Subagente pesado (1 unico, muitas queries):**
```
TAREFA: Descobrir TODAS as paginas do funil de [DOMINIO].
Escrever CADA achado IMEDIATAMENTE em: objetivo-4-funis/paginas-[nome].md

=== CAMADA 1: Busca Estrutural ===
1. WebFetch: [dominio]/robots.txt → listar Disallow (revela o que tentam esconder)
2. WebFetch: [dominio]/sitemap.xml
3. WebFetch: [dominio]/wp-sitemap.xml
4. WebFetch: [dominio]/sitemap_index.xml
5. WebFetch: [dominio]/post-sitemap.xml
6. WebFetch: [dominio]/page-sitemap.xml
7. WebFetch: pagina principal → extrair TODOS os links internos
8. WebFetch: pagina de vendas (se diferente) → extrair TODOS os links

=== CAMADA 2: Google Dorking Exaustivo ===
9. WebSearch: site:[dominio]
10. WebSearch: site:[dominio] inurl:upsell
11. WebSearch: site:[dominio] inurl:obrigado
12. WebSearch: site:[dominio] inurl:checkout
13. WebSearch: site:[dominio] inurl:oto
14. WebSearch: site:[dominio] inurl:order-bump
15. WebSearch: site:[dominio] inurl:thankyou
16. WebSearch: site:[dominio] inurl:members
17. WebSearch: site:[dominio] inurl:especial
18. WebSearch: site:[dominio] inurl:vip
19. WebSearch: site:[dominio] inurl:webinar
20. WebSearch: site:[dominio] inurl:aula
21. WebSearch: site:[dominio] inurl:downsell
22. WebSearch: site:[dominio] inurl:upgrade
23. WebSearch: site:[dominio] inurl:oferta
24. WebSearch: site:[dominio] inurl:login
25. WebSearch: site:[dominio] inurl:register
26. WebSearch: site:[dominio] inurl:promo

=== CAMADA 3: Engenharia Reversa de URLs ===
27. Se ClickFunnels: tentar /upsell, /oto, /order-confirmation, /members
28. Se Hotmart/Kiwify: extrair ID do produto → buscar outros IDs
29. Tentar variacoes: pagina-vendas-2, pagina-vendas-b, lp-v2, lp-a, lp-b

=== CAMADA 4: Subdominios ===
30. WebSearch: site:*.[dominio]
31. WebSearch: "[dominio]" subdominios

=== CAMADA 5: Rede de dominios ===
32. WebFetch: pagina principal → anotar SO quais ferramentas de rastreio existem (sem numero; regra 16a)
33. WebSearch: "[marca]" outros sites/dominios (sem busca por pixel/GTM)
34. WebFetch: viewdns.info/reverseip/?host=[dominio]
    SE bloqueado → cadeias de fallback (ver SISTEMA DE FALLBACK)

Formato de saida por URL:
| URL | Como encontrou | Status (ativo/404/redirect) |
```

### Etapa 2: Fetch e Classificacao

**Regra de prints: toda pagina descoberta e fotografada em computador E celular, pagina inteira.**
Vale para toda pagina que a pesquisa encontra (OBJ 4 mapeamento, OBJ 7 infiltracao e qualquer pagina citada num funil),
em qualquer computador (Mac ou Windows). Os prints vao em `[pasta-do-funnel-hacking]/[nome-do-alvo]/screenshots/`:
`NN-<slug>-desktop.png` (computador, tela 1440x900) e `NN-<slug>-celular.png` (celular, tela 390x844), os dois da
pagina inteira, de cima ate embaixo. `NN` = numero da pagina com 2 digitos (01, 02...); `<slug>` = nome curto da pagina.
O script rola a pagina devagar (carrega o que so aparece ao rolar), aceita o aviso de cookies e NUNCA envia formulario.
Se a pagina demorar, ele grava o que carregou e avisa `PARCIAL` — registrar o aviso junto da pagina.
Se aparecer `NAO FOI POSSIVEL TIRAR OS PRINTS`, falta o navegador dos prints neste computador: avisar o usuario UMA vez,
com o conserto que o script imprime (na pasta da skill: `npm install` e `npx playwright install chromium`), e marcar as
paginas como "SEM PRINT — navegador ausente". Nunca pular os prints em silencio.

Para cada URL descoberta (subagentes em lotes de 5):
```
TAREFA: Classificar paginas do funil [CONCORRENTE].
URLs para analisar: [LISTA]

Para CADA URL:
1. WebFetch na pagina
2. Classificar como:
   - LP (Landing Page / Captura)
   - VSL (Video Sales Letter)
   - PV (Pagina de Vendas - long copy)
   - PS (Pre-sell / Artigo / Quiz)
   - CK (Checkout)
   - OB (Order Bump — geralmente embutido no checkout)
   - UP (Upsell / OTO)
   - DS (Downsell)
   - TY (Thank You / Obrigado)
   - MB (Area de Membros)
   - WB (Webinar / Aula)
   - CS (Cross-sell)
   - BK (Backend / High Ticket)
   - OT (Outro)
3. Extrair: titulo/headline, preco (se visivel), links internos, formularios
4. Se pagina JS-heavy: extrair de meta tags, og: tags, script tags
5. Se pagina protegida: registrar como "PROTEGIDO - [tipo de plataforma]"
5b. PRINTS (regra de prints): depois de classificar, se a pagina esta ATIVA (abre, nao e 404), tirar os dois prints:
   node [base-da-skill]/scripts/screenshot-page.js --url="[URL]" --ambos --output="[pasta-do-funnel-hacking]/[nome-do-alvo]/screenshots/NN-[slug]"
   → gera NN-[slug]-desktop.png e NN-[slug]-celular.png (pagina inteira). Aspas no --output (a pasta tem espaco).
   → NN = numero da pagina na lista do alvo (01, 02...); [slug] = nome curto da pagina (ex: pagina-de-vendas, checkout).
   → Se sair "PARCIAL", anotar na linha da pagina. Se sair "NAO FOI POSSIVEL TIRAR OS PRINTS", devolver o aviso ao
     agente principal (ele avisa o usuario uma vez) e marcar "SEM PRINT — navegador ausente".
5c. POP-UPS (em TODA pagina ativa: vendas, captura, VSL, quiz, checkout, upsell): procurar janelas que abrem por cima.
   Provocar os 4 jeitos comuns, um de cada vez, com o navegador (Playwright) na pagina:
   ```js
   await page.waitForTimeout(12000);                                     // 1) por tempo (5 a 15 s depois de abrir)
   await page.mouse.wheel(0, 4000); await page.waitForTimeout(2000);     // 2) ao rolar (meio e fim da pagina)
   await page.mouse.move(700, 300); await page.mouse.move(700, 0);       // 3) intencao de saida: o mouse sobe para fora
   await page.evaluate(() => document.dispatchEvent(new MouseEvent('mouseout', { relatedTarget: null, clientY: -5, bubbles: true })));
   await page.waitForTimeout(1500);                                      // 4) ao clicar num botao que abre janela (ver o HTML)
   ```
   Para CADA pop-up visto, guardar: o print recortado dele (screenshots/), o texto EXATO, os campos que pede (nome,
   e-mail, WhatsApp...), o texto do botao, quando ele abre (gatilho) e PARA ONDE o botao leva (link do botao ou a pagina
   que abre depois; em pop-up de captura, nao enviar dado de ninguem: anotar o destino pelo HTML/formulario ou marcar
   como deduzido). No painel, pop-up e `forma: "popup"` preso a pagina onde abre (`dentroDe`), com `tipo` "saida"
   (intencao de saida: texto e botao), "captura" (pede dados) ou "outro", e a ligacao SAINDO dele para o destino:
   ver "Pop-up" em `references/quadro-infinito.md`.
6. SE tipo == CK (Checkout, de QUALQUER nivel: frontend, backend ou highend) ou pagina de UPSELL/DOWNSELL depois do
   pagamento (funis americanos usam bump ate no upsell): executar EXTRACAO DE ORDER BUMPS em CASCATA.
   Detectar a plataforma pela URL e comecar pelo metodo mais provavel.
   Se o metodo primario falhar (404, HTML vazio, campo ausente), testar TODOS os outros.
   So marcar "nao encontrado" apos esgotar todos os metodos abaixo.

   METODOS DISPONIVEIS (testar em cascata ate um funcionar):

   METODO A — Endpoint _payload.json (Nuxt.js SSR):
   → Mais provavel em: Hotmart
   → WebFetch: [URL_BASE_DO_CHECKOUT]/_payload.json
   → Buscar no JSON: bumps[], orderBump, order_bump, bumpOffer
   → Extrair por bump: nome, preco, descricao, CTA

   METODO B — window.__NUXT__ no HTML (Nuxt.js SSR):
   → Mais provavel em: Kiwify
   → WebFetch na URL do checkout
   → Buscar no HTML: window.__NUXT__ = {...}
   → Parsear JSON; buscar: order_bump, bump, orderBump, bumps[]
   → Extrair por bump: nome, preco, descricao, CTA

   METODO C — __NEXT_DATA__ no HTML (Next.js SSR):
   → Mais provavel em: Ticto
   → WebFetch na URL do checkout
   → Buscar: <script id="__NEXT_DATA__" type="application/json">
   → Parsear JSON; buscar: offerData.builder.bumps[], orderBump, bumps
   → Extrair por bump: name, price, description, cta_text

   METODO D — API interna sem autenticacao:
   → Mais provavel em: Cakto
   → Extrair CODE/ID da URL do checkout
   → Tentar: WebFetch https://api.cakto.com.br/api/product/checkout/{CODE}/
   → Tentar: WebFetch https://api.[dominio].com.br/checkout/{CODE}
   → Tentar: WebFetch https://[dominio]/api/checkout/{CODE}
   → Buscar no JSON: product.bumps[], order_bumps[], bumps[]
   → Extrair por bump: name, price, description

   METODO E — Variaveis JS globais no HTML:
   → Mais provavel em: Braip
   → WebFetch na URL do checkout
   → Buscar no HTML: valor_order_bump, order_bump_price, bump_product, bump_name
   → Buscar qualquer variavel JS global com "bump" no nome
   → Extrair: nome, valor, descricao de cada variavel encontrada

   METODO F — Cards HTML de order bump:
   → Funciona em qualquer plataforma com SSR
   → WebFetch na URL do checkout
   → Buscar elementos HTML com: classe "order-bump", "orderbump", "bump", "add-on"
   → Buscar botoes com texto: "Adicionar ao carrinho", "Add to cart", "Quero adicionar"
   → Buscar secoes com preco secundario diferente do produto principal
   → Extrair: titulo, preco, descricao de cada card/secao encontrada

   METODO G — Script tags com JSON embutido:
   → Funciona em plataformas com dados pre-carregados em <script>
   → WebFetch na URL do checkout
   → Varrer todos os <script type="application/json"> e <script> com JSON inline
   → Buscar nos JSONs: "order_bump", "orderbump", "bump", "adicional", "upsell_checkout"
   → Extrair qualquer objeto que contenha nome + preco + tipo bump

   METODO H — Cache publico (fallback):
   → Usar se todos os anteriores falharem
   → WebSearch: cache:[URL_CHECKOUT] order bump
   → WebSearch: "[nome_produto]" checkout "order bump" preco
   → Buscar evidencias de order bump em prints, reviews ou descricoes externas

   METODO I — APIs gratuitas de renderizacao de browser (sem instalacao):
   → Usar quando plataforma e SPA/CSR e metodos A-H falharam
   → AVISO: estes metodos rendem a pagina EXECUTANDO JavaScript — conseguem capturar
     dados de checkouts SPA (Eduzz, Monetizze) que WebFetch nao consegue
   → Tentar em ordem:

   I.1 — Jina AI Reader (mais recomendado — gratuito, sem API key):
   WebFetch: https://r.jina.ai/[URL_CHECKOUT]
   O Jina renderiza JS e retorna o conteudo em texto limpo
   Buscar no retorno: "order bump", "adicionar", preco secundario
   ✓ VALIDADO em producao: funcionou para checkouts Eduzz (SPA) — extraiu bumps
     com nome, preco e CTA sem necessidade de Playwright ou API key

   I.2 — Google Cache (se indexado):
   WebFetch: https://webcache.googleusercontent.com/search?q=cache:[URL_CHECKOUT]
   Pode ter versao renderizada do checkout
   Buscar: dados de produto, order bump

   I.3 — ScrapingBee API gratuita (1000 creditos gratis no signup):
   WebFetch: https://app.scrapingbee.com/api/v1/?api_key=TRIAL&url=[URL_CHECKOUT]&render_js=true
   Renderiza JS completamente
   Buscar: bumps, order_bump no HTML retornado

   → Se qualquer metodo I retornar HTML com dados de produto → parsear normalmente
   → Se todos falharem → prosseguir para Metodo J

   METODO J — Auto-instalacao de Playwright (ultimo recurso para SPA):
   ⚠️  ATENCAO: Este metodo instala o Playwright APENAS para capturar order bumps
       de checkouts SPA. NAO confundir com o Objetivo 7 (infiltracao de funil completo).
       Esta instalacao e pontual, minimista e exclusiva para este fim.

   Verificar se Node.js esta disponivel:
   → Bash: node --version
   → Se Node nao existe: informar usuario "Node.js nao encontrado. Instalar em nodejs.org"
     e registrar "ORDER BUMP: requer Node.js — nao extraivel neste ambiente"

   Se Node existe, instalar Playwright (cross-platform, detectar OS):

   macOS / Linux:
   → Bash: cd /tmp && npm init -y --quiet && npm install playwright --quiet
   → Bash: node -e "require('playwright')" 2>/dev/null || npx playwright install chromium --quiet

   Windows (PowerShell):
   → Bash: cd $env:TEMP && npm init -y | Out-Null && npm install playwright --quiet
   → Bash: npx playwright install chromium --quiet

   Apos instalar, executar extracao via script Node inline:
   → Criar script temporario /tmp/extract-bump.js (ou %TEMP%\extract-bump.js no Windows):

   ```javascript
   const { chromium } = require('playwright');
   (async () => {
     const browser = await chromium.launch({ headless: true });
     const page = await browser.newPage();
     const bumps = [];
     page.on('response', async res => {
       const url = res.url();
       if (/bump|order.bump|orderbump/i.test(url) && res.headers()['content-type']?.includes('json')) {
         try { const data = await res.json(); bumps.push({ url, data }); } catch(e) {}
       }
     });
     await page.goto(process.argv[2], { waitUntil: 'networkidle', timeout: 30000 });
     await page.waitForTimeout(3000);
     const html = await page.content();
     console.log(JSON.stringify({ html_snippet: html.substring(0, 5000), network_bumps: bumps }));
     await browser.close();
   })();
   ```

   → Bash: node /tmp/extract-bump.js [URL_CHECKOUT]
   → Parsear o JSON retornado: network_bumps contem chamadas de API com dados de bump
   → Buscar em html_snippet: elementos de order bump renderizados
   → Extrair: nome, preco, descricao de cada bump encontrado

   → Limpar apos uso: rm -f /tmp/extract-bump.js (ou del %TEMP%\extract-bump.js)

   PLATAFORMAS COM LIMITACAO CONHECIDA:
   → Eduzz (sun.eduzz.com): SPA — WebFetch retorna shell vazio. Metodos A-G falham.
     PULAR direto para Metodo I.1 (Jina AI) — CONFIRMADO que funciona para Eduzz.
     Jina AI renderiza o JS do checkout e expoe order bumps completos (nome + preco + CTA).
     Se Jina falhar, usar Metodo J (Playwright).
   → Monetizze (app.monetizze.com.br): retorna 403 em WebFetch direto. Metodos A-G falham.
     Tentar Metodo I.1 (Jina AI) — pode funcionar mesmo com 403 no WebFetch direto.
     Se Jina falhar, usar Metodo J (Playwright).

   PARA CADA BUMP ACHADO, guardar: o print RECORTADO da caixa do bump (screenshots/), o texto EXATO da caixa (o copy),
   o nome e o preco. No painel, order bump e `forma: "bump"` preso a etapa ONDE A CAIXA APARECEU (`dentroDe`:
   checkout de qualquer nivel ou pagina de upsell), sem ligacao, nunca um "checkout" ligado ao checkout: ver
   "Order bump" em `references/quadro-infinito.md`.

   REGISTRAR resultado como:
   → CONFIRMADO: bump extraido por qualquer metodo com nome + preco
   → PARCIAL: encontrou evidencia mas sem preco ou nome completo
   → NAO ENCONTRADO: todos os 10 metodos testados, nenhum retornou dados de bump
   → NAO EXTRAIVEL: Node.js nao disponivel no ambiente do usuario

Escrever em: objetivo-4-funis/classificacao-[nome]-lote-[N].md
Formato: | URL | Tipo | Headline | Preco | Order Bumps | Links para | Prints (computador / celular) |
```

### Etapa 3: Montagem do Mapa

Agente principal compila tudo em `objetivo-4-funis/funil-[nome].md`:

```markdown
# Mapa do Funil: [CONCORRENTE]

## Fluxo Principal
ENTRADA (Anuncio/Link)
  → [LP] [headline] [URL] [CONFIRMADO]
     → [PV] [headline] [preco] [URL] [CONFIRMADO]
        → [CK] [plataforma] [URL] [CONFIRMADO]
           → [OB] [nome] R$[preco] [CONFIRMADO/INFERIDO/NAO EXTRAIVEL]
           → [UP1] [oferta] [preco] [URL] [CONFIRMADO/INFERIDO]
              → SE aceita → [UP2]
              → SE recusa → [DS] [preco] [URL]
                 → [TY] [URL] [CONFIRMADO]
                    → [MB] [plataforma] [URL] [CONFIRMADO/PROTEGIDO]
                       → [BK] [URL] [INFERIDO]

## Versoes Alternativas de Paginas
- PV v1: [URL] headline: "..."
- PV v2: [URL] headline: "..."

## Paginas Descobertas Nao Mapeadas no Fluxo
| URL | Tipo | Nota |

## Stack Tecnologico
- Construtor: [X]
- Checkout: [X]
- Rastreio: [quais plataformas — Meta/Google/TikTok — NUNCA o numero do pixel ou do GTM]

## Confianca
- [CONFIRMADO] = pagina acessada e classificada
- [INFERIDO] = pagina provavelmente existe (URL descoberta mas inacessivel ou padrao da plataforma)
- [PROTEGIDO] = pagina existe mas requer senha/login
```

Ao concluir a montagem do mapa:
- atualizar `_estado.md` com "OBJETIVO 4 COMPLETO"
- painel: preencher `quadro/funil.json`, `escada.json`, `prints.json`, `produtos.json`, `diagnostico.json` (e `pontas.json`
  se achou pontas) seguindo `references/quadro-infinito.md`, e rodar `scripts/quadro/montar-quadro.js` (Passo 5)

### Etapa 4: Swipefile Automatico

Para cada pagina do funil que foi acessada:
```
Salvar em swipefile/:
- copies-vendas.md: headlines, hooks, CTAs
- estruturas-oferta.md: precos, bonus, garantias
- criativos.md: formatos de anuncio encontrados
```

---

## SISTEMA DE FALLBACK

### Buscar concorrente/marca (7 tentativas antes de desistir):
```
1. WebSearch pelo nome da marca
2. WebSearch pelo nome do expert/dono
3. WebSearch pelo dominio
4. WebSearch pelo @ do Instagram
5. WebSearch pelo nome do produto principal
6. WebSearch pelo CNPJ (se WHOIS revelou)
7. WebSearch pelo email do registrante
→ SO marca "dados insuficientes" se TODOS falharem
```

### Buscar paginas do funil (8 tentativas):
```
1. Google Dorking (20+ variacoes)
2. robots.txt / sitemap.xml (6 variacoes de URL)
3. Analise de HTML (links internos)
4. Engenharia reversa de URLs por plataforma
5. Subdominios
6. ViewDnsInfo reverse IP
7. BuiltWith por dominio (so as tecnologias; sem numero de pixel/GTM)
8. Archive.org (paginas antigas que revelam estrutura)
→ SO marca "funil parcial" se TODOS falharem
```

### Buscar evidencia de escala (7 tentativas):
```
1. WebSearch por ads ativos
2. WebFetch + analise de pixels
3. Reclame Aqui (paradoxo do volume)
4. Google Trends volume
5. Marketplaces (ranking/temperatura)
6. Archive.org (frequencia de snapshots)
7. WHOIS (multiplos dominios = operacao grande)
→ SO marca "escala nao confirmada" se TODOS falharem
```

### Fallback de ferramentas especificas:

**ViewDnsInfo bloqueado:**
```
1. WebFetch viewdns.info → 2. WebSearch "viewdns [dominio]"
→ 3. WebSearch "[dominio] hosted sites"
→ 4. WebSearch "dnsdumpster [dominio]"
→ 5. WebSearch "securitytrails [dominio]"
→ 6. WebSearch "[dominio] related domains"
→ 7. Registrar "rede nao mapeavel" + compensar com Google Dorking (sem busca por pixel/GTM)
```

**SimilarWeb (NUNCA WebFetch direto):**
```
1. WebSearch "[dominio] traffic"
2. WebSearch "[dominio] similarweb"
3. WebSearch "[dominio] monthly visitors"
4. WebSearch "[dominio] alexa rank"
5. Estimar por sinais indiretos
```

**Instagram bloqueado:**
```
1. WebSearch "[usuario] instagram bio"
2. WebSearch "[usuario] instagram link"
3. WebSearch "[marca] linktr.ee" OR "linkin.bio"
4. Se encontrar link da bio → WebFetch nele
```

**Meta Ad Library (inacessivel):**
```
COMPENSAR COM:
1. Google Dork: intext:"This site is not a part of the Facebook" intext:[keyword]
2. WebFetch pagina → detectar Meta Pixel no HTML
3. WebSearch "[marca] facebook ad"
4. WebSearch "[marca] foreplay" ou "[marca] adspy"
LIMITACAO HONESTA: nao ve criativos reais, mas confirma que ANUNCIA e encontra landing pages.
```

---

## GERENCIAMENTO DE ESTADO

### Formato do _estado.md (APPEND-ONLY):
```
[YYYY-MM-DD HH:MM] EVENTO - Detalhes
```
Exemplos:
```
[2026-02-19 14:30] INICIO - Objetivo 1 - Setup completo
[2026-02-19 14:35] LOTE 1 DISPARADO - 5 subagentes
[2026-02-19 14:45] LOTE 1 COMPLETO - 32 concorrentes encontrados
[2026-02-19 14:46] LOTE 1 FALHA PARCIAL - subagente 4 sem output - RE-TENTANDO
[2026-02-19 14:50] RETENTATIVA LOTE 1/S4 COMPLETA - 8 concorrentes adicionais
```

### Prompt de Retomada
Se contexto encher ou sessao interromper, gerar `_prompt-retomada.md`:
```
Voce e o skill /funnel-hacking em modo de RETOMADA.

1. Leia o arquivo [path]/_estado.md para saber onde parou
2. Leia os arquivos ja criados em [path]/ para recuperar contexto
3. O objetivo ativo e: [OBJETIVO X]
4. A ultima etapa completa foi: [ETAPA Y]
5. O proximo passo e: [PASSO Z]
6. Nicho: [nicho]
7. Keywords: [keywords]
8. Concorrentes ja encontrados: [N] (ver _concorrentes.md)

Continue de onde parou. Nao refaca trabalho ja completo.
Consultar skill /funnel-hacking para instrucoes completas.
```

### Continuidade entre Objetivos
- Objetivo 1 gera `_concorrentes.md` → Objetivo 3 le como input
- Objetivo 2 gera `_ofertas.md` → pode cruzar com Objetivo 3
- Skill detecta automaticamente: "Ja existe output de objetivo anterior? Usar como base."

---

## FORMATO DE OUTPUT POR OBJETIVO

### Objetivo 1 — `objetivo-1-concorrentes/relatorio-final.md`:
```
# Relatorio de Concorrentes — [NICHO]
Data: [data]

## Resumo
- Total encontrados: X
- Diretos: Y | Indiretos: Z
- Anunciantes ativos confirmados: W (P%)

## Top 10 (candidatos para Objetivo 3)
| # | Nome | URL | Tipo | Score Ads | Status |

## Lista Completa — Diretos
| Nome | URL | Onde encontrou | Score Ads | Status |

## Lista Completa — Indiretos
| Nome | URL | Categoria | Onde encontrou |

## Metodologia
Fontes utilizadas: Google, Dorking, Marketplaces, YouTube, Reclame Aqui, Forums
Queries executadas: [N]
Fallbacks ativados: [N]
```

### Objetivo 2 — `objetivo-2-ofertas/relatorio-final.md`:
```
# Ofertas Escaladas — [NICHO]

## Top Ofertas (score 5+)
| # | Oferta | Score | Metodos que confirmaram | URL |

## Ofertas Validadas (score 3-4)
| # | Oferta | Score | URL |

## Estrutura das Top Ofertas
[Para cada top oferta: headline, mecanismo, preco, bonus, garantia, CTA]

## Padroes Identificados
- Headlines: [padrao]
- Precos: [faixa]
- Garantias: [padrao]
- Mecanismos: [tipos]
```

### Objetivo 3 — `objetivo-3-escalados/relatorio-final.md`:
```
# Concorrentes Escalados — [NICHO]

## Ranking de Escala
| # | Nome | Score Total | Ads | Trafego | Presenca |

## Comparativo dos Top [N]
| Aspecto | Concorrente 1 | Concorrente 2 | ... |

## Oportunidades
[Gaps e oportunidades identificadas]

## Dossies Individuais
[Link para cada dossie em dossies/]
```

### Objetivo 4 — `objetivo-4-funis/funil-[nome].md`:
```
# Funil Completo: [CONCORRENTE]

## Mapa do Fluxo
[Diagrama do fluxo completo]

## Paginas Descobertas
| URL | Tipo | Status | Headline | Preco |

## Stack Tecnologico
## Nível de Confiança por Página
```

---

## CHECKLIST DE VERIFICACAO POS-EXECUCAO

Antes de marcar qualquer objetivo como completo:

**Todos os objetivos que pesquisaram um caso (2, 3, 4, 5, 7):**
- [ ] Regra de prints: toda pagina descoberta tem os DOIS prints, pagina inteira, em `[nome-do-alvo]/screenshots/` (`NN-<slug>-desktop.png` e `NN-<slug>-celular.png`)? As que falharam estao marcadas com o motivo?
- [ ] A sua peca da ficha `quadro/*.json` foi preenchida (guia `references/quadro-infinito.md`) e o montador terminou com `✅ Quadro montado`?

**Objetivo 1:**
- [ ] 20+ concorrentes na lista final?
- [ ] Mix de diretos E indiretos?
- [ ] 70%+ com status de anunciante confirmado?
- [ ] Deduplicacao aplicada?
- [ ] Afiliados filtrados?

**Objetivo 2:**
- [ ] Cada oferta tem score de validacao (minimo 3 testes)?
- [ ] Estrutura extraida para ofertas com score 3+?
- [ ] Padroes identificados entre top ofertas?

**Objetivo 3:**
- [ ] Ranking gerado com score numerico?
- [ ] Dossie completo para top 5-10?
- [ ] Cada dossie tem: rede de dominios, trafego, stack, paginas, social, criativos?
- [ ] Comparativo gerado?

**Objetivo 4:**
- [ ] Minimo 20 queries de Google Dorking executadas?
- [ ] robots.txt e sitemap tentados?
- [ ] Cada pagina classificada por tipo?
- [ ] Cada pagina ATIVA tem print de computador E de celular, pagina inteira (`screenshot-page.js --ambos`)?
- [ ] Mapa do fluxo montado?
- [ ] Marcacao [CONFIRMADO] vs [INFERIDO] aplicada?

**Objetivo 6:**
- [ ] Minimo 5 subagentes pesquisaram em paralelo?
- [ ] Validacao de links executada?
- [ ] Cascata de download tentada (curl → Playwright → manual)?
- [ ] Arquivo verificado (tipo, paginas, tamanho)?
- [ ] Relatorio final gerado?

**Objetivo 7:**
- [ ] Reconhecimento executado (WebFetch na URL de entrada)?
- [ ] Tipo de funil classificado?
- [ ] Playwright crawler executado?
- [ ] TODAS as paginas com print de computador E de celular, pagina inteira, em `[nome-do-alvo]/screenshots/`?
- [ ] Dados extraidos por pagina (JSON)?
- [ ] Mapa visual em Mermaid gerado?
- [ ] Swipefile atualizado com copies/CTAs?
- [ ] Painel: `quadro/prints.json` (e as etapas em `quadro/funil.json`) preenchidos e `scripts/quadro/montar-quadro.js` rodado sem ❌?

---

---

## OBJETIVO 5: CAPTURAR VSL DO CONCORRENTE (Download de Video Bloqueado)

**Input:** URL da pagina com a VSL (ou URL m3u8 direta)
**Output:** Arquivo MP4 salvo em `./vsls-capturados/`
**Players suportados:** Vturb, ConvertAI, Bunny.net, Wistia, Vimeo, HLS/M3U8 customizado

### Como funciona tecnicamente

Cada player usa uma arquitetura diferente para servir o video:

**ConverteAI / Vturb (formato antigo — div id="vid_XXX"):**
- HTML contem: `<div id="vid_XXX">` + script `scripts.converteai.net/{org_id}/players/{player_id}/player.js`
- A URL do m3u8 NAO esta no HTML — esta dentro do player.js
- Metodo: curl na pagina → grep `scripts.converteai.net` → extrai `org_id` + `player_id` → fetch do `player.js` → extrai `video_id` → constroi CDN: `https://cdn.converteai.net/{org_id}/{video_id}/main.m3u8`
- NUNCA buscar `<link rel="preload">` no HTML — nao existe no Vturb atual

**Vturb (novo web component `<vturb-smartplayer>`):**
- Tag: `<vturb-smartplayer id="vid-HASH">`
- Formato mais novo, requer execucao de JavaScript para resolver URL
- yt-dlp pode nao detectar; usar DevTools (Network → filtrar m3u8) para capturar URL

**Vturb com A/B test ativo (formato moderno, fim 2025+):**
- Tag: `<vturb-smartplayer id="ab-HASH">` (note o prefixo `ab-` em vez de `vid-`)
- O m3u8 que aparece no HTML estatico e um player de FALLBACK — geralmente entrega um video curto (upsell/teaser de 3-6 min) em vez da VSL principal
- O player real e injetado via JS lazy do LiteSpeed/cache, que carrega um dispatcher em `scripts.converteai.net/{org_id}/ab-test/{hash}/player.js`
- O dispatcher contem multiplas variantes A/B; cada variante tem proprio player.js + video_id + m3u8
- Detectar via: (1) grep prefixo `ab-` na tag vturb-smartplayer, (2) buscar URL `/ab-test/` no JS lazy, (3) baixar dispatcher e enumerar variantes, (4) baixar player.js de cada variante para extrair m3u8 real
- NUNCA confiar no primeiro m3u8 do HTML quando o player tem prefixo `ab-` — esse e fallback, quase nunca a variante em producao

**Voomly:**
- HTML contem: `data-id="Ox-KjxbfB8M..."` (embedId — formato longo, nao e UUID padrao)
- API publica nao documentada: `GET https://api.voomly.com/embed-videos/{embedId}` (sem auth)
- Retorna JSON com: `video.url` (m3u8 maxima qualidade) + `video.qualityOptions[].hlsUrl` (qualidades especificas)
- CDN: `media.voomly.com/{org_id}/{video_id}/v2/hls/file{quality}.m3u8`
- Qualidades: file240p, file360p, file540p, file720p, file1080p
- NUNCA usar `/api/videos/{embedId}` — esse endpoint exige GUID real, retorna 400

**Regra universal — qualquer player HLS customizado:**
Todo player HLS PRECISA que o browser saiba a URL do m3u8 (para preload dos segmentos). Essa URL SEMPRE esta acessivel em algum lugar — no JS do player, em uma API REST chamada pelo player, ou via DevTools. Nao existe player HLS que esconda completamente a URL sem DRM.

Metodo universal de engenharia reversa:
1. Identificar qual JS e o player (grep scripts externos no HTML)
2. Fetch no JS do player → buscar: `org_id`, `video_id`, `hlsUrl`, `m3u8`, `cdn.`
3. Testar endpoints REST: `/embed-videos/{id}`, `/videos/{id}/embed`, `/v/{embedId}`
4. Se bloqueado: reconstruir URL a partir de templates literais `${org_id}/${video_id}` no JS
5. Confirmar com `curl -I` (HTTP 200) → ffmpeg download

### Metodo 0: Deteccao de A/B test do Vturb (executar SEMPRE antes dos outros)

OBRIGATORIO antes de qualquer download quando o player na pagina e Vturb/ConvertAI.

```bash
# Salvar HTML pra analise
curl -s "URL_DA_PAGINA" -o /tmp/pagina.html

# Sinal 1: prefixo 'ab-' no ID do player Vturb
HASH_AB=$(grep -oE 'vturb-smartplayer[^>]*id="ab-[a-f0-9]+"' /tmp/pagina.html | grep -oE 'ab-[a-f0-9]+' | sed 's/ab-//')

# Sinal 2: URL do JS lazy do LiteSpeed (comum em WordPress + Elementor + Vturb)
LAZY_JS=$(grep -oE 'https://[^"]+/litespeed/js/[a-f0-9]+\.js\?ver=[^"]*' /tmp/pagina.html | head -1)
[ -n "$LAZY_JS" ] && curl -s "$LAZY_JS" -o /tmp/lazy.js

# Buscar URL do dispatcher A/B
DISPATCHER_URL=$(grep -oE 'scripts\.converteai\.net/[a-f0-9-]+/ab-test/[a-f0-9]+/player\.js' /tmp/lazy.js 2>/dev/null | head -1)

if [ -n "$DISPATCHER_URL" ]; then
    echo "A/B TEST DETECTADO: $DISPATCHER_URL"
    curl -s "https://${DISPATCHER_URL}" -o /tmp/abtest.js

    # Enumerar variantes
    grep -oE 'players/[a-f0-9]{24}' /tmp/abtest.js | sort -u | while read VARIANTE; do
        VAR_ID=$(echo "$VARIANTE" | grep -oE '[a-f0-9]{24}')
        ORG_ID=$(echo "$DISPATCHER_URL" | grep -oE '[a-f0-9-]{36}')
        VAR_PLAYER_URL="https://scripts.converteai.net/${ORG_ID}/players/${VAR_ID}/v4/player.js"
        curl -s "$VAR_PLAYER_URL" -o "/tmp/var-${VAR_ID}.js"
        VAR_M3U8=$(grep -oE 'cdn\.converteai\.net/[^"]+main\.m3u8' "/tmp/var-${VAR_ID}.js" | head -1)
        VAR_DURACAO=$(grep -oE 'finish:[0-9]+' "/tmp/var-${VAR_ID}.js" | head -1)
        echo "Variante ${VAR_ID}: m3u8=${VAR_M3U8} duracao=${VAR_DURACAO}"
    done
fi
```

OBSERVACAO: nem todo VSL tem A/B test. Se o `$HASH_AB` e `$DISPATCHER_URL` ficarem vazios,
o m3u8 do HTML e o unico e quase certo correto. Prosseguir ao Metodo 1.
Se houver A/B test, escolher a variante de maior duracao (geralmente a VSL principal).

### Metodo 1: Script automatico (mais rapido)

```bash
# Uso basico — tenta automaticamente
./scripts/download-vsl.sh https://concorrente.com.br/vsl

# Com nome customizado
./scripts/download-vsl.sh https://concorrente.com.br/vsl nome-do-arquivo

# Se ja tiver a URL m3u8 (capturada manualmente)
./scripts/download-vsl.sh "https://cdn.vturb.com.br/.../index.m3u8" vsl-concorrente
```

O script tenta 5 metodos em cascata, parando ao primeiro que funcionar:
1. `yt-dlp` automatico (detecta player Vturb, Bunny, Wistia, Vimeo, HLS)
2. `yt-dlp` com User-Agent de browser real (bypass de deteccao de bot)
3. `yt-dlp` com cookies do Chrome (para conteudo autenticado/paywall)
4. `ffmpeg` direta em URL m3u8 (para URLs m3u8 capturadas manualmente)
5. Instrucoes detalhadas para extracao manual via DevTools

### Metodo 2: Via agente (quando script nao resolve)

Se o script falhar nos 4 primeiros metodos, o agente executa via Bash:

```bash
# Extrair URL do stream sem baixar (util para diagnostico)
yt-dlp -g "URL_DA_PAGINA"

# Download direto com yt-dlp e ffmpeg em conjunto
yt-dlp --downloader ffmpeg -f "bestvideo+bestaudio" "URL_DA_PAGINA" -o "vsl.mp4"

# ffmpeg com URL m3u8 capturada manualmente
ffmpeg -protocol_whitelist file,http,https,tcp,tls,crypto \
       -i "URL_M3U8" -c copy output.mp4
```

### Metodo 3: Captura manual via DevTools (fallback humano)

Quando todos os metodos automaticos falham (ex: player com DRM pesado):

1. Abrir Chrome com DevTools (F12) → aba **Network**
2. Filtrar por `m3u8`
3. Abrir a pagina e dar PLAY no video
4. Copiar a URL da requisicao m3u8 que aparecer
5. Passar essa URL para o script: `./scripts/download-vsl.sh "URL_M3U8" nome`

**Extensoes de browser que capturam automaticamente:**
- Chrome: [HLS Downloader](https://chromewebstore.google.com/detail/hls-downloader/hkbifmjmkohpemgdkknlbgmnpocooogp)
- Firefox: [Live Stream Downloader](https://addons.mozilla.org/en-US/firefox/addon/live-stream-downloader/)
- Chrome: [Stream Recorder](https://www.hlsloader.com/)

### Validacao pos-download (executar SEMPRE)

Apos o download, validar a duracao do video baixado antes de declarar terminado:

```bash
DURACAO=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$ARQUIVO_BAIXADO")
echo "Duracao: ${DURACAO}s"
```

Classificacao de risco:

| Duracao | Risco | Acao |
|---------|-------|------|
| < 180s (3 min) | 🔴 Alto risco de fake/teaser/upsell | Voltar ao Metodo 0 e investigar A/B test. Examinar players secundarios (YouTube embedded, iframes). So entregar apos esgotar busca. Se realmente nao houver alternativa, registrar a duracao suspeita no nome e avisar o usuario. |
| 180-600s (3-10 min) | 🟡 Risco medio | Transcrever (secao "TRANSCRICAO DE VIDEO E AUDIO") e ler as primeiras 20 linhas. Sinais de upsell: "novos alunos que estao entrando hoje", "antes que essa pagina expire", "adicionar ao seu pedido", "12 vezes de R$". Se confirmar upsell, buscar VSL principal em outra URL. |
| > 600s (10 min) | 🟢 Risco baixo | Entregar. Duracao consistente com VSL de captura padrao BR. |

CRITICAL: duracao curta NAO PROVA fake — existe VSL real curto (impulso baixo ticket, mini-VSL de webinar). Apenas eleva suspeita. A confirmacao de fake exige: (a) achar dispatcher A/B com variantes mais longas, OU (b) achar player secundario maior no HTML, OU (c) confirmar com usuario que aquela duracao faz sentido para o nicho/oferta.

### Dependencias necessarias

```bash
# Instalar (macOS)
brew install yt-dlp ffmpeg

# Verificar versoes
yt-dlp --version   # deve ser 2025.x ou mais recente
ffmpeg -version
```

### Limitacoes conhecidas

| Cenario | Status |
|---------|--------|
| Vturb sem protecao extra | Funciona (Metodo 1 ou 2) |
| ConvertAI padrao | Funciona (Metodo 1 ou 2) |
| Bunny.net CDN | Funciona (Metodo 1) |
| Wistia, Vimeo | Funciona (Metodo 1) |
| YouTube | Funciona (Metodo 1) |
| **Voomly** | **Funciona — API publica `/embed-videos/{embedId}` retorna m3u8** |
| **Vturb com A/B test (id="ab-*")** | **Funciona apos Metodo 0 (deteccao de dispatcher A/B) — pular Metodo 0 entrega fallback fake** |
| Vturb com token de acesso | Funciona (Metodo 3 — cookies) |
| Conteudo com DRM (Widevine) | Nao automatizavel — requer captura de tela |

### Integracao com Objetivo 4

Durante o mapeamento de funil (OBJ 4), ao encontrar pagina com VSL:
1. Registrar URL da pagina no mapa do funil
2. Executar OBJ 5 automaticamente para capturar a VSL
3. Salvar em `vsls-capturados/vsl-[concorrente]-[tipo].mp4`
4. Transcrever a VSL seguindo "TRANSCRICAO DE VIDEO E AUDIO" (logo abaixo): `vsl-[concorrente]-[tipo].txt` ao lado do video
5. Incluir no swipefile: duracao estimada, tipo de hook, angulo principal
6. Painel: preencher `quadro/vsls.json` (arquivo, transcricao, etapa da VSL) seguindo `references/quadro-infinito.md` e rodar `scripts/quadro/montar-quadro.js` (Passo 5)

---

## TRANSCRICAO DE VIDEO E AUDIO (ordem de prioridade)

Vale para toda transcricao da skill: VSLs (`vsls-capturados/`), criativos em video (`criativos-anuncios/`), aulas,
webinars e qualquer audio do caso. Saida: um `.txt` com o MESMO nome do video, na mesma pasta
(`criativo-01.mp4` → `criativo-01.txt`). O quadro acha esse arquivo sozinho.

Siga os 3 niveis NESTA ordem. So desca para o nivel seguinte quando o atual nao existir no computador ou falhar
(chave sem credito, erro de autenticacao, ferramenta quebrada). Registre no `_estado.md` qual nivel e qual modelo
transcreveram cada arquivo. Chave de API: so confira se ELA EXISTE; nunca mostre, imprima ou grave o valor.

Idioma: `pt` por padrao. Video em outra lingua: use o codigo dela (`es`, `en`...) ou deixe detectar sozinho.

### Nivel 1: chave de API do usuario (transcricao online)

Primeiro a OpenAI; depois qualquer outra chave de transcricao que o usuario tenha.
```bash
# Mac / Linux: diz QUAIS chaves existem, sem mostrar nenhum valor
for chave in OPENAI_API_KEY GROQ_API_KEY DEEPGRAM_API_KEY ASSEMBLYAI_API_KEY ELEVENLABS_API_KEY; do
  [ -n "$(printenv "$chave")" ] && echo "tem: $chave"
done
```
```powershell
# Windows (PowerShell)
"OPENAI_API_KEY","GROQ_API_KEY","DEEPGRAM_API_KEY","ASSEMBLYAI_API_KEY","ELEVENLABS_API_KEY" |
  ForEach-Object { if ([Environment]::GetEnvironmentVariable($_)) { "tem: $_" } }
```
Se o usuario guarda chaves num cofre de segredos ou num `.env` que ele indicou, procure la tambem (sem mostrar o valor).

1. Tirar o audio do video (a API aceita ate 25 MB por arquivo; mono 16 kHz a 48 kbps da cerca de 21 MB por hora):
   ```bash
   ffmpeg -y -i "VIDEO.mp4" -vn -ac 1 -ar 16000 -b:a 48k "VIDEO.audio.mp3"
   ```
   Passou de 25 MB (video de mais de 1 hora): corte em partes de 20 minutos, transcreva uma por uma e junte os textos na ordem:
   ```bash
   ffmpeg -y -i "VIDEO.audio.mp3" -f segment -segment_time 1200 -c copy "VIDEO.parte-%02d.mp3"
   ```
2. OpenAI (`gpt-transcribe` e o modelo recomendado na documentacao oficial; `whisper-1`, `gpt-4o-transcribe` e
   `gpt-4o-mini-transcribe` desligam em 26/02/2027). A resposta vem em JSON; o texto fica no campo `text`:
   ```bash
   curl -sS https://api.openai.com/v1/audio/transcriptions \
     -H "Authorization: Bearer $OPENAI_API_KEY" \
     -F file=@"VIDEO.audio.mp3" -F model=gpt-transcribe -F "languages[]=pt" > "VIDEO.resposta.json"
   node -e "const r=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')); if(!r.text) { console.error(JSON.stringify(r.error||r)); process.exit(1) } require('fs').writeFileSync(process.argv[2], r.text+'\n')" "VIDEO.resposta.json" "VIDEO.txt"
   ```
   No Windows (PowerShell) troque `curl` por `curl.exe`, `$OPENAI_API_KEY` por `$env:OPENAI_API_KEY` e `\` por `` ` ``.
   Se a API recusar o modelo, confira o nome atual em https://developers.openai.com/api/docs/guides/speech-to-text.
3. Outra chave (Groq, Deepgram, AssemblyAI, ElevenLabs): use a transcricao do proprio servico, conforme a documentacao
   oficial dele, com o mesmo audio e o mesmo `.txt` de saida.
4. Apague `VIDEO.audio.mp3`, as partes e `VIDEO.resposta.json` depois de gravar o `.txt`.

### Nivel 2: ferramenta de transcricao que o usuario ja tem instalada

Sem chave (ou chave falhando), procure o que ja esta no computador antes de instalar qualquer coisa:
```bash
# Mac / Linux
for f in whisper whisper-cli whisper-cpp mlx_whisper whisperx insanely-fast-whisper; do command -v "$f" >/dev/null && echo "tem: $f"; done
python3 -c "import faster_whisper" 2>/dev/null && echo "tem: faster-whisper"
ls ~/.cache/whisper ~/.cache/huggingface/hub 2>/dev/null | grep -i whisper   # modelos ja baixados
```
```powershell
# Windows (PowerShell)
"whisper","whisper-cli","whisperx" | ForEach-Object { if (Get-Command $_ -ErrorAction SilentlyContinue) { "tem: $_" } }
python -c "import faster_whisper" 2>$null; if ($?) { "tem: faster-whisper" }
```
Use a ferramenta encontrada com um modelo que ela JA tem baixado, gravando o `.txt` com o nome do video. Exemplos:
`whisper "VIDEO.mp4" --language pt --output_format txt --output_dir "PASTA-DO-VIDEO" --model MODELO` (o `.txt` sai com o
nome do video) e `mlx_whisper "VIDEO.mp4" --language pt --output-format txt --output-dir "PASTA-DO-VIDEO"`.
Se a ferramenta so tiver modelo para baixar, a escolha do modelo segue a regra do nivel 3 (o mais leve primeiro).

### Nivel 3: baixar um modelo de transcricao para o computador (so quando os niveis 1 e 2 nao existirem)

Instala o faster-whisper (roda no processador, em Mac, Windows e Linux) numa pasta so dele, com o Python 3.12, sem
mexer no Python do sistema. Use o `uv`: ele baixa o Python 3.12 sozinho. (Com `python -m venv` direto, um Python novo
demais, como o 3.15, falha ao instalar: uma peca do faster-whisper ainda nao tem versao pronta para ele.)
```bash
# Mac / Linux (uma vez)
command -v uv >/dev/null || curl -LsSf https://astral.sh/uv/install.sh | sh   # depois abra um terminal novo se "uv" nao for achado
uv venv --python 3.12 ~/.funnel-hacking-transcricao
uv pip install --python ~/.funnel-hacking-transcricao faster-whisper
# transcrever: primeiro com o modelo MAIS LEVE (tiny, cerca de 75 MB)
~/.funnel-hacking-transcricao/bin/python [base-da-skill]/scripts/transcrever-local.py "VIDEO.mp4" tiny pt
```
```powershell
# Windows (uma vez)
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) { powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex" }
uv venv --python 3.12 "$env:USERPROFILE\.funnel-hacking-transcricao"
uv pip install --python "$env:USERPROFILE\.funnel-hacking-transcricao" faster-whisper
& "$env:USERPROFILE\.funnel-hacking-transcricao\Scripts\python" "[base-da-skill]\scripts\transcrever-local.py" "VIDEO.mp4" tiny pt
```
O script le o audio pelo `ffmpeg` (o mesmo das VSLs) e grava `VIDEO.txt` ao lado do video. Depois CONFIRA se a transcricao ficou boa. Ela ficou RUIM se qualquer um
destes aparecer:
- palavras sem sentido ou trocadas com frequencia (mais de 1 a cada 20 palavras num trecho de amostra);
- a mesma frase repetida varias vezes seguidas, ou texto inventado onde ha so musica ou silencio;
- preco, nome do produto, do expert ou da marca diferente do que aparece na pagina ou nos prints do caso;
- texto curto demais para a duracao (menos de cerca de 80 palavras por minuto de fala).
Ficou ruim: rode de novo com `large-v3` no lugar de `tiny` (baixa cerca de 3 GB na primeira vez e demora mais;
avise o usuario). Ficou boa: siga com o `tiny`. Nao use modelos intermediarios entre os dois.

---

## OBJETIVO 6: BUSCAR E BAIXAR MATERIAL DIGITAL

**Input:** Titulo/descricao do material + tipo (PDF, video, imagem, etc.) + autor (se conhecido)
**Output:** Arquivo salvo em `./ativos-capturados/`

### Etapa 1: Pesquisa Multi-Tier (5 subagentes paralelos)

**Subagente 1 — Busca Direta:**
```
TAREFA: Pesquisar o material "[TITULO]" por [AUTOR] via busca direta.

EXECUTAR:
1. WebSearch: "[titulo]" filetype:pdf
2. WebSearch: "[titulo]" download PDF free
3. WebSearch: "[titulo] [autor]" PDF
4. WebSearch: "[titulo]" PDF download 2025 2026
5. WebSearch: "[titulo]" ebook free

Para CADA resultado: extrair URL, nome do site, tipo de acesso (direto/conta/pago).
Escrever IMEDIATAMENTE em: objetivo-6-ativos/busca-direta.md
Formato: | Fonte | URL | Tipo de Acesso | Tamanho (se visivel) |
```

**Subagente 2 — Bibliotecas Digitais:**
```
TAREFA: Pesquisar "[TITULO]" em bibliotecas digitais.

EXECUTAR:
1. WebSearch: "[titulo]" site:z-library.sk
2. WebSearch: "[titulo]" site:zlib.pub
3. WebSearch: "[titulo]" site:archive.org
4. WebSearch: "[titulo]" site:openlibrary.org
5. WebSearch: "[titulo]" site:vdoc.pub
6. WebSearch: "[titulo]" site:scribd.com
7. WebSearch: "[titulo]" site:pdfdrive.com

Para CADA resultado: extrair URL, plataforma, formato, tamanho.
Escrever em: objetivo-6-ativos/bibliotecas-digitais.md
```

**Subagente 3 — Plataformas de Compartilhamento:**
```
TAREFA: Pesquisar "[TITULO]" em plataformas de compartilhamento de documentos.

EXECUTAR:
1. WebSearch: "[titulo]" site:pdfcoffee.com
2. WebSearch: "[titulo]" site:kupdf.net
3. WebSearch: "[titulo]" site:slideshare.net
4. WebSearch: "[titulo]" site:academia.edu
5. WebSearch: "[titulo]" site:issuu.com
6. WebSearch: "[titulo]" site:calameo.com

Escrever em: objetivo-6-ativos/plataformas-compartilhamento.md
```

**Subagente 4 — Comunidades e Links Diretos:**
```
TAREFA: Pesquisar "[TITULO]" em comunidades, forums e links diretos.

EXECUTAR:
1. WebSearch: "[titulo]" download reddit
2. WebSearch: "[titulo]" PDF telegram
3. WebSearch: "[titulo]" free download
4. WebSearch: "[titulo]" drive.google.com
5. WebSearch: "[titulo]" dropbox.com
6. WebSearch: "[titulo]" mega.nz
7. WebSearch: "[titulo]" mediafire.com

Escrever em: objetivo-6-ativos/comunidades-links.md
```

**Subagente 5 — Pensamento Lateral:**
```
TAREFA: Pesquisar "[TITULO]" com abordagens criativas e nao-obvias.

EXECUTAR:
1. WebSearch: "[titulo]" [variacoes do nome — com/sem subtitulo, abreviado]
2. WebSearch: "[autor]" books PDF download
3. WebSearch: "[titulo em outro idioma]"
4. WebSearch: "[titulo]" github OR gitlab
5. WebSearch: "[titulo]" course download
6. WebSearch: "[titulo]" swipe file
7. Se material de marketing: WebSearch no iMWarriorTools, wislibrary, giolib

Escrever em: objetivo-6-ativos/pensamento-lateral.md
```

**Pos-lote:** Agente principal verifica se os 5 arquivos existem e tem conteudo. Re-dispara qualquer subagente que falhou.

### Etapa 2: Validacao de Links

Para cada URL encontrada, subagente de validacao:
```
TAREFA: Validar links encontrados para "[TITULO]".
URLs: [LISTA]

Para CADA URL:
1. WebFetch na pagina
2. Verificar se contem:
   - Botao de download visivel
   - Captcha (hCaptcha, reCAPTCHA, cloudflare challenge)
   - Exigencia de login/conta
   - Paywall
3. Classificar:
   - DOWNLOAD_DIRETO: URL serve arquivo sem obstaculos
   - REQUER_CONTA: precisa criar conta (gratuita)
   - REQUER_CAPTCHA: precisa resolver captcha
   - REQUER_TRIAL: precisa de trial (Scribd 30 dias, etc.)
   - PAGO: exige pagamento
4. Se DOWNLOAD_DIRETO: extrair URL real do arquivo (href do botao, action do form)

Escrever em: objetivo-6-ativos/validacao-links.md
Formato: | URL | Status | URL Real (se encontrada) | Notas |
```

### Etapa 3: Download (cascata de metodos)

Agente principal executa em ordem de prioridade:

```
1. DOWNLOAD_DIRETO:
   curl -L -o "[destino]" -H "User-Agent: Mozilla/5.0..." "[URL]"
   Verificar: file "[destino]" → deve ser PDF/tipo esperado, nao HTML

2. Se curl baixou HTML (captcha/redirect):
   → Playwright headless:
   node scripts/screenshot-page.js --url="[URL]" --download --output="[destino]"

3. Se REQUER_CONTA (Scribd, Z-Library, etc.):
   → Entregar link ao usuario com instrucoes de como criar conta e baixar

4. Se REQUER_CAPTCHA:
   → Playwright com interacao (scripts/funnel-crawler.js)
   → Se captcha complexo: entregar link ao usuario

5. Se TODOS falharem:
   → Entregar lista ranqueada de links com instrucoes para o usuario abrir no browser
```

### Etapa 4: Verificacao

Apos download:
```bash
# Verificar tipo de arquivo
file "[arquivo]"

# Se PDF: contar paginas
python3 -c "
import subprocess
result = subprocess.run(['mdls', '-name', 'kMDItemNumberOfPages', '[arquivo]'], capture_output=True, text=True)
print(result.stdout)
"
# Alternativa: pdfinfo (se disponivel) ou exiftool

# Se video: verificar duracao
ffprobe -v quiet -show_entries format=duration -of csv=p=0 "[arquivo]"

# Verificar tamanho
ls -lh "[arquivo]"
```

### Etapa 5: Compilacao

Gerar `objetivo-6-ativos/relatorio.md`:
```
# Busca: [TITULO]
Data: [data]

## Resultado
- Status: BAIXADO / NAO ENCONTRADO / LINKS ENTREGUES
- Arquivo: [path]
- Tamanho: [tamanho]
- Paginas/Duracao: [info]
- Fonte: [site onde baixou]

## Todas as Fontes Encontradas
| # | Fonte | URL | Status | Notas |

## Fontes Alternativas (caso precise re-baixar)
[Links que funcionam mas nao foram usados]
```

### Checklist OBJ 6:
- [ ] Minimo 5 subagentes pesquisaram em paralelo?
- [ ] Validacao de links executada?
- [ ] Cascata de download tentada (curl → Playwright → manual)?
- [ ] Arquivo verificado (tipo, paginas, tamanho)?
- [ ] Relatorio final gerado?

---

## OBJETIVO 7: INFILTRAR FUNIL COMPLETO (Browser Automation)

**Input:** URL de entrada do funil do concorrente
**Output:**
- Prints de CADA pagina, computador E celular, pagina inteira, em `[pasta-do-funnel-hacking]/[nome-do-alvo]/screenshots/`
  (`NN-<slug>-desktop.png` e `NN-<slug>-celular.png`)
- Dados extraidos de cada etapa em JSON
- Mapa visual do fluxo em Mermaid
- Swipefile com copies, CTAs, estruturas

**Dependencias:** Node.js + Playwright (na pasta da skill, `npm install` e `npx playwright install chromium` na primeira execucao)

Todo caminho `funil-infiltrado/` abaixo fica dentro de `[pasta-do-funnel-hacking]/[nome-do-alvo]/`.

**Regra de prints: toda pagina descoberta e fotografada em computador E celular, pagina inteira.** Vale aqui do mesmo
jeito: siga a regra completa (nomes dos arquivos, tamanhos de tela, avisos `PARCIAL` e navegador ausente) descrita em
"OBJETIVO 4 → Etapa 2: Fetch e Classificacao".

### Etapa 1: Reconhecimento (sem browser)

```
1. WebFetch na URL de entrada
2. Identificar tipo de pagina (LP, formulario, VSL, quiz, etc.)
3. Extrair todos os links internos e formularios do HTML
4. Classificar tipo de funil provavel:
   - CAPTURA → VENDAS (LP com form simples → PV → CK)
   - SESSAO ESTRATEGICA (LP → formulario de qualificacao → calendario)
   - WEBINAR (LP → registro → pagina de webinar → oferta)
   - QUIZ (quiz → resultado → oferta personalizada)
   - DESAFIO (LP → registro → sequencia de aulas)
5. Registrar em: funil-infiltrado/reconhecimento.md
```

### Etapa 2: Navegacao Automatizada via Playwright

Executar script `scripts/funnel-crawler.js`:

```bash
node [base-da-skill]/scripts/funnel-crawler.js --url="URL_DE_ENTRADA" --output="[pasta-do-funnel-hacking]/[nome-do-alvo]/funil-infiltrado" --prints="[pasta-do-funnel-hacking]/[nome-do-alvo]/screenshots" --max-pages=10 --fill-forms
```
(Uma linha so: funciona igual no terminal do Mac e no PowerShell do Windows.)

O script faz:
1. Abre browser Chromium headless
2. Navega para URL de entrada
3. Tira os DOIS prints da pagina inteira (regra de prints): `NN-<slug>-desktop.png` (computador, 1440x900) e
   `NN-<slug>-celular.png` (reabre a MESMA URL num celular 390x844, com os mesmos cookies — nunca reenvia formulario;
   se a pagina so existe depois de enviar formulario, o print do celular e tirado so pela URL e o JSON registra isso
   em `screenshots_observacao`)
4. Detecta formularios na pagina:
   - Extrai campos (name, type, placeholder, label associado)
   - Preenche com dados ficticios padrao:
     - Nome: "Pesquisa Mercado"
     - Email: "pesquisa@example.com"
     - Telefone: "(11) 99999-9999"
     - Empresa: "Pesquisa de Mercado Ltda"
     - WhatsApp: "11999999999"
     - Campos select: seleciona primeira opcao nao-vazia
     - Campos radio/checkbox: seleciona primeiro
     - Campos textarea: "Pesquisa de mercado e benchmarking"
     - Outros: resposta generica baseada no label/placeholder
5. Submete o formulario
6. Aguarda redirect/nova pagina (max 10s)
7. Os dois prints da nova pagina (computador + celular)
8. Extrai dados da pagina: headline, sub-headline, CTAs, precos
9. Repete para cada pagina subsequente:
   - Se formulario → preenche e submete
   - Se pagina de agendamento (Calendly, TidyCal, etc.) → screenshot SEM agendar
   - Se pagina de video/VSL → screenshot + captura URL do video
   - Se pagina de vendas → screenshot + extrai oferta completa
   - Se checkout → screenshot (NAO comprar, PARAR aqui)
   - Se pagina de membros/login → screenshot (PARAR aqui)
10. Para quando: checkout, login, loop detectado (URL repetida), ou max-pages atingido

**Dados salvos por pagina** (em `funil-infiltrado/dados/pagina-N.json`):
```json
{
  "step": 1,
  "url": "https://...",
  "type": "LP|FORM|CALENDAR|VSL|PV|CK|TY",
  "screenshot": "../screenshots/01-pagina-de-captura-desktop.png",
  "screenshots": {
    "desktop": "../screenshots/01-pagina-de-captura-desktop.png",
    "celular": "../screenshots/01-pagina-de-captura-celular.png"
  },
  "screenshots_status": { "desktop": "completo", "celular": "completo" },
  "headline": "...",
  "subheadline": "...",
  "ctas": ["Texto do botao 1", "Texto do botao 2"],
  "form_fields": [
    {"name": "email", "type": "email", "label": "Seu melhor email", "required": true}
  ],
  "price": null,
  "timer": false,
  "testimonials": 0,
  "links_found": ["url1", "url2"]
}
```

### Etapa 3: Screenshots Avulsos

Para paginas que o crawler nao conseguiu acessar (ou citadas no funil e nao visitadas), mesma regra de prints:
```bash
node [base-da-skill]/scripts/screenshot-page.js --url="URL" --ambos --output="[pasta-do-funnel-hacking]/[nome-do-alvo]/screenshots/NN-[slug]"
```

### Etapa 4: Montagem do Mapa Visual

Agente principal le os JSONs e gera `funil-infiltrado/mapa-visual.md`:

```markdown
# Mapa do Funil: [CONCORRENTE]
Data: [data]

## Diagrama de Fluxo

```mermaid
graph TD
    P1["1. LP: Headline da LP"]
    P2["2. Formulario: 5 campos"]
    P3["3. Calendario: Agendar sessao"]
    P4["4. TY: Confirmacao"]

    P1 -->|"Preenche form"| P2
    P2 -->|"Submete"| P3
    P3 -->|"Screenshot"| P4

    style P1 fill:#4CAF50,color:#fff
    style P2 fill:#2196F3,color:#fff
    style P3 fill:#FF9800,color:#fff
    style P4 fill:#9C27B0,color:#fff
```

## Detalhes por Pagina

### Pagina 1: Landing Page
- **URL:** [url]
- **Screenshot:** [link para imagem]
- **Headline:** [headline]
- **CTA:** [texto do botao]

### Pagina 2: Formulario de Qualificacao
- **Campos:**
  - Nome (text, obrigatorio)
  - Email (email, obrigatorio)
  - Telefone (tel)
  - Faturamento mensal (select: opcoes)
  - Principal desafio (textarea)
- **CTA:** "Quero minha sessao gratuita"

[... continua para cada pagina]

## Resumo do Funil
- Tipo: SESSAO ESTRATEGICA
- Total de paginas: 4
- Campos de qualificacao: 5
- Tem VSL: Sim/Nao
- Tem timer/urgencia: Sim/Nao
- Stack detectado: [ClickFunnels, ActiveCampaign, Calendly]
```

### Integracao com Miro/Lucidchart/FigJam

O Mermaid gerado pode ser exportado para:
1. **VS Code** — renderiza nativamente com extensao Mermaid
2. **HTML standalone** — gerar com `<script src="mermaid.min.js">` para abrir no browser
3. **Miro** — copiar screenshots e montar board manualmente (instruir usuario)
4. **Lucidchart** — importar Mermaid via ferramenta online mermaid.live → exportar
5. **FigJam** — arrastar screenshots para board (instruir usuario)

Se o formulario recusar o e-mail ficticio, use `--email=` com um e-mail seu de teste (ou a variavel `FUNNEL_HACKING_EMAIL`); sem isso o crawler usa `pesquisa@example.com`.

### Checklist OBJ 7:
- [ ] Reconhecimento executado (WebFetch na URL de entrada)?
- [ ] Tipo de funil classificado?
- [ ] Playwright crawler executado?
- [ ] TODAS as paginas com print de computador E de celular, pagina inteira, em `[nome-do-alvo]/screenshots/`?
- [ ] Dados extraidos por pagina (JSON)?
- [ ] Mapa visual em Mermaid gerado?
- [ ] Swipefile atualizado com copies/CTAs?
- [ ] Painel: `quadro/prints.json` (e as etapas em `quadro/funil.json`) preenchidos e `scripts/quadro/montar-quadro.js` rodado sem ❌?

---

## PADRAO DE PROMESSA POR ETAPA (quadro visual do funil)

Em QUALQUER funil mapeado, de qualquer nicho, o painel visual deve deixar um humano ENTENDER NUM RELANCE a promessa de cada etapa. Vale para todo preenchimento do quadro (objetivos 4 e 7, subagentes inclusive).

**Regra:** toda etapa do funil (anuncio, quiz, VSL, checkout, aula, formulario, consultoria, grupo...) leva uma promessa de 3 linhas:
- `promete`: a coisa valiosa que o lead ouve ou ve ali (o que o anuncio promete da aula/quiz/VSL; o que o quiz promete para o lead continuar; o que a VSL promete para continuar assistindo; a promessa do produto vendido; o que se promete para ir a aula; e assim em cada etapa).
- `emTroca`: o que a etapa pede para avancar (clique, respostas, dados, minutos de video, dinheiro).
- `entrega`: o que realmente vem na etapa seguinte.
Extras: `fraseLiteral` + `fonte` (frase exata copiada, nunca parafraseada) e `quebra` (SO quando algo esta TECNICAMENTE quebrado: checkout morto ou "Produto indisponivel", pagina fora do ar ou desatualizada, video removido, link que cai em erro). Marcar `[INFERIDO]` o que nao foi visto.

**FICHA "HACKEANDO O PRODUTO" (obrigatória):** para CADA produto descoberto — do caso e dos concorrentes desse concorrente — responder a ficha de `references/ficha-hackeando-o-produto.md` (20 perguntas, cada resposta com fonte; sem material = "não encontrado"; sem perguntas que comparam com "o seu"). Ela aparece na gaveta lateral do quadro ao clicar no produto.

**NUNCA sugerir copiar, modelar ou testar** em painel, quadro, anotacao ou relatorio de caso (nada de "copie", "o que modelar", "modelavel", "teste isso", "faca igual"). Motivo: a Funnel Hacking entrega o ACESSO ao material para o USUARIO fazer o benchmarking; quem decide e o usuario. Marcas e notas so apontam o fato, com numero e fonte.

**NAO anotar "promessa quebrada"** (anuncio que promete X e a etapa seguinte entrega Y). Motivo: a Funnel Hacking existe para o usuario ACESSAR TUDO e fazer benchmarking, nao para analisar copy. A skill registra o que existe (paginas, ofertas, precos, criativos, VSLs, caminho, o que esta no ar) e o que esta tecnicamente quebrado; julgamento de copy fica de fora.

**Como entregar:** preencher a ficha do caso em `[pasta-do-funnel-hacking]/[nome-do-alvo]/quadro/*.json` (promessas em `funil.json` → `etapas[].promessa`; fichas de produto em `produtos.json`) seguindo `references/quadro-infinito.md` e rodar `node [base-da-skill]/scripts/quadro/montar-quadro.js --caso [pasta-do-caso]`. O conferidor recusa: "promessa quebrada" e numero de pixel/GTM em QUALQUER campo, chave de produto fora das 20, e as palavras de comando (copie, modele, teste, use, ponha, faca, imite) SO nas notas de `anotacoes.json`. Nos outros campos essas palavras NAO sao conferidas pelo programa: a regra "nunca sugerir copiar, modelar ou testar" fica por conta da IA. Caso de referencia: `assets/quadro-infinito/exemplo/funnel-hacking/clinica-sorriso-exemplo/`. Nao editar o motor por caso; melhoria no motor vale uma vez para todos.

---

## RECURSOS INCLUIDOS

- `references/quadro-infinito.md` — Guia da ficha do painel (quadro infinito): cada campo das 11 pecas com exemplo, regras de caminho e de conteudo, comandos, checklist e mensagens do conferidor
- `references/ficha-hackeando-o-produto.md` — As 20 perguntas da ficha "Hackeando o produto"
- `scripts/quadro/montar-quadro.js` — Confere a ficha, mede midias, gera miniaturas e grava `QUADRO-INFINITO-[ALVO].html` + `CASOS-HACKEADOS.html`
- `scripts/quadro/conferir-ficha.js` — So confere a ficha (nao grava nada)
- `scripts/quadro/casos-sem-quadro.js` — Varredura do inicio da skill: casos para montar e casos para preencher
- `assets/quadro-infinito/` — Motor aprovado do painel, fontes, icones e o caso de exemplo ficticio

- `references/metodologia-completa.md` — Documento-mestre com toda a teoria, conceitos e tecnicas detalhadas (metodo Rafa Marks, 3 tipos de hacking, 16 tecnicas avancadas, ferramentas pagas, termos estrategicos)
- `references/fallbacks-e-falhas.md` — Auditoria completa de 31 pontos de falha com solucoes preventivas
- `scripts/google-dork-funnel.sh` — Script bash que gera TODAS as queries de Google Dorking para um dominio dado
- `scripts/download-vsl.sh` — Script bash para captura de VSL bloqueadas (Vturb, ConvertAI, HLS/M3U8) — 5 metodos em cascata com ffmpeg e yt-dlp
- `scripts/funnel-crawler.js` — Script Playwright para navegacao automatizada de funis: preenche formularios, tira os dois prints (computador + celular, pagina inteira) de cada pagina, extrai dados de cada pagina, gera mapa Mermaid
- `scripts/screenshot-page.js` — Script Playwright de prints: `--ambos` tira computador + celular, pagina inteira, de qualquer URL (regra de prints)
