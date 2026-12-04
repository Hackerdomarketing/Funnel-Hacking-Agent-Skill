# Regras das marcas no painel (círculos, setas, sublinhados e anotações)

## REGRA-MÃE
Marca só existe para UMA de duas coisas. Toda anotação declara qual é (`papel`). Qualquer outro uso é proibido
(decorar, dar "vida", repetir o título, enfeitar bloco vazio). 🔒 = o programa confere (`scripts/quadro/conferir-ficha.js`);
quebrou, o painel não monta.

**1. DETALHE** (`papel: 'detalhe'`) — um fato dos dados que o aluno não veria sozinho, que dá para CONFERIR:
- 🔒 tem `prova`: `'numero'` (o texto traz o número), `'contradicao'` (o anúncio diz X e a etapa faz Y) ou `'divisao'`
  (uma divisão escondida, ex.: 53% / 47%). Com prova `'numero'`, o texto TEM que ter o número.
- 🔒 tem `fonte` (de onde saiu: medido em X amostras, visto em tal página, frase do caso).
- 🔒 não repete palavra do título do bloco (o título já disse; a marca tem que acrescentar).

**2. CONCLUSÃO FINAL** (`papel: 'conclusao'`) — o "porquê" que explica a operação do concorrente:
- 🔒 UMA por painel inteiro.
- 🔒 apoiada em pelo menos 2 detalhes (`apoios: ['id-do-detalhe', 'id-do-detalhe']`). Sem detalhe por trás, é opinião.
- 🔒 tem `fonte`; sobre concorrente, só se afirma o que foi medido ou dito por ele (risco legal).
- fica no fim do fluxo de leitura, apontando para a direita (o ponto onde o dinheiro é feito).

**Nenhuma marca sugere copiar, modelar ou testar** — 🔒 (a Funnel Hacking é para ACESSAR TUDO e fazer benchmarking;
quem decide é o usuário). A nota só aponta o fato, com número e fonte. O conferidor recusa
o campo `copiar` e textos com "copie, modele, teste, use, ponha, faça".
**Não repita o que o bloco já mostra** (quadro, número do cabeçalho): o motor avisa quando a nota só repete um quadro do bloco.
**Lugar fixo:** a nota fica à DIREITA do item; se não couber, o motor procura o lugar livre mais perto e liga com seta.

**Limite do conferidor:** o programa confere número com fonte e não repetir o título; "contradição" e "divisão"
dependem de quem escreve — não marque número irrelevante só para passar.

---

# Regras dos círculos vermelhos no painel

O círculo vermelho é a marca mais forte do painel. Ele diz ao aluno: **"de tudo o que está nesta tela, OLHE ISTO"**.
Se aparecer demais, ou no lugar errado, deixa de dizer qualquer coisa — vira enfeite. Por isso ele tem regras fixas.
As regras marcadas com 🔒 são conferidas por programa: se uma for quebrada, o painel não monta (exceto o tamanho,
conferido na hora de desenhar: o círculo grande demais não é desenhado e o erro aparece no console do navegador).

## Para que serve
Marcar **o achado número 1 de um bloco**: o fato que muda o jeito de o aluno entender aquele funil.
Exemplos que valem um círculo:
- onde o dinheiro de verdade é feito ("Cota de consórcio": o ingresso só paga o tráfego);
- um mecanismo escondido que o lead não vê (o sorteio invisível que divide 53% / 47%);
- o número que explica a operação inteira (o preço do topo, a taxa que decide o funil).

## Quando USAR (todas precisam ser verdade)
1. 🔒 **Um por bloco.** No máximo 1 círculo em cada bloco do painel (Funil completo, Escada de valor, Portas...).
   Se dois pontos parecem igualmente importantes, nenhum dos dois é o achado nº 1 — escolha um; o outro fica sem marca (a nota com seta basta).
2. 🔒 **Nunca sozinho.** Todo círculo tem uma nota no mesmo bloco dizendo POR QUE aquilo importa
   (a nota aponta para o mesmo item, ou uma seta liga a nota ao item).
3. 🔒 **O fato está nos dados.** A nota do círculo tem "fonte" (frase do caso, medido em X amostras, visto em tal página).
   Achado deduzido, sem fonte, não ganha círculo.
4. **No menor pedaço que carrega o fato.** Circule o NOME, o NÚMERO ou o cartão pequeno — não o bloco inteiro.
   Se o achado é o preço, circule o preço; se é a oferta, circule o nome da oferta.

## Quando NÃO usar
| Não circule | Por quê | Use em vez disso |
|---|---|---|
| 🔒 Algo grande (mais de 460 px de largura ou 300 px de altura no quadro; o círculo não é desenhado) | Círculo gigante vira moldura, não aponta nada | Seta apontando o nome, ou sublinhado |
| Selos que já são vermelhos ("Quebra", "Checkout quebrado") | Vermelho em volta de vermelho: um apaga o outro | Nada — o selo já chama atenção |
| Coisa que se repete (o preço em todos os cartões, todos os anúncios) | Se marca um, parece que só aquele importa | Nota única falando do padrão |
| Título de bloco ou de funil | O título já é o que tem de maior na tela | Nada |
| Foto, vídeo, miniatura | O círculo some em cima da imagem e esconde o conteúdo | Seta até a miniatura |
| Menu, barra do topo, mapa, botões | Não é dado do caso | Nada |
| Algo que já tem outra marca (X, sublinhado) | Duas marcas no mesmo item = ruído | Uma marca só |
| Achado que o próprio texto já diz em letras grandes | Repete o óbvio | Nada |

## A escada das marcas (da mais forte para a mais leve)
1. **Círculo vermelho** — o achado nº 1 do bloco (1 por bloco).
2. **Sublinhado** — a palavra ou o número-chave dentro de um nome.
3. **Só a nota** — comentário que não precisa de destaque no item.

🔒 Não existe elipse: o único contorno permitido é o círculo vermelho liso. Marca `tipo: 'elipse'` é recusada.

## Como fica
- Traço **liso**, vermelho, grosso, sem tremor; **não fecha** (passa por fora do começo). Nada torto.
- Folga em volta do item: o círculo não pode cortar letras do item nem encostar nos vizinhos.
- Some junto com o conteúdo quando o zoom afasta.
