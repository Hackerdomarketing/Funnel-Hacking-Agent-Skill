// Confere o guia da IA (references/quadro-infinito.md) e os ganchos do SKILL.md.
// O guia tem de explicar TODA chave usada na ficha de exemplo: uma IA sem contexto so tem o guia para preencher.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..', '..');
const GUIA = path.join(RAIZ, 'references', 'quadro-infinito.md');
const SKILL = path.join(RAIZ, 'SKILL.md');
const README = path.join(RAIZ, 'README.md');
const PASTA_DA_FICHA = path.join(RAIZ, 'assets', 'quadro-infinito', 'exemplo', 'funnel-hacking', 'clinica-sorriso-exemplo', 'quadro');
const PECAS = ['caso', 'funil', 'escada', 'anuncios', 'vsls', 'prints', 'produtos', 'diagnostico', 'concorrentes', 'pontas', 'anotacoes'];

// Campos cujas chaves sao DADOS do caso (ids de etapa, letras de faixa, numeros de porta, caminhos, chaves de grupo),
// nao nomes de campo: as chaves de dentro deles nao precisam aparecer no guia.
const MAPAS_COM_CHAVES_LIVRES = new Set(['faixas', 'etapaDaPorta', 'quebrasTecnicas', 'videoDaEtapa', 'marcaDaVsl', 'duplicadas', 'porGrupo']);

function chavesUsadas(valor, saida = new Set()) {
  if (Array.isArray(valor)) valor.forEach((v) => chavesUsadas(v, saida));
  else if (valor && typeof valor === 'object') {
    for (const [chave, interno] of Object.entries(valor)) {
      saida.add(chave);
      if (MAPAS_COM_CHAVES_LIVRES.has(chave)) {
        // as chaves de dentro sao livres, mas o que vem dentro de cada uma ainda e campo (ex.: faixas.A.titulo)
        Object.values(interno || {}).forEach((v) => chavesUsadas(v, saida));
      } else chavesUsadas(interno, saida);
    }
  }
  return saida;
}

const ler = (arquivo) => fs.readFileSync(arquivo, 'utf8');
// Nome pessoal do autor: so aparece no credito do metodo ("Rafa Marks"); solto, e proibido nos arquivos publicos.
// A expressao e montada em pedacos para este arquivo nao conter o nome solto.
const NOME_PESSOAL_DO_AUTOR = new RegExp('\\b' + 'Ra' + 'fa' + '\\b(?! Marks\\b)');

test('o guia existe', () => {
  assert.ok(fs.existsSync(GUIA), 'falta references/quadro-infinito.md');
});

test('o guia cita (entre crases) cada peça e cada chave usada na ficha de exemplo', () => {
  const guia = ler(GUIA);
  const faltando = [];
  for (const peca of PECAS) {
    if (!guia.includes(`${peca}.json`)) faltando.push(`${peca}.json`);
    const json = JSON.parse(ler(path.join(PASTA_DA_FICHA, `${peca}.json`)));
    for (const chave of chavesUsadas(json)) {
      if (!guia.includes('`' + chave + '`')) faltando.push(`${peca}.json → ${chave}`);
    }
  }
  assert.deepStrictEqual(faltando, [], `o guia não explica: ${faltando.join(', ')}`);
});

test('o guia traz os comandos, a regra de abrir dentro da pasta e as regras de conteúdo', () => {
  const guia = ler(GUIA);
  for (const trecho of [
    'node [base-da-skill]/scripts/quadro/montar-quadro.js --caso',
    'node [base-da-skill]/scripts/quadro/conferir-ficha.js --caso',
    'node [base-da-skill]/scripts/quadro/casos-sem-quadro.js --montar',
    'node [base-da-skill]/scripts/quadro/pasta-do-funnel-hacking.js',
    '[pasta-do-funnel-hacking]',
    'Nunca salve pesquisa na pasta onde o Claude Code foi aberto',
    '--raiz <pasta>',
    'só nas notas de `anotacoes.json`',
    'mesmo dentro de nome entre aspas',
    '`setas-lista`',
    'abrir sempre de dentro da pasta do caso',
    'promessa quebrada',
    'GTM',
    'pixel',
    'elipse',
    'trocasDeNome',
    'QUADRO-INFINITO-',
    'CASOS-HACKEADOS.html',
  ]) assert.ok(guia.includes(trecho), `o guia não fala de: ${trecho}`);
});

