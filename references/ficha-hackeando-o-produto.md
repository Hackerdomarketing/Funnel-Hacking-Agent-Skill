# Ficha "Hackeando o produto" (uma por PRODUTO descoberto)

Pedido do dono do projeto (2026-12-02): para CADA produto que se descobrir que existe — do caso principal e dos concorrentes
desse concorrente — a skill responde esta ficha. Ela aparece na gaveta lateral do quadro quando a pessoa clica no produto.

Regras:
- Só o que está no material salvo (páginas, VSLs, anúncios, checkouts, prints). Cada resposta leva a FONTE.
  Sem material → `null` ("não encontrado"). Nada inventado.
- NÃO há perguntas que comparam com "o seu" produto (removidas a pedido do dono do projeto).
- NÃO sugerir o que copiar (regra geral da skill).
- Bônus: uma entrada por bônus encontrado (não um número fixo de campos).
- Prints que mostram o mecanismo: guardar o caminho do arquivo em `comoDemonstraMetodo`.

## Perguntas (chave → pergunta)
| Chave | Pergunta |
|---|---|
| concorrente | Nome do concorrente |
| instagram | Link do Instagram |
| produto | Nome do produto |
| paginaDeVendas | Link da página de vendas |
| promessa | Promessa do produto |
| problema | Problema que o produto foca em resolver |
| comoResolve | Qual a forma como ele diz conseguir solucionar o problema? (algumas linhas) |
| comoDemonstraMetodo | Como ele demonstra o método/mecanismo principal? Tem imagem, forma visual? (texto + prints) |
| formatoDeEntrega | Formato de entrega (comunidade, curso, planilha…) |
| quantosBonus | Quantos bônus ele tem? |
| bonus | Para cada bônus: nome, o que ele é, o que faz, formato, preço |
| outrosMateriais | Outros materiais (suporte individual, lives…) |
| pontosFortes | Pontos fortes do produto (opinião baseada no material) |
| pontosFracos | Pontos fracos do produto (opinião baseada no material) |
| maiorVantagem | Maior vantagem de comprar e fazer o método que ele convenceu a fazer |
| anunciosPrometem | Nos anúncios, o que ele promete que a pessoa vai ver/conhecer/aprender/assistir (Biblioteca de Anúncios: nome do especialista, do produto ou @) |
| preco | Preço do produto |
| garantia | Garantia |
| provas | Tem provas/depoimentos? Quantos? Em vídeo, texto ou imagem? |
| estrategiaDeVendas | Funil perpétuo, webinar, webinar automático, VSL, página em texto aberta, lançamento ou outro |

## Formato salvo (o painel lê este formato)
Arquivo `<alvo>/quadro/produtos.json` (ficha do quadro infinito, ver `references/quadro-infinito.md`):
`{ "lista": [ { "produto": "...", "etapas": ["ID", ...], "respostas": { "chave": { "valor": ..., "fonte": "..." }, ... } } ] }`
— `etapas` = IDs das etapas de `quadro/funil.json` ligadas ao produto (o painel mostra a ficha ao clicar nelas e no degrau).
O conferidor (`scripts/quadro/conferir-ficha.js`) recusa qualquer chave fora das 20 acima.
