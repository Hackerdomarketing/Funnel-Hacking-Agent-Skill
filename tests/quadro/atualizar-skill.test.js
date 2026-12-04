// Atualizacao automatica da skill (scripts/atualizar-skill.js): uma vez por dia confere a VERSAO publicada e, se houver
// versao nova, troca os arquivos da skill do mesmo jeito que o instalador. Os testes NUNCA usam a internet: a versao e o
// pacote vem de arquivos locais (file://) e a "pasta da skill" e uma pasta temporaria falsa.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const RAIZ = path.join(__dirname, '..', '..');
const SCRIPT = path.join(RAIZ, 'scripts', 'atualizar-skill.js');
const {
  compararVersoes, estaNaJanela, atualizar, comandoParaExtrair, ARQUIVO_DA_ULTIMA_CHECAGEM, UM_DIA,
} = require(SCRIPT);

const temMacOuLinuxComTar = process.platform !== 'win32' && spawnSync('tar', ['--version']).status === 0;

function pastaTemporaria(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atualizar-skill-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  return tmp;
}

function escrever(arquivo, conteudo) {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  fs.writeFileSync(arquivo, conteudo);
}

// Skill "instalada" falsa, com arquivos do usuario fora das pastas trocadas inteiras.
function skillInstalada(tmp, versao = '2026.01.01-1') {
  const skill = path.join(tmp, 'home', '.claude', 'skills', 'funnel-hacking');
  escrever(path.join(skill, 'SKILL.md'), 'SKILL velho');
  escrever(path.join(skill, 'VERSAO'), `${versao}\n`);
  escrever(path.join(skill, 'package.json'), fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  escrever(path.join(skill, 'scripts', 'quadro', 'montar-quadro.js'), '// velho');
  escrever(path.join(skill, 'scripts', 'quadro', 'sobra-velha.js'), '// velho');
  escrever(path.join(skill, 'assets', 'quadro-infinito', 'arquivo-velho.txt'), 'velho');
  escrever(path.join(skill, 'scripts', 'meu-script.sh'), 'do usuario');
  escrever(path.join(skill, 'references', 'minhas-notas.md'), 'do usuario');
  escrever(path.join(skill, 'assets', 'meu-logo.txt'), 'do usuario');
  escrever(path.join(skill, 'anotacoes-do-usuario.txt'), 'do usuario');
  return skill;
}

// Pacote local igual ao que o GitHub entrega (uma pasta Funnel-Hacking-Agent-Skill-main/ dentro do .tar.gz).
function pacoteLocal(tmp, versao) {
  const pacote = path.join(tmp, 'pacote', 'Funnel-Hacking-Agent-Skill-main');
  escrever(path.join(pacote, 'SKILL.md'), 'SKILL novo');
  escrever(path.join(pacote, 'README.md'), 'README novo');
  escrever(path.join(pacote, 'VERSAO'), `${versao}\n`);
  escrever(path.join(pacote, 'package.json'), fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  escrever(path.join(pacote, 'scripts', 'quadro', 'montar-quadro.js'), '// novo');
  escrever(path.join(pacote, 'ferramentas-de-desenvolvimento', 'ferramenta.js'), '// so do desenvolvimento');
  escrever(path.join(pacote, 'scripts', 'atualizar-skill.js'), '// novo');
  escrever(path.join(pacote, 'references', 'quadro-infinito.md'), 'guia novo');
  escrever(path.join(pacote, 'assets', 'quadro-infinito', 'motor', 'quadro.js'), '// novo');
  const arquivo = path.join(tmp, 'skill.tar.gz');
  assert.strictEqual(spawnSync('tar', ['-czf', arquivo, '-C', path.dirname(pacote), path.basename(pacote)]).status, 0);
  const versaoPublicada = path.join(tmp, 'VERSAO-publicada');
  fs.writeFileSync(versaoPublicada, `${versao}\n`);
  return { urlDoPacote: pathToFileURL(arquivo).href, urlDaVersao: pathToFileURL(versaoPublicada).href };
}

// Documentos/Funnel Hacking falso: tem de sair intacto de qualquer atualizacao.
function documentosFalsos(tmp) {
  const pasta = path.join(tmp, 'home', 'Documents', 'Funnel Hacking');
  escrever(path.join(pasta, 'caso-a', '_estado.md'), 'pesquisa do usuario');
  escrever(path.join(pasta, 'CASOS-HACKEADOS.html'), '<html></html>');
  return pasta;
}

function fotografia(pasta) {
  const lista = [];
  const andar = (p) => {
    for (const d of fs.readdirSync(p, { withFileTypes: true })) {
      const cheio = path.join(p, d.name);
      if (d.isDirectory()) andar(cheio);
      else lista.push(`${path.relative(pasta, cheio)}=${fs.readFileSync(cheio, 'utf8')}|${fs.statSync(cheio).mtimeMs}`);
    }
  };
  andar(pasta);
  return lista.sort();
}

// ---------- comparacao de versoes ----------
test('compararVersoes: data + numero do dia, comparados como numeros', () => {
  assert.ok(compararVersoes('2026.12.03-2', '2026.12.03-1') > 0);
  assert.ok(compararVersoes('2026.12.03-10', '2026.12.03-9') > 0, '10 vem depois de 9 (numero, nao texto)');
  assert.ok(compararVersoes('2027.01.01-1', '2026.12.31-5') > 0);
  assert.ok(compararVersoes('2026.12.03-1', '2026.12.04-1') < 0);
  assert.strictEqual(compararVersoes('2026.12.03-1', '2026.12.03-1'), 0);
  assert.strictEqual(compararVersoes(' 2026.12.03-1\r\n', '2026.12.03-1'), 0, 'espaco e quebra de linha do Windows nao contam');
  assert.ok(compararVersoes('2026.12.03-1', '') > 0, 'skill sem VERSAO (instalada antes) e mais velha que qualquer versao');
  assert.ok(compararVersoes('2026.12.03-1', null) > 0);
  assert.ok(Number.isNaN(compararVersoes('<html>pagina de erro</html>', '2026.12.03-1')), 'texto que nao e versao nao vale');
  assert.ok(Number.isNaN(compararVersoes('', '2026.12.03-1')));
});

// ---------- janela de 24 horas ----------
test('estaNaJanela: so confere de novo depois de 24 horas', (t) => {
  const skill = path.join(pastaTemporaria(t), 'skill');
  fs.mkdirSync(skill);
  const agora = Date.UTC(2026, 11, 3, 12);
  assert.strictEqual(estaNaJanela(skill, agora), false, 'sem registro: confere');
  fs.writeFileSync(path.join(skill, ARQUIVO_DA_ULTIMA_CHECAGEM), String(agora - UM_DIA + 60 * 1000));
  assert.strictEqual(estaNaJanela(skill, agora), true, 'conferiu ha menos de 24 h: nao confere');
  fs.writeFileSync(path.join(skill, ARQUIVO_DA_ULTIMA_CHECAGEM), String(agora - UM_DIA - 1));
  assert.strictEqual(estaNaJanela(skill, agora), false, 'passou de 24 h: confere');
  fs.writeFileSync(path.join(skill, ARQUIVO_DA_ULTIMA_CHECAGEM), 'lixo');
  assert.strictEqual(estaNaJanela(skill, agora), false, 'registro estragado: confere');
  fs.writeFileSync(path.join(skill, ARQUIVO_DA_ULTIMA_CHECAGEM), String(agora + 10 * UM_DIA));
  assert.strictEqual(estaNaJanela(skill, agora), false, 'relogio no futuro: confere');
});

test('dentro das 24 h nao baixa nada; --forcar ignora a janela', { skip: !temMacOuLinuxComTar && 'precisa de tar' }, async (t) => {
  const tmp = pastaTemporaria(t);
  const skill = skillInstalada(tmp);
  const urls = pacoteLocal(tmp, '2026.12.03-1');
  const agora = Date.now();
  fs.writeFileSync(path.join(skill, ARQUIVO_DA_ULTIMA_CHECAGEM), String(agora - 1000));
  const r1 = await atualizar({ pastaDaSkill: skill, ...urls, agora, env: {} });
  assert.strictEqual(r1.estado, 'dentro-da-janela');
  assert.strictEqual(fs.readFileSync(path.join(skill, 'SKILL.md'), 'utf8'), 'SKILL velho');
  const r2 = await atualizar({ pastaDaSkill: skill, ...urls, agora, forcar: true, env: {} });
  assert.strictEqual(r2.estado, 'atualizado');
});

test('FUNNEL_HACKING_SEM_ATUALIZAR=1 desliga tudo', async (t) => {
  const tmp = pastaTemporaria(t);
  const skill = skillInstalada(tmp);
  const r = await atualizar({ pastaDaSkill: skill, urlDaVersao: 'http://127.0.0.1:1/VERSAO', forcar: true, env: { FUNNEL_HACKING_SEM_ATUALIZAR: '1' } });
  assert.strictEqual(r.estado, 'desligado');
  assert.ok(!fs.existsSync(path.join(skill, ARQUIVO_DA_ULTIMA_CHECAGEM)));
});

test('pasta com .git (o repositorio de desenvolvimento) nunca e atualizada por cima', async (t) => {
  const tmp = pastaTemporaria(t);
  const skill = skillInstalada(tmp);
  fs.mkdirSync(path.join(skill, '.git'));
  const r = await atualizar({ pastaDaSkill: skill, urlDaVersao: 'http://127.0.0.1:1/VERSAO', forcar: true, env: {} });
  assert.strictEqual(r.estado, 'repositorio');
});

// ---------- sem internet / erro: calado, sai com 0 ----------
test('sem internet: sai com 0, nao imprime nada e a skill continua igual', (t) => {
  const tmp = pastaTemporaria(t);
  const skill = skillInstalada(tmp);
  const antes = fotografia(skill);
  const r = spawnSync(process.execPath, [SCRIPT, '--forcar'], {
    encoding: 'utf8',
    timeout: 30000,
    env: Object.assign({}, process.env, {
      FUNNEL_HACKING_SEM_ATUALIZAR: '',
      FUNNEL_HACKING_PASTA_DA_SKILL: skill,
      // porta 1 do proprio computador: recusa na hora, sem sair para a internet
      FUNNEL_HACKING_URL_DA_VERSAO: 'http://127.0.0.1:1/VERSAO',
      FUNNEL_HACKING_URL_DO_PACOTE: 'http://127.0.0.1:1/pacote.tar.gz',
    }),
  });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, '');
  assert.strictEqual(r.stderr, '');
  assert.deepStrictEqual(fotografia(skill), antes);
});

test('versao publicada estragada (pagina de erro) ou pacote quebrado: calado, nada muda', { skip: !temMacOuLinuxComTar && 'precisa de tar' }, async (t) => {
  const tmp = pastaTemporaria(t);
  const skill = skillInstalada(tmp);
  const antes = fotografia(skill);
  const lixo = path.join(tmp, 'lixo.txt');
  fs.writeFileSync(lixo, '<html>404</html>');
  const r1 = await atualizar({ pastaDaSkill: skill, urlDaVersao: pathToFileURL(lixo).href, forcar: true, env: {} });
  assert.strictEqual(r1.estado, 'erro');
  const versao = path.join(tmp, 'v');
  fs.writeFileSync(versao, '2099.01.01-1');
  const r2 = await atualizar({ pastaDaSkill: skill, urlDaVersao: pathToFileURL(versao).href, urlDoPacote: pathToFileURL(lixo).href, forcar: true, env: {} });
  assert.strictEqual(r2.estado, 'erro');
  assert.deepStrictEqual(fotografia(skill).filter((l) => !l.startsWith(ARQUIVO_DA_ULTIMA_CHECAGEM)), antes);
});

test('mesma versao: nao baixa o pacote e anota a hora da checagem', async (t) => {
  const tmp = pastaTemporaria(t);
  const skill = skillInstalada(tmp, '2026.12.03-1');
  const versao = path.join(tmp, 'v');
  fs.writeFileSync(versao, '2026.12.03-1\n');
  const agora = Date.now();
  const r = await atualizar({ pastaDaSkill: skill, urlDaVersao: pathToFileURL(versao).href, urlDoPacote: 'http://127.0.0.1:1/nao-pode-baixar', agora, env: {} });
  assert.strictEqual(r.estado, 'em-dia');
  assert.strictEqual(fs.readFileSync(path.join(skill, ARQUIVO_DA_ULTIMA_CHECAGEM), 'utf8').trim(), String(agora));
  assert.strictEqual(fs.readFileSync(path.join(skill, 'SKILL.md'), 'utf8'), 'SKILL velho');
});

// ---------- versao nova: atualiza como o instalador ----------
test('versao nova: troca a skill como o instalador, preserva arquivos do usuario e nao toca em Documentos', { skip: !temMacOuLinuxComTar && 'precisa de tar' }, (t) => {
  const tmp = pastaTemporaria(t);
  const skill = skillInstalada(tmp, '2026.01.01-1');
  const urls = pacoteLocal(tmp, '2026.12.03-1');
  const documentos = documentosFalsos(tmp);
  const documentosAntes = fotografia(documentos);

  const r = spawnSync(process.execPath, [SCRIPT], {
    encoding: 'utf8',
    timeout: 60000,
    env: Object.assign({}, process.env, {
      HOME: path.join(tmp, 'home'),
      USERPROFILE: path.join(tmp, 'home'),
      FUNNEL_HACKING_SEM_ATUALIZAR: '',
      FUNNEL_HACKING_PASTA_DA_SKILL: skill,
      FUNNEL_HACKING_URL_DA_VERSAO: urls.urlDaVersao,
      FUNNEL_HACKING_URL_DO_PACOTE: urls.urlDoPacote,
    }),
  });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout, 'Funnel Hacking atualizado (versão 2026.12.03-1)\n');
  assert.strictEqual(r.stderr, '');

  const ler = (rel) => fs.readFileSync(path.join(skill, ...rel.split('/')), 'utf8');
  assert.strictEqual(ler('SKILL.md'), 'SKILL novo');
  assert.strictEqual(ler('README.md'), 'README novo');
  assert.strictEqual(ler('VERSAO').trim(), '2026.12.03-1');
  assert.strictEqual(ler('scripts/quadro/montar-quadro.js'), '// novo');
  assert.strictEqual(ler('scripts/atualizar-skill.js'), '// novo');
  assert.strictEqual(ler('references/quadro-infinito.md'), 'guia novo');
  assert.strictEqual(ler('assets/quadro-infinito/motor/quadro.js'), '// novo');
  // pastas do painel trocadas inteiras: nada velho sobra
  assert.ok(!fs.existsSync(path.join(skill, 'scripts', 'quadro', 'sobra-velha.js')));
  assert.ok(!fs.existsSync(path.join(skill, 'assets', 'quadro-infinito', 'arquivo-velho.txt')));
  assert.ok(!fs.existsSync(path.join(skill, 'ferramentas-de-desenvolvimento')), 'ferramentas-de-desenvolvimento/ nao vai para quem usa a skill');
  // arquivos do usuario fora das pastas trocadas inteiras continuam la
  for (const rel of ['scripts/meu-script.sh', 'references/minhas-notas.md', 'assets/meu-logo.txt', 'anotacoes-do-usuario.txt']) {
    assert.strictEqual(ler(rel), 'do usuario', `apagou ${rel}`);
  }
  assert.ok(fs.existsSync(path.join(skill, ARQUIVO_DA_ULTIMA_CHECAGEM)));
  // Documentos/Funnel Hacking intocado
  assert.deepStrictEqual(fotografia(documentos), documentosAntes);
  // nenhuma pasta temporaria ficou para tras dentro da skill
  assert.deepStrictEqual(fs.readdirSync(skill).filter((n) => /^\.?tmp|atualizando/i.test(n)), []);
});