test('SKILL.md manda preencher a ficha e rodar o montador (e não o painel antigo)', () => {
  const skill = ler(SKILL);
  for (const trecho of ['montar-quadro.js', 'casos-sem-quadro.js', 'references/quadro-infinito.md', 'NUNCA sugerir copiar', '16a', 'FICHA "HACKEANDO O PRODUTO"', 'promessa quebrada']) {
    assert.ok(skill.includes(trecho), `SKILL.md não contém: ${trecho}`);
  }
  for (const antigo of ['sync-master-panel', 'dados-do-funil.js', 'QUADRO-FUNIL-', 'painel-funnel-hacking.html', 'casos-registry.js']) {
    assert.ok(!skill.includes(antigo), `SKILL.md ainda manda usar o painel antigo: ${antigo}`);
  }
});

test('SKILL.md e references proíbem o número do pixel da Meta e do GTM', () => {
  const skill = ler(SKILL);
  assert.match(skill, /16a\. \*\*PROIBIDO pegar o NUMERO do pixel da Meta e do GTM\*\*/);
  assert.ok(!/extrair TODOS pixel IDs|"\[pixel ID\]" builtwith|BuiltWith pixel network/.test(skill), 'SKILL.md ainda manda pegar pixel ID');
  const metodologia = ler(path.join(RAIZ, 'references', 'metodologia-completa.md'));
  assert.ok(!metodologia.includes('O SEGREDO DO PIXEL ID'), 'metodologia-completa.md ainda ensina busca por pixel ID');
  const fallbacks = ler(path.join(RAIZ, 'references', 'fallbacks-e-falhas.md'));
  assert.ok(!fallbacks.includes('Verificar se dominios diferentes usam mesmo pixel'), 'fallbacks-e-falhas.md ainda manda comparar pixel');
  assert.ok(fs.existsSync(path.join(RAIZ, 'references', 'ficha-hackeando-o-produto.md')), 'falta references/ficha-hackeando-o-produto.md');
});

test('README apresenta o quadro e não manda rodar o painel antigo', () => {
  const readme = ler(README);
  assert.ok(readme.includes('montar-quadro.js'), 'README não fala do montador');
  assert.ok(!readme.includes('sync-master-panel'), 'README ainda manda rodar sync-master-panel.js');
});

