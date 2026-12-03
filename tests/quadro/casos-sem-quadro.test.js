// Testa a varredura da abertura da skill: quais casos precisam de painel montado, preenchido ou ja estao em dia.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { casosSemQuadro } = require('../../scripts/quadro/casos-sem-quadro');
const { montarQuadro } = require('../../scripts/quadro/montar-quadro');

const SCRIPT = path.join(__dirname, '..', '..', 'scripts', 'quadro', 'casos-sem-quadro.js');
const FIXTURE = path.join(__dirname, 'fixtures', 'caso-minimo');
const limpar = [];
test.after(() => limpar.forEach((p) => fs.rmSync(p, { recursive: true, force: true })));

function criarRaiz() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'casos-sem-quadro-'));
  limpar.push(tmp);
  const raiz = path.join(tmp, 'projeto com espaço', 'funnel-hacking');
  fs.mkdirSync(raiz, { recursive: true });
  return { tmp, raiz, projeto: path.dirname(raiz) };
}
function escrever(raiz, relativo, conteudo = 'x', quando) {
  const alvo = path.join(raiz, ...relativo.split('/'));
  fs.mkdirSync(path.dirname(alvo), { recursive: true });
  fs.writeFileSync(alvo, conteudo);
  if (quando) fs.utimesSync(alvo, quando, quando);
  return alvo;
}
const ha = (segundos) => new Date(Date.now() - segundos * 1000);

// Raiz do brief: A (ficha, sem HTML), B (ficha + HTML mais novo), C (ficha mais nova que o HTML), D (so material),
// ponta citada pelo pontas.json de A, E (so _estado.md), pasta que nao e caso.
function raizDoBrief() {
  const { raiz, projeto } = criarRaiz();
  escrever(raiz, 'a/_estado.md');
  escrever(raiz, 'a/quadro/caso.json', '{}', ha(100));
  escrever(raiz, 'a/quadro/pontas.json', JSON.stringify({ lista: [{ nome: 'Ponta', pasta: '../ponta' }] }), ha(100));
  escrever(raiz, 'b/_estado.md');
  escrever(raiz, 'b/quadro/caso.json', '{}', ha(100));
  escrever(raiz, 'b/QUADRO-INFINITO-B.html', '<html></html>', ha(10));
  escrever(raiz, 'c/_estado.md');
  escrever(raiz, 'c/quadro/caso.json', '{}', ha(5));
  escrever(raiz, 'c/QUADRO-INFINITO-C.html', '<html></html>', ha(50));
  escrever(raiz, 'd/_estado.md');
  escrever(raiz, 'd/objetivo-4-funis/screenshots/p1.png');
  escrever(raiz, 'ponta/_estado.md');
  escrever(raiz, 'ponta/objetivo-4-funis/screenshots/p1.png');
  escrever(raiz, 'e/_estado.md');
  escrever(raiz, 'e/_prompt-retomada.md');
  escrever(raiz, 'scripts/x.js');
  escrever(raiz, 'pasta-solta/arquivo.txt');
  return { raiz, projeto };
}

test('classifica montar, preencher, ok, sem material; ponta e nao-caso nao aparecem', () => {
  const { raiz } = raizDoBrief();
  const r = casosSemQuadro(raiz);
  assert.deepStrictEqual(r.montar, ['a', 'c']);
  assert.deepStrictEqual(r.preencher, ['d']);
  assert.deepStrictEqual(r.ok, ['b']);
  assert.deepStrictEqual(r.semMaterial, ['e']);
  const todos = [...r.montar, ...r.preencher, ...r.ok, ...r.semMaterial];
  for (const escondido of ['ponta', 'scripts', 'pasta-solta']) assert.ok(!todos.includes(escondido), escondido);
});

test('quadro/ so com miniaturas (sem json) nao conta como ficha', () => {
  const { raiz } = criarRaiz();
  escrever(raiz, 'f/_estado.md');
  escrever(raiz, 'f/quadro/miniaturas/m.jpg');
  escrever(raiz, 'f/vsls-capturados/v.mp4');
  const r = casosSemQuadro(raiz);
  assert.deepStrictEqual(r.preencher, ['f']);
  assert.deepStrictEqual(r.montar, []);
});

test('caso so com quadro/ e sem _estado.md e montado; mtime igual conta como em dia', () => {
  const { raiz } = criarRaiz();
  const instante = ha(30);
  escrever(raiz, 'g/quadro/caso.json', '{}', instante);
  escrever(raiz, 'h/quadro/caso.json', '{}', instante);
  escrever(raiz, 'h/QUADRO-INFINITO-H.html', '<html></html>', instante);
  const r = casosSemQuadro(raiz);
  assert.deepStrictEqual(r.montar, ['g']);
  assert.deepStrictEqual(r.ok, ['h']);
});