test('package.json com dependencias novas: roda a instalacao de dependencias; iguais: nao roda', { skip: !temMacOuLinuxComTar && 'precisa de tar' }, async (t) => {
  const tmp = pastaTemporaria(t);
  const skill = skillInstalada(tmp, '2026.01.01-1');
  const urls = pacoteLocal(tmp, '2026.12.03-1');
  const chamadas = [];
  const r1 = await atualizar({ pastaDaSkill: skill, ...urls, forcar: true, env: {}, instalarDependencias: (p) => chamadas.push(p) });
  assert.strictEqual(r1.estado, 'atualizado');
  assert.deepStrictEqual(chamadas, [], 'mesmas dependencias: nao precisa de npm install');

  const tmp2 = pastaTemporaria(t);
  const skill2 = skillInstalada(tmp2, '2026.01.01-1');
  fs.writeFileSync(path.join(skill2, 'package.json'), '{"dependencies":{}}');
  const urls2 = pacoteLocal(tmp2, '2026.12.03-1');
  const r2 = await atualizar({ pastaDaSkill: skill2, ...urls2, forcar: true, env: {}, instalarDependencias: (p) => chamadas.push(p) });
  assert.strictEqual(r2.estado, 'atualizado');
  assert.deepStrictEqual(chamadas, [skill2]);
});