test('arquivos publicos sem o nome pessoal do autor e sem "para modelar"', () => {
  for (const arquivo of ['SKILL.md', 'README.md', 'references/quadro-infinito.md', 'references/ficha-hackeando-o-produto.md', 'references/metodologia-completa.md']) {
    const texto = ler(path.join(RAIZ, arquivo));
    assert.ok(!NOME_PESSOAL_DO_AUTOR.test(texto), `${arquivo} ainda cita o nome pessoal do autor`);
    assert.ok(!/ofertas escaladas para modelar/.test(texto), `${arquivo} ainda diz "para modelar"`);
  }
  assert.ok(ler(SKILL).includes('ofertas escaladas para benchmarking (acessar o material)'));
  assert.ok(!/\(\d+ linhas/.test(ler(README)), 'README ainda conta linhas');
});

// Achados da IA zerada (rodada 3): o guia tem de responder sozinho o que ela precisou adivinhar.
test('guia responde as duvidas da IA zerada sem depender de outros arquivos', () => {
  const guia = ler(GUIA);
  for (const trecho of [
    'citação em texto livre',                         // A: fonte nao e caminho
    'NÃO crie `concorrentes.json`',                   // B
    'nenhum funil ganha o selo "Mais escalado"',      // C
    '`"inferido"`', '`"quebrado"`', '`"parado"`',     // D: status exatos
    'Order bump',                                     // D
    'Ligação sem `rotulo` é normal',                  // D
    '| `"7"` | Infiltração com prints (`prints`) |',  // E
    '| `"caso"` | Mais escalados (`escalados`) e Pontas do caso (`pontas`) |',
    'todos** os rótulos abaixo são opcionais',         // E
    'Opcional, texto livre',                          // E: chips
    '`{ "valor": null, "fonte": "não encontrado" }`', // F
    'Exatamente UMA `conclusao`',                     // G
    '`"vsls-1"`',                                     // G
  ]) assert.ok(guia.includes(trecho), `o guia não traz: ${trecho}`);
  const { CHAVES_DA_FICHA_DO_PRODUTO } = require('../../scripts/quadro/conferir-ficha.js');
  for (const chave of CHAVES_DA_FICHA_DO_PRODUTO) assert.ok(guia.includes('| `' + chave + '` |'), `tabela da ficha sem ${chave}`);
});

// O repositorio e publico: nada do que vai com a skill cita o autor pelo nome pessoal.
test('arvore entregue (SKILL.md, README.md, references/, scripts/, assets/quadro-infinito/) sem o nome pessoal do autor', () => {
  const andar = (relativo) => {
    const cheio = path.join(RAIZ, relativo);
    if (fs.statSync(cheio).isFile()) return [relativo];
    return fs.readdirSync(cheio).filter((n) => n !== 'node_modules').flatMap((n) => andar(`${relativo}/${n}`));
  };
  const comNome = ['SKILL.md', 'README.md', 'references', 'scripts', 'assets/quadro-infinito'].flatMap(andar)
    .filter((f) => /\.(js|css|html|md|json|txt|sh|ps1)$/i.test(f))
    .filter((f) => NOME_PESSOAL_DO_AUTOR.test(ler(path.join(RAIZ, f))));
  assert.deepStrictEqual(comNome, []);
});

test('guia responde as duvidas da segunda IA zerada', () => {
  const guia = ler(GUIA);
  for (const trecho of [
    'contagem não vista',                                     // 1
    '| `"inferido"` |', '`"quebrado"` + `promessa.quebra`',  // 2
    'Cada print vai em UM grupo só',                          // 3
    '**Marcas são OPCIONAIS**', 'podem estar em regiões diferentes', // 4
    'uma ficha por OFERTA que o lead pode comprar ou pegar',  // 5
    '| `{precoEntrada}` |', '| `{precoTopo}` |', '| `{portas}` |', '| `{anuncios}` |', '| `{ativos}` |',
    '| `{vsls}` |', '| `{prints}` |', '| `{quebras}` |', '| `{primeiraQuebra}` |', // 6
  ]) assert.ok(guia.includes(trecho), `o guia não traz: ${trecho}`);
});

// Todo rotulo que o motor le (rotuloDoCaso('grupo', 'chave'), ROTULOS.x e rotulos.menu do adaptador) esta explicado no guia,
// na secao de caso.json "rotulos", com grupo e chave entre crases na mesma linha.
test('guia explica todo rotulo que o motor le (rotuloDoCaso, ROTULOS.x, rotulos.menu)', () => {
  const motor = fs.readFileSync(path.join(RAIZ, 'assets', 'quadro-infinito', 'motor', 'quadro.js'), 'utf8');
  const adaptador = fs.readFileSync(path.join(RAIZ, 'assets', 'quadro-infinito', 'motor', 'adaptador.js'), 'utf8');
  const guia = fs.readFileSync(GUIA, 'utf8');
  const inicio = guia.indexOf('- `rotulos`');
  const fim = guia.indexOf('- Opcionais raros', inicio);
  assert.ok(inicio > 0 && fim > inicio, 'secao "rotulos" do guia nao encontrada');
  const linhas = guia.slice(inicio, fim).split('\n');
  const pares = [...motor.matchAll(/rotuloDoCaso\('(\w+)', '(\w+)'/g)].map((m) => [m[1], m[2]]);
  const soltos = [...new Set([...motor.matchAll(/ROTULOS\.(\w+)/g)].map((m) => m[1]))];
  if (/rotulos\)?\.menu\b/.test(adaptador)) soltos.push('menu');
  assert.ok(pares.length >= 10, `so achei ${pares.length} rotulos no motor`);
  for (const [grupo, chave] of pares) {
    assert.ok(linhas.some((l) => l.includes('`' + grupo + '`') && l.includes('`' + chave + '`')), `guia sem o rotulo ${grupo} → ${chave}`);
  }
  for (const chave of soltos) assert.ok(linhas.some((l) => l.includes('`' + chave + '`')), `guia sem o rotulo ${chave}`);
});
