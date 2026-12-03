// A pasta fixa de toda pesquisa e de todos os paineis: Documentos + "Funnel Hacking", criada na primeira vez.
// Windows testado por simulacao (registro e variaveis de ambiente falsos, path.win32).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pastaDeDocumentos, pastaDoFunnelHacking, NOME_DA_PASTA } = require('../../scripts/quadro/caminhos');
const { casosSemQuadro } = require('../../scripts/quadro/casos-sem-quadro');
const { raizPadrao } = require('../../scripts/quadro/montar-quadro');

const CLI = path.join(__dirname, '..', '..', 'scripts', 'quadro', 'pasta-do-funnel-hacking.js');
const VARREDURA = path.join(__dirname, '..', '..', 'scripts', 'quadro', 'casos-sem-quadro.js');
const limpar = [];
test.after(() => limpar.forEach((p) => fs.rmSync(p, { recursive: true, force: true })));
function temporaria() {
  const p = fs.mkdtempSync(path.join(os.tmpdir(), 'pasta-fh-'));
  limpar.push(p);
  return p;
}
// ambiente sem a variavel de teste herdada
function semOverride(extra = {}) {
  const env = { ...process.env };
  delete env.FUNNEL_HACKING_PASTA;
  return { ...env, ...extra };
}

test('o nome da pasta e "Funnel Hacking"', () => {
  assert.strictEqual(NOME_DA_PASTA, 'Funnel Hacking');
});

test('Mac: Documentos = <pasta pessoal>/Documents', () => {
  const casa = temporaria();
  fs.mkdirSync(path.join(casa, 'Documents'));
  const r = pastaDeDocumentos({ plataforma: 'darwin', env: {}, pastaPessoal: casa });
  assert.strictEqual(r, path.join(casa, 'Documents'));
  assert.strictEqual(pastaDoFunnelHacking({ plataforma: 'darwin', env: {}, pastaPessoal: casa, criar: false }),
    path.join(casa, 'Documents', 'Funnel Hacking'));
});

test('Mac/Linux sem Documents: usa a pasta pessoal', () => {
  const casa = temporaria();
  assert.strictEqual(pastaDeDocumentos({ plataforma: 'linux', env: {}, pastaPessoal: casa }), casa);
});

test('Windows: le "Personal" do registro e expande %USERPROFILE% (Documentos redirecionado)', () => {
  const chamadas = [];
  const lerRegistro = (programa, argumentos) => {
    chamadas.push([programa, argumentos]);
    return '\r\nHKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders\r\n'
      + '    Personal    REG_EXPAND_SZ    %USERPROFILE%\\OneDrive - Empresa\\Documentos\r\n\r\n';
  };
  const r = pastaDeDocumentos({
    plataforma: 'win32', env: { UserProfile: 'C:\\Users\\Aluno' }, pastaPessoal: 'C:\\Users\\Aluno',
    lerRegistro, existe: () => true, path: path.win32,
  });
  assert.strictEqual(r, 'C:\\Users\\Aluno\\OneDrive - Empresa\\Documentos');
  assert.strictEqual(chamadas[0][0], 'reg');
  assert.deepStrictEqual(chamadas[0][1], ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders', '/v', 'Personal']);
});

test('Windows: registro com caminho fixo (REG_SZ) em outro disco', () => {
  const r = pastaDeDocumentos({
    plataforma: 'win32', env: {}, pastaPessoal: 'C:\\Users\\Aluno',
    lerRegistro: () => '    Personal    REG_SZ    D:\\Meus Documentos\r\n', existe: () => true, path: path.win32,
  });
  assert.strictEqual(r, 'D:\\Meus Documentos');
});

test('Windows: registro falha e existe OneDrive\\Documents → usa o OneDrive', () => {
  const r = pastaDeDocumentos({
    plataforma: 'win32', env: { USERPROFILE: 'C:\\Users\\Aluno' }, pastaPessoal: 'C:\\Users\\Aluno',
    lerRegistro: () => { throw new Error('sem reg'); },
    existe: (p) => p === 'C:\\Users\\Aluno\\OneDrive\\Documents', path: path.win32,
  });
  assert.strictEqual(r, 'C:\\Users\\Aluno\\OneDrive\\Documents');
});

test('Windows: registro falha e nao ha OneDrive → %USERPROFILE%\\Documents', () => {
  const r = pastaDeDocumentos({
    plataforma: 'win32', env: { USERPROFILE: 'C:\\Users\\Aluno' }, pastaPessoal: 'C:\\Users\\Aluno',
    lerRegistro: () => { throw new Error('sem reg'); }, existe: () => false, path: path.win32,
  });
  assert.strictEqual(r, 'C:\\Users\\Aluno\\Documents');
  assert.strictEqual(pastaDoFunnelHacking({
    plataforma: 'win32', env: { USERPROFILE: 'C:\\Users\\Aluno' }, pastaPessoal: 'C:\\Users\\Aluno',
    lerRegistro: () => '', existe: () => false, path: path.win32, criar: false,
  }), 'C:\\Users\\Aluno\\Documents\\Funnel Hacking');
});

test('Windows: variavel do registro que nao existe no ambiente → cai no plano B (nao usa "%X%" literal)', () => {
  const r = pastaDeDocumentos({
    plataforma: 'win32', env: { USERPROFILE: 'C:\\Users\\Aluno' }, pastaPessoal: 'C:\\Users\\Aluno',
    lerRegistro: () => '    Personal    REG_EXPAND_SZ    %NAO_EXISTE%\\Docs\r\n', existe: () => false, path: path.win32,
  });
  assert.strictEqual(r, 'C:\\Users\\Aluno\\Documents');
});

test('FUNNEL_HACKING_PASTA troca a pasta (testes e usuarios avancados)', () => {
  const alvo = path.join(temporaria(), 'outra pasta');
  assert.strictEqual(pastaDoFunnelHacking({ env: { FUNNEL_HACKING_PASTA: alvo } }), alvo);
  assert.ok(fs.statSync(alvo).isDirectory(), 'criada');
});

test('a pasta e criada quando falta (e nao quebra se ja existe)', () => {
  const casa = temporaria();
  const esperado = path.join(casa, 'Documents', 'Funnel Hacking');
  fs.mkdirSync(path.join(casa, 'Documents'));
  assert.strictEqual(pastaDoFunnelHacking({ plataforma: 'darwin', env: {}, pastaPessoal: casa }), esperado);
  assert.ok(fs.statSync(esperado).isDirectory());
  assert.strictEqual(pastaDoFunnelHacking({ plataforma: 'darwin', env: {}, pastaPessoal: casa }), esperado);
  // criar:false nao cria
  const casa2 = temporaria();
  pastaDoFunnelHacking({ plataforma: 'darwin', env: {}, pastaPessoal: casa2, criar: false });
  assert.ok(!fs.existsSync(path.join(casa2, 'Funnel Hacking')));
});

test('CLI imprime o caminho absoluto e cria a pasta', () => {
  const alvo = path.join(temporaria(), 'Funnel Hacking');
  const r = spawnSync(process.execPath, [CLI], { encoding: 'utf8', env: semOverride({ FUNNEL_HACKING_PASTA: alvo }) });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout.trim(), alvo);
  assert.ok(fs.statSync(alvo).isDirectory());
});