test('pasta "Casos com Hacking Etico Feito": casos com caminho relativo com "/"', () => {
  const { raiz } = criarRaiz();
  escrever(raiz, 'Casos com Hacking Etico Feito/Fulano Silva/_estado.md');
  escrever(raiz, 'Casos com Hacking Etico Feito/Fulano Silva/quadro/caso.json', '{}');
  escrever(raiz, 'Casos com Hacking Etico Feito/Beltrano/_estado.md');
  escrever(raiz, 'Casos com Hacking Etico Feito/Beltrano/objetivo-1/dados.md');
  escrever(raiz, 'Casos com Hacking Etico Feito/Antigo Sem Estado/objetivo-1/dados.md');
  escrever(raiz, 'Casos com Hacking Etico Feito/Vazio/_estado.md');
  const r = casosSemQuadro(raiz);
  assert.deepStrictEqual(r.montar, ['Casos com Hacking Etico Feito/Fulano Silva']);
  // caso antigo, com material mas sem _estado.md, tambem vai para preencher; so _estado.md = sem material
  assert.deepStrictEqual(r.preencher, ['Casos com Hacking Etico Feito/Antigo Sem Estado', 'Casos com Hacking Etico Feito/Beltrano']);
  assert.deepStrictEqual(r.semMaterial, ['Casos com Hacking Etico Feito/Vazio']);
});

test('HTML de outro nome QUADRO-INFINITO-* serve; o json mais novo da ficha decide', () => {
  const { raiz } = criarRaiz();
  escrever(raiz, 'i/_estado.md');
  escrever(raiz, 'i/quadro/caso.json', '{}', ha(100));
  escrever(raiz, 'i/quadro/anuncios.json', '{}', ha(2));
  escrever(raiz, 'i/QUADRO-INFINITO-I.html', '<html></html>', ha(20));
  assert.deepStrictEqual(casosSemQuadro(raiz).montar, ['i']);
});

test('nunca altera arquivos de pesquisa e nao escreve nada', () => {
  const { raiz } = raizDoBrief();
  const foto = () => {
    const achados = [];
    const andar = (p) => {
      for (const i of fs.readdirSync(p, { withFileTypes: true })) {
        const c = path.join(p, i.name);
        if (i.isDirectory()) andar(c);
        else achados.push(`${c}|${fs.statSync(c).mtimeMs}|${fs.statSync(c).size}`);
      }
    };
    andar(raiz);
    return achados.sort();
  };
  const antes = foto();
  casosSemQuadro(raiz);
  assert.deepStrictEqual(foto(), antes);
});

// A varredura sem --raiz usa a pasta fixa (Documentos/Funnel Hacking); nos testes ela e trocada por
// FUNNEL_HACKING_PASTA para nunca tocar a pasta de verdade.
function ambiente(pastaFixa) {
  return { ...process.env, FUNNEL_HACKING_PASTA: pastaFixa };
}
function rodar(args, cwd, pastaFixa = path.join(cwd, 'funnel-hacking')) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8', timeout: 120000, env: ambiente(pastaFixa) });
}

test('CLI sem --montar: imprime as listas em portugues e nao monta nada', () => {
  const { raiz, projeto } = raizDoBrief();
  const r = rodar([], projeto);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Para montar/i);
  assert.match(r.stdout, /Para preencher/i);
  assert.match(r.stdout, /Em dia/i);
  assert.match(r.stdout, /\ba\b/);
  assert.ok(!fs.existsSync(path.join(raiz, 'a', 'QUADRO-INFINITO-A.html')));
});

test('CLI --raiz com pasta inexistente: sai com 2; argumento desconhecido: sai com 2', () => {
  const { projeto } = criarRaiz();
  assert.strictEqual(rodar(['--raiz', path.join(projeto, 'nao-existe')], projeto).status, 2);
  assert.strictEqual(rodar(['--raiz'], projeto).status, 2);
  assert.strictEqual(rodar(['--tchau'], projeto).status, 2);
  // --raiz que e arquivo (nao pasta): sai com 2 e diz qual caminho
  const arquivo = path.join(projeto, 'um-arquivo.txt');
  fs.writeFileSync(arquivo, 'x');
  const r = rodar(['--raiz', arquivo], projeto);
  assert.strictEqual(r.status, 2);
  assert.match(r.stderr, /um-arquivo\.txt/);
});