// ---------- extracao no Mac e no Windows (Windows so por leitura: nao ha maquina Windows aqui) ----------
test('comandoParaExtrair: tar no Mac; PowerShell Expand-Archive no Windows com caminhos fora do texto do comando', () => {
  const mac = comandoParaExtrair('darwin', '/tmp/a b/skill.tar.gz', '/tmp/a b/saida');
  assert.deepStrictEqual(mac, { comando: 'tar', argumentos: ['-xzf', '/tmp/a b/skill.tar.gz', '-C', '/tmp/a b/saida'], env: {} });
  const win = comandoParaExtrair('win32', 'C:\\Temp\\fh 1\\skill.zip', 'C:\\Temp\\fh 1\\saida');
  assert.strictEqual(win.comando, 'powershell.exe');
  assert.ok(win.argumentos.includes('-NoProfile') && win.argumentos.includes('-NonInteractive'));
  const texto = win.argumentos[win.argumentos.length - 1];
  assert.match(texto, /Expand-Archive -LiteralPath \$env:FH_ARQUIVO -DestinationPath \$env:FH_DESTINO -Force/);
  assert.ok(!win.argumentos.join(' ').includes('C:\\Temp'), 'caminho nunca entra no texto do comando');
  assert.deepStrictEqual(win.env, { FH_ARQUIVO: 'C:\\Temp\\fh 1\\skill.zip', FH_DESTINO: 'C:\\Temp\\fh 1\\saida' });
});