test('CLI sem a variavel: <pasta pessoal>/Documents/Funnel Hacking', () => {
  const casa = temporaria();
  fs.mkdirSync(path.join(casa, 'Documents'));
  const r = spawnSync(process.execPath, [CLI], { encoding: 'utf8', env: semOverride({ HOME: casa, USERPROFILE: casa }) });
  assert.strictEqual(r.status, 0, r.stderr);
  if (process.platform !== 'win32') assert.strictEqual(r.stdout.trim(), path.join(casa, 'Documents', 'Funnel Hacking'));
});

test('varredura sem --raiz usa a pasta fixa (de qualquer pasta onde o Claude Code foi aberto)', () => {
  const alvo = path.join(temporaria(), 'Funnel Hacking');
  fs.mkdirSync(path.join(alvo, 'caso-x', 'objetivo-1'), { recursive: true });
  fs.writeFileSync(path.join(alvo, 'caso-x', '_estado.md'), 'x');
  fs.writeFileSync(path.join(alvo, 'caso-x', 'objetivo-1', 'a.md'), 'x');
  const qualquer = temporaria();
  const r = spawnSync(process.execPath, [VARREDURA], { cwd: qualquer, encoding: 'utf8', env: semOverride({ FUNNEL_HACKING_PASTA: alvo }) });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /caso-x/);
  assert.deepStrictEqual(casosSemQuadro(alvo).preencher, ['caso-x']);
});

test('varredura na primeira vez: cria a pasta fixa vazia e sai com 0', () => {
  const alvo = path.join(temporaria(), 'Funnel Hacking');
  const r = spawnSync(process.execPath, [VARREDURA], { cwd: temporaria(), encoding: 'utf8', env: semOverride({ FUNNEL_HACKING_PASTA: alvo }) });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(fs.statSync(alvo).isDirectory());
});

test('montador sem --raiz: caso dentro da pasta fixa → a lista fica na pasta fixa (mesmo em subpastas)', () => {
  const alvo = path.join(temporaria(), 'Funnel Hacking');
  const anterior = process.env.FUNNEL_HACKING_PASTA;
  process.env.FUNNEL_HACKING_PASTA = alvo;
  try {
    assert.strictEqual(raizPadrao(path.join(alvo, 'caso')), alvo);
    assert.strictEqual(raizPadrao(path.join(alvo, 'Casos com Hacking Etico Feito', 'caso')), alvo);
    assert.strictEqual(raizPadrao(path.join(alvo, 'grupo', 'sub', 'caso')), alvo);
    // fora da pasta fixa: regra antiga (pasta acima do caso)
    const fora = temporaria();
    assert.strictEqual(raizPadrao(path.join(fora, 'fh', 'caso')), path.join(fora, 'fh'));
    assert.strictEqual(raizPadrao(path.join(fora, 'fh', 'Casos com Hacking Etico Feito', 'caso')), path.join(fora, 'fh'));
  } finally {
    if (anterior === undefined) delete process.env.FUNNEL_HACKING_PASTA; else process.env.FUNNEL_HACKING_PASTA = anterior;
  }
});