test('CLI --montar monta o caso com ficha, nao aborta com um caso quebrado e sai com 0', () => {
  const { raiz, projeto } = criarRaiz();
  fs.cpSync(FIXTURE, path.join(raiz, 'bom'), { recursive: true });
  escrever(raiz, 'ruim/_estado.md');
  escrever(raiz, 'ruim/quadro/caso.json', '{ isso nao e json');
  escrever(raiz, 'pesquisado/_estado.md');
  escrever(raiz, 'pesquisado/objetivo-1/dados.md');
  const antes = fs.readFileSync(path.join(raiz, 'pesquisado', 'objetivo-1', 'dados.md'), 'utf8');
  const r = rodar(['--montar'], projeto);
  assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  assert.ok(fs.existsSync(path.join(raiz, 'bom', 'QUADRO-INFINITO-BOM.html')), r.stdout);
  assert.ok(!fs.existsSync(path.join(raiz, 'ruim', 'QUADRO-INFINITO-RUIM.html')));
  assert.match(r.stdout, /Montando bom/);
  assert.match(r.stdout, /Montando ruim/);
  assert.match(r.stdout, /✅/);
  assert.match(r.stdout, /❌/);
  assert.match(r.stdout, /pesquisado/);
  assert.match(r.stdout, /\(a ficha precisa de correção — veja as mensagens acima\)/);
  assert.strictEqual(fs.readFileSync(path.join(raiz, 'pesquisado', 'objetivo-1', 'dados.md'), 'utf8'), antes);
  // depois de montar, o caso bom esta em dia
  const depois = casosSemQuadro(raiz);
  assert.ok(depois.ok.includes('bom'));
  assert.ok(depois.montar.includes('ruim'));
});

test('CLI --raiz aponta a pasta de qualquer lugar', () => {
  const { raiz } = raizDoBrief();
  const fora = fs.mkdtempSync(path.join(os.tmpdir(), 'fora-'));
  limpar.push(fora);
  const r = rodar(['--raiz', raiz], fora);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /\bd\b/);
});

test('lixo do sistema e paineis antigos gerados nao contam como material', () => {
  const { raiz } = criarRaiz();
  escrever(raiz, 'lixo/_estado.md');
  escrever(raiz, 'lixo/.DS_Store');
  escrever(raiz, 'lixo/Thumbs.db');
  escrever(raiz, 'lixo/sub/DESKTOP.INI');
  escrever(raiz, 'lixo/painel-antigo.html');
  escrever(raiz, 'lixo/mapa-visual/QUADRO-velho.html');
  escrever(raiz, 'lixo/QUADRO-INFINITO-LIXO.html');
  // html salvo dentro de pasta de codigo bruto e pesquisa de verdade
  escrever(raiz, 'bruto/_estado.md');
  escrever(raiz, 'bruto/codigo-das-paginas-salvo/painel.html');
  const r = casosSemQuadro(raiz);
  assert.deepStrictEqual(r.semMaterial, ['lixo']);
  assert.deepStrictEqual(r.preencher, ['bruto']);
});

test('montarQuadro com atualizarLista:false nao escreve CASOS-HACKEADOS.html; o padrao escreve', async () => {
  const { raiz } = criarRaiz();
  fs.cpSync(FIXTURE, path.join(raiz, 'bom'), { recursive: true });
  const caso = path.join(raiz, 'bom');
  const sem = await montarQuadro({ caso, raiz, atualizarLista: false });
  assert.deepStrictEqual(sem.erros, []);
  assert.ok(fs.existsSync(sem.arquivo));
  assert.ok(!fs.existsSync(path.join(raiz, 'CASOS-HACKEADOS.html')));
  const com = await montarQuadro({ caso, raiz });
  assert.ok(com.lista);
  assert.ok(fs.existsSync(path.join(raiz, 'CASOS-HACKEADOS.html')));
});

test('CLI --montar com 2 casos refaz a lista de casos uma unica vez (no fim)', () => {
  const { raiz, projeto, tmp } = criarRaiz();
  fs.cpSync(FIXTURE, path.join(raiz, 'um'), { recursive: true });
  fs.cpSync(FIXTURE, path.join(raiz, 'dois'), { recursive: true });
  // pre-carga que conta as gravacoes de CASOS-HACKEADOS.html
  const contador = path.join(tmp, 'contar-gravacoes.js');
  fs.writeFileSync(contador, `
    const fs = require('node:fs');
    const original = fs.writeFileSync;
    let n = 0;
    fs.writeFileSync = function (arquivo, ...resto) {
      if (String(arquivo).endsWith('CASOS-HACKEADOS.html')) n += 1;
      return original.call(this, arquivo, ...resto);
    };
    process.on('exit', () => console.log('GRAVACOES_DA_LISTA=' + n));
  `);
  const r = spawnSync(process.execPath, ['--require', contador, SCRIPT, '--montar'], { cwd: projeto, encoding: 'utf8', timeout: 120000, env: ambiente(raiz) });
  assert.strictEqual(r.status, 0, r.stderr + r.stdout);
  assert.ok(fs.existsSync(path.join(raiz, 'um', 'QUADRO-INFINITO-UM.html')));
  assert.ok(fs.existsSync(path.join(raiz, 'dois', 'QUADRO-INFINITO-DOIS.html')));
  assert.match(r.stdout, /GRAVACOES_DA_LISTA=1\b/);
  assert.ok(fs.existsSync(path.join(raiz, 'CASOS-HACKEADOS.html')));
});
