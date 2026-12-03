// Testes de ler-ficha.js: le os JSONs da ficha de um caso e normaliza caminhos.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { lerFicha, PECAS } = require('../../scripts/quadro/ler-ficha.js');

const CASO_MINIMO = path.join(__dirname, 'fixtures', 'caso-minimo');

const pastasTemporarias = [];

function criarPastaTemporaria() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'ficha-teste-'));
  pastasTemporarias.push(pasta);
  return pasta;
}

test.afterEach(() => {
  while (pastasTemporarias.length) {
    fs.rmSync(pastasTemporarias.pop(), { recursive: true, force: true });
  }
});

function criarCasoTemporario(arquivosDaFicha) {
  const pasta = criarPastaTemporaria();
  fs.mkdirSync(path.join(pasta, 'quadro'));
  for (const [nome, conteudo] of Object.entries(arquivosDaFicha)) {
    fs.writeFileSync(path.join(pasta, 'quadro', nome), conteudo);
  }
  return pasta;
}

test('PECAS lista as onze pecas da ficha na ordem combinada', () => {
  assert.deepStrictEqual(PECAS, [
    'caso', 'funil', 'escada', 'anuncios', 'vsls', 'prints',
    'produtos', 'diagnostico', 'concorrentes', 'pontas', 'anotacoes',
  ]);
});

test('le o caso minimo: peca existente vem preenchida e peca ausente vem vazia', () => {
  const { ficha, problemas } = lerFicha(CASO_MINIMO);
  assert.strictEqual(ficha.caso.identidade.pessoa, 'Caso Mínimo');
  assert.deepStrictEqual(ficha.funil, {});
  assert.deepStrictEqual(problemas, []);
  for (const peca of PECAS) assert.ok(peca in ficha, `faltou a peca ${peca}`);
});

test('JSON quebrado gera um problema com o nome da peca e a linha', () => {
  const pasta = criarCasoTemporario({ 'funil.json': '{oops' });
  const { ficha, problemas } = lerFicha(pasta);
  assert.strictEqual(problemas.length, 1);
  assert.match(problemas[0], /^funil\.json não é um JSON válido \(linha \d+\): .+/);
  assert.deepStrictEqual(ficha.funil, {});
});

test('a linha informada no erro acompanha o ponto onde o JSON quebra', () => {
  const pasta = criarCasoTemporario({ 'escada.json': '{\n  "a": 1,\n  "b": oops\n}' });
  const { problemas } = lerFicha(pasta);
  assert.strictEqual(problemas.length, 1);
  assert.match(problemas[0], /\(linha 3\)/);
});

test('caminho com barra invertida do Windows vira barra normal', () => {
  const conteudo = JSON.stringify({
    criativos: [{ arquivo: 'criativos-anuncios\\video-1.mp4', imagem: 'objetivo-4-funis\\screenshots\\a.png' }],
  });
  const pasta = criarCasoTemporario({ 'anuncios.json': conteudo });
  const { ficha, problemas } = lerFicha(pasta);
  assert.deepStrictEqual(problemas, []);
  assert.strictEqual(ficha.anuncios.criativos[0].arquivo, 'criativos-anuncios/video-1.mp4');
  assert.strictEqual(ficha.anuncios.criativos[0].imagem, 'objetivo-4-funis/screenshots/a.png');
});

test('textos comuns com barra invertida ou sem extensao de midia nao sao mexidos', () => {
  const conteudo = JSON.stringify({
    gancho: 'Use A\\B como exemplo',
    pasta: 'criativos-anuncios\\sem-extensao',
    link: 'https://example.com/pagina',
    nota: 'arquivo.png sem barra',
  });
  const pasta = criarCasoTemporario({ 'caso.json': conteudo });
  const { ficha } = lerFicha(pasta);
  assert.strictEqual(ficha.caso.gancho, 'Use A\\B como exemplo');
  assert.strictEqual(ficha.caso.pasta, 'criativos-anuncios\\sem-extensao');
  assert.strictEqual(ficha.caso.link, 'https://example.com/pagina');
  assert.strictEqual(ficha.caso.nota, 'arquivo.png sem barra');
});

test('pasta do caso sem a subpasta quadro devolve tudo vazio, sem estourar', () => {
  const pasta = criarPastaTemporaria();
  const { ficha, problemas } = lerFicha(pasta);
  assert.deepStrictEqual(problemas, []);
  for (const peca of PECAS) assert.deepStrictEqual(ficha[peca], {});
});

test('JSON valido que nao e um objeto (nulo, lista, numero, texto) vira problema e a peca fica vazia', () => {
  const pasta = criarCasoTemporario({
    'funil.json': 'null',
    'escada.json': '[1, 2]',
    'vsls.json': '42',
    'prints.json': '"texto"',
  });
  const { ficha, problemas } = lerFicha(pasta);
  for (const peca of ['funil', 'escada', 'vsls', 'prints']) {
    assert.deepStrictEqual(ficha[peca], {}, `${peca} deveria ficar vazia`);
    assert.ok(problemas.includes(`${peca}.json precisa ser um objeto { ... }`), `faltou problema de ${peca}`);
  }
  assert.strictEqual(problemas.length, 4);
});

test('barras invertidas duplicadas (escape duplo) viram uma unica barra normal', () => {
  const conteudo = JSON.stringify({ arquivo: 'criativos-anuncios\\\\video-1.mp4' });
  assert.ok(conteudo.includes('\\\\\\\\'), 'o JSON de teste deveria ter barras duplas escapadas');
  const pasta = criarCasoTemporario({ 'anuncios.json': conteudo });
  const { ficha } = lerFicha(pasta);
  assert.strictEqual(ficha.anuncios.arquivo, 'criativos-anuncios/video-1.mp4');
});

test('arquivo de ficha com BOM no comeco e lido normalmente', () => {
  const pasta = criarCasoTemporario({ 'caso.json': '\uFEFF{"titulo":"ok"}' });
  const { ficha, problemas } = lerFicha(pasta);
  assert.deepStrictEqual(problemas, []);
  assert.strictEqual(ficha.caso.titulo, 'ok');
});

test('texto parecido com "line 9" dentro do JSON nao engana a linha do erro', () => {
  const pasta = criarCasoTemporario({ 'caso.json': '{\n  "nota": "veja line 9 e position 500",\n  "b": oops\n}' });
  const { problemas } = lerFicha(pasta);
  assert.strictEqual(problemas.length, 1);
  assert.match(problemas[0], /\(linha 3\)/);
});

test('peca que existe mas nao pode ser lida (pasta no lugar do arquivo) vira problema', () => {
  const pasta = criarCasoTemporario({});
  fs.mkdirSync(path.join(pasta, 'quadro', 'caso.json'));
  const { ficha, problemas } = lerFicha(pasta);
  assert.deepStrictEqual(ficha.caso, {});
  assert.strictEqual(problemas.length, 1);
  assert.match(problemas[0], /^caso\.json não pôde ser lido: .+/);
});