test('atualizar-skill.js: so modulos do proprio Node, sem texto de shell, e baixa .zip no Windows e .tar.gz no Mac', () => {
  const codigo = fs.readFileSync(SCRIPT, 'utf8');
  const modulos = [...codigo.matchAll(/require\('([^']+)'\)/g)].map((m) => m[1]);
  assert.ok(modulos.length > 0 && modulos.every((m) => m.startsWith('node:')), `modulo de fora: ${modulos}`);
  assert.doesNotMatch(codigo, /\bexecSync\b|\bexec\(|shell:\s*true/);
  assert.match(codigo, /raw\.githubusercontent\.com\/Hackerdomarketing\/Funnel-Hacking-Agent-Skill\/main\/VERSAO/);
  assert.match(codigo, /codeload\.github\.com\/Hackerdomarketing\/Funnel-Hacking-Agent-Skill\/zip\/refs\/heads\/main/);
  assert.match(codigo, /codeload\.github\.com\/Hackerdomarketing\/Funnel-Hacking-Agent-Skill\/tar\.gz\/refs\/heads\/main/);
  assert.doesNotMatch(codigo, /Documents|Documentos|pasta-do-funnel-hacking/, 'o atualizador nao pode nem citar a pasta de pesquisa');
});

// ---------- VERSAO, instaladores, SKILL.md e README ----------
test('VERSAO na raiz do repositorio no formato AAAA.MM.DD-N', () => {
  assert.match(fs.readFileSync(path.join(RAIZ, 'VERSAO'), 'utf8'), /^\d{4}\.\d{2}\.\d{2}-\d+\n?$/);
});

test('instaladores levam a VERSAO e apagam o registro da ultima checagem', () => {
  const sh = fs.readFileSync(path.join(RAIZ, 'install.sh'), 'utf8');
  const ps = fs.readFileSync(path.join(RAIZ, 'install.ps1'), 'utf8');
  assert.match(sh, /for ARQUIVO in [^\n]*\bVERSAO\b/);
  assert.match(ps, /foreach \(\$ARQUIVO in @\([^\n]*"VERSAO"/);
  assert.ok(sh.includes(`rm -f "$SKILL_DIR/${ARQUIVO_DA_ULTIMA_CHECAGEM}"`));
  assert.ok(ps.includes(ARQUIVO_DA_ULTIMA_CHECAGEM) && /Remove-Item[^\n]*ULTIMA_CHECAGEM|Remove-Item[^\n]*ultima-checagem/.test(ps));
});

test('SKILL.md: Passo 0 roda o atualizador antes da pasta fixa e rele o SKILL.md se atualizou', () => {
  const skill = fs.readFileSync(path.join(RAIZ, 'SKILL.md'), 'utf8');
  const passo0 = skill.slice(skill.indexOf('### Passo 0'), skill.indexOf('### Passo 1'));
  const atualizar = passo0.indexOf('node [base-da-skill]/scripts/atualizar-skill.js');
  assert.ok(atualizar > 0, 'Passo 0 roda o atualizador');
  assert.ok(atualizar < passo0.indexOf('pasta-do-funnel-hacking.js'), 'atualiza antes de achar a pasta e varrer');
  assert.match(passo0, /Funnel Hacking atualizado \(versão/);
  assert.match(passo0, /reler o SKILL\.md/i);
});

test('README avisa que a skill se atualiza sozinha uma vez por dia', () => {
  assert.match(fs.readFileSync(path.join(RAIZ, 'README.md'), 'utf8'), /a skill se atualiza sozinha uma vez por dia/i);
});

test('registro da ultima checagem fica fora do git', () => {
  assert.ok(fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8').split(/\r?\n/).includes(ARQUIVO_DA_ULTIMA_CHECAGEM));
});
