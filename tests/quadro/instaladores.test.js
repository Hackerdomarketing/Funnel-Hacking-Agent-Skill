// Os instaladores (Mac/Linux: install.sh · Windows: install.ps1) precisam levar TUDO o que o painel usa:
// SKILL.md, references/, scripts/ (com scripts/quadro/), assets/quadro-infinito/ e package.json, e rodar o npm install.
// Leitura estatica dos dois arquivos + (so no Mac com Homebrew) uma instalacao de verdade numa pasta HOME temporaria,
// a partir de um pacote local, com npm/npx falsos. Nunca toca no ~/.claude/skills real.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..', '..');
const SH = fs.readFileSync(path.join(RAIZ, 'install.sh'), 'utf8');
const PS = fs.readFileSync(path.join(RAIZ, 'install.ps1'), 'utf8');

for (const [nome, texto, barra] of [['install.sh', SH, '/'], ['install.ps1', PS, '\\']]) {
  test(`${nome}: baixa o repositorio inteiro e instala as pecas do painel`, () => {
    assert.match(texto, /codeload\.github\.com\/Hackerdomarketing\/Funnel-Hacking-Agent-Skill\/(tar\.gz|zip)\/refs\/heads\/main/, 'nao baixa o pacote do repositorio');
    for (const pasta of [`assets${barra}quadro-infinito`, `scripts${barra}quadro`]) {
      assert.ok(texto.includes(pasta), `nao cita ${pasta}`);
    }
    for (const pasta of ['"references"', '"scripts"', '"assets"'].map((p) => (nome === 'install.sh' ? p.replace(/"/g, '') : p))) {
      assert.ok(texto.includes(pasta), `nao copia ${pasta}`);
    }
    for (const arquivo of ['SKILL.md', 'package.json']) assert.ok(texto.includes(arquivo), `nao copia ${arquivo}`);
    assert.ok(/npm install/.test(texto), 'nao roda npm install');
    assert.ok(/playwright install chromium/.test(texto), 'nao instala o navegador do Playwright');
    assert.ok(!/raw\.githubusercontent\.com\/Hackerdomarketing\/Funnel-Hacking-Agent-Skill/.test(texto), 'ainda baixa arquivo por arquivo');
    assert.ok(texto.includes('.claude') && texto.includes('funnel-hacking'), 'mudou a pasta de instalacao');
  });
}

test('install.ps1: usa Expand-Archive e cai para git clone', () => {
  assert.ok(PS.includes('Expand-Archive'));
  assert.ok(PS.includes('git clone --depth 1'));
});

const podeInstalarDeVerdade = process.platform === 'darwin'
  && spawnSync('sh', ['-c', 'command -v brew && command -v tar'], { encoding: 'utf8' }).status === 0;

// npxSai = codigo de saida do npx falso (0 = o navegador do Playwright baixou; 1 = falhou)
function instalarDeVerdade(npxSai, verificar) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'instalador-'));
  try {
    const pacote = path.join(tmp, 'pacote', 'Funnel-Hacking-Agent-Skill-main');
    fs.mkdirSync(pacote, { recursive: true });
    for (const item of ['SKILL.md', 'README.md', 'package.json', 'VERSAO', 'references', 'scripts', 'assets', 'ferramentas-de-desenvolvimento']) {
      fs.cpSync(path.join(RAIZ, item), path.join(pacote, item), { recursive: true });
    }
    const arquivo = path.join(tmp, 'skill.tar.gz');
    assert.strictEqual(spawnSync('tar', ['-czf', arquivo, '-C', path.dirname(pacote), path.basename(pacote)]).status, 0);
    const bin = path.join(tmp, 'bin');
    fs.mkdirSync(bin);
    for (const falso of ['npm', 'npx']) {
      const saida = falso === 'npx' ? npxSai : 0;
      fs.writeFileSync(path.join(bin, falso), `#!/bin/sh\necho "${falso} $*" >> "${path.join(tmp, 'chamadas.txt')}"\nexit ${saida}\n`, { mode: 0o755 });
    }
    const home = path.join(tmp, 'home');
    const velho = path.join(home, '.claude', 'skills', 'funnel-hacking', 'assets', 'quadro-infinito', 'arquivo-velho.txt');
    fs.mkdirSync(path.dirname(velho), { recursive: true });
    fs.writeFileSync(velho, 'velho');

    const r = spawnSync('bash', [path.join(RAIZ, 'install.sh')], {
      encoding: 'utf8',
      env: Object.assign({}, process.env, { HOME: home, PATH: `${bin}:${process.env.PATH}`, FUNNEL_HACKING_ARQUIVO: `file://${arquivo}` }),
    });
    assert.strictEqual(r.status, 0, r.stdout + r.stderr);
    const skill = path.join(home, '.claude', 'skills', 'funnel-hacking');
    for (const item of [
      'SKILL.md', 'package.json', 'VERSAO', 'scripts/atualizar-skill.js', 'references/quadro-infinito.md', 'references/ficha-hackeando-o-produto.md',
      'scripts/quadro/montar-quadro.js', 'scripts/quadro/conferir-ficha.js', 'assets/quadro-infinito/motor/quadro.js',
      'assets/quadro-infinito/LICENCAS.md', 'assets/quadro-infinito/exemplo/funnel-hacking/clinica-sorriso-exemplo/quadro/funil.json',
    ]) assert.ok(fs.existsSync(path.join(skill, ...item.split('/'))), `faltou instalar ${item}`);
    assert.ok(!fs.existsSync(velho), 'sobrou arquivo velho em assets/quadro-infinito');
    const chamadas = fs.readFileSync(path.join(tmp, 'chamadas.txt'), 'utf8');
    assert.match(chamadas, /npm install/);
    assert.match(chamadas, /npx --yes playwright install chromium/);
    assert.ok(fs.readFileSync(path.join(home, '.claude', 'CLAUDE.md'), 'utf8').includes('## FUNNEL HACKING'));
    assert.ok(!fs.existsSync(path.join(skill, 'ferramentas-de-desenvolvimento')), 'ferramentas-de-desenvolvimento/ nao pode ser instalado');
    assert.ok(!fs.existsSync(path.join(skill, 'scripts', 'sync-master-panel.js')), 'painel antigo nao pode ser instalado');
    verificar(r.stdout);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

test('install.sh instala de verdade numa HOME temporaria (pacote local, npm falso)', { skip: !podeInstalarDeVerdade && 'so no Mac com Homebrew' }, () => {
  instalarDeVerdade(0, (saida) => {
    assert.match(saida, /Playwright disponível/);
    assert.doesNotMatch(saida, /ficam sem Playwright/);
  });
});

test('install.sh: navegador do Playwright que nao baixa nao vira "Playwright disponível"', { skip: !podeInstalarDeVerdade && 'so no Mac com Homebrew' }, () => {
  instalarDeVerdade(1, (saida) => {
    assert.doesNotMatch(saida, /Playwright disponível/);
    assert.match(saida, /miniaturas por imagem ficam sem Playwright — o painel funciona mesmo assim/);
  });
});

// Windows: caminho total limitado a 260 letras. Com a pasta da skill (%USERPROFILE%\.claude\skills\funnel-hacking\)
// ou a pasta temporaria do instalador na frente, cada caminho do repositorio precisa caber em 120 letras.
test('nenhum caminho dentro de assets/quadro-infinito passa de 120 letras (limite de 260 do Windows)', () => {
  const longos = [];
  const andar = (relativo) => {
    for (const d of fs.readdirSync(path.join(RAIZ, relativo), { withFileTypes: true })) {
      const filho = `${relativo}/${d.name}`;
      if (filho.length > 120) longos.push(`${filho.length} ${filho}`);
      if (d.isDirectory()) andar(filho);
    }
  };
  andar('assets/quadro-infinito');
  assert.deepStrictEqual(longos, []);
});

test('install.ps1: pasta temporaria curta e sem "exit" (nao fecha a janela de quem rodou com irm | iex)', () => {
  assert.ok(PS.includes('Join-Path $env:TEMP ("fh" + [guid]::NewGuid().ToString("N").Substring(0,6))'));
  assert.ok(!/^\s*exit\b/m.test(PS), 'install.ps1 ainda usa exit');
});

test('os dois instaladores avisam que o navegador do Playwright pode demorar', () => {
  for (const texto of [SH, PS]) {
    const aviso = texto.indexOf('pode demorar alguns minutos'), baixar = texto.indexOf('playwright install chromium');
    assert.ok(aviso > 0 && aviso < baixar, 'aviso tem de vir antes do download');
  }
});
