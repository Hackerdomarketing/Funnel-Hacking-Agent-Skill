// Testa as funcoes do download-vsl.sh sem internet: o teste extrai as funcoes do script
// e roda cada uma com um ffprobe falso no PATH.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, '..', '..', 'scripts', 'download-vsl.sh');

function criarPasta() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'download-vsl-'));
}

// Cria um ffprobe falso que imprime `saida` e termina com `codigo`.
function criarFfprobeFalso(pasta, saida, codigo) {
  const bin = path.join(pasta, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(bin, 'ffprobe'), `#!/bin/bash\n${saida === null ? '' : `echo "${saida}"`}\nexit ${codigo}\n`, { mode: 0o755 });
  return bin;
}

// Roda um trecho de bash depois de carregar as funcoes do script (com set -e, como no original).
function rodar(pasta, bin, trecho) {
  const programa = `
set -e
RED='';GREEN='';YELLOW='';BLUE='';CYAN='';BOLD='';NC=''
log_info()    { echo "[INFO] $1"; }
log_ok()      { echo "[OK] $1"; }
log_warn()    { echo "[AVISO] $1"; }
log_error()   { echo "[ERRO] $1"; }
log_section() { echo "== $1 =="; }
${['validar_duracao_pos_download', 'extrair_m3u8_de_js', 'extrair_duracao_de_js', 'considerar_variante', 'achar_arquivo_baixado']
  .map((nome) => `eval "$(awk '/^${nome}\\(\\) \\{/{p=1} p{print} p&&/^\\}/{exit}' "${SCRIPT}")"`).join('\n')}
${trecho}
`;
  return spawnSync('bash', ['-c', programa], {
    cwd: pasta,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
  });
}

test('bash -n: o script tem sintaxe valida', () => {
  const r = spawnSync('bash', ['-n', SCRIPT], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
});

test('item 1: ffprobe que falha nao derruba o script (set -e) e cai em duracao desconhecida', () => {
  const pasta = criarPasta();
  const bin = criarFfprobeFalso(pasta, null, 1);
  fs.writeFileSync(path.join(pasta, 'v.mp4'), 'x');
  const r = rodar(pasta, bin, 'validar_duracao_pos_download v.mp4; echo CHEGOU_AO_FIM');
  assert.match(r.stdout, /CHEGOU_AO_FIM/);
  assert.match(r.stdout, /duração desconhecida/);
});

test('item 1: ffprobe ausente tambem nao derruba o script', () => {
  const pasta = criarPasta();
  const binVazio = path.join(pasta, 'vazio');
  fs.mkdirSync(binVazio);
  fs.writeFileSync(path.join(pasta, 'v.mp4'), 'x');
  const programa = 'PATH="' + binVazio + ':/usr/bin:/bin"; command -v ffprobe >/dev/null && exit 77; validar_duracao_pos_download v.mp4; echo CHEGOU_AO_FIM';
  const r = rodar(pasta, binVazio, programa);
  if (r.status === 77) return; // maquina com ffprobe em /usr/bin: nada a testar
  assert.match(r.stdout, /CHEGOU_AO_FIM/);
  assert.match(r.stdout, /duração desconhecida/);
});

test('item 2: N/A nao vira RISCO BAIXO', () => {
  const pasta = criarPasta();
  const bin = criarFfprobeFalso(pasta, 'N/A', 0);
  fs.writeFileSync(path.join(pasta, 'v.mp4'), 'x');
  const r = rodar(pasta, bin, 'validar_duracao_pos_download v.mp4');
  assert.match(r.stdout, /duração desconhecida — conferir à mão/);
  assert.doesNotMatch(r.stdout, /RISCO BAIXO/);
});

test('item 2: duracao decimal e arredondada e classificada', () => {
  const pasta = criarPasta();
  fs.writeFileSync(path.join(pasta, 'v.mp4'), 'x');
  let r = rodar(pasta, criarFfprobeFalso(pasta, '1523.48', 0), 'validar_duracao_pos_download v.mp4');
  assert.match(r.stdout, /Duracao do video: 1523s/);
  assert.match(r.stdout, /RISCO BAIXO/);
  r = rodar(pasta, criarFfprobeFalso(pasta, '59.6', 0), 'validar_duracao_pos_download v.mp4');
  assert.match(r.stdout, /Duracao do video: 60s/);
  assert.match(r.stdout, /RISCO ALTO/);
});

test('item 3: sem finish:, a primeira variante com m3u8 vence', () => {
  const pasta = criarPasta();
  const r = rodar(pasta, pasta, `
BEST_M3U8=""; BEST_DUR=-1
considerar_variante 0 "cdn.converteai.net/a/main.m3u8"
considerar_variante 0 "cdn.converteai.net/b/main.m3u8"
considerar_variante 0 ""
echo "BEST=$BEST_M3U8 DUR=$BEST_DUR"`);
  assert.match(r.stdout, /BEST=https:\/\/cdn\.converteai\.net\/a\/main\.m3u8 DUR=0/);
});

test('item 3: com duracoes informadas, a maior vence', () => {
  const pasta = criarPasta();
  const r = rodar(pasta, pasta, `
BEST_M3U8=""; BEST_DUR=-1
considerar_variante 120 "cdn.converteai.net/curta/main.m3u8"
considerar_variante 1800 "cdn.converteai.net/longa/main.m3u8"
considerar_variante 600 "cdn.converteai.net/media/main.m3u8"
echo "BEST=$BEST_M3U8 DUR=$BEST_DUR"`);
  assert.match(r.stdout, /BEST=https:\/\/cdn\.converteai\.net\/longa\/main\.m3u8 DUR=1800/);
});

test('item 4: o m3u8 nao engole codigo minificado colado na URL', () => {
  const pasta = criarPasta();
  fs.writeFileSync(path.join(pasta, 'p.js'),
    'var a="x";var u="https://cdn.converteai.net/abc-123/def_4/main.m3u8";function f(){return "y"};{finish:1523,start:0}'
    + 'var z="cdn.converteai.net/zzz/main.m3u8"');
  const r = rodar(pasta, pasta, 'extrair_m3u8_de_js p.js; extrair_duracao_de_js p.js');
  assert.strictEqual(r.stdout.trim(), 'cdn.converteai.net/abc-123/def_4/main.m3u8\n1523');
});

test('item 4: URL com aspas coladas em codigo na mesma linha continua limpa', () => {
  const pasta = criarPasta();
  fs.writeFileSync(path.join(pasta, 'p.js'), 'x="cdn.converteai.net/q/main.m3u8",y=function(){return"cdn.converteai.net/w/main.m3u8"}');
  const r = rodar(pasta, pasta, 'extrair_m3u8_de_js p.js; extrair_duracao_de_js p.js');
  assert.strictEqual(r.stdout.trim(), 'cdn.converteai.net/q/main.m3u8\n0');
});

test('item 6: acha o arquivo real salvo pelo yt-dlp, mesmo que nao seja mp4', () => {
  const pasta = criarPasta();
  fs.writeFileSync(path.join(pasta, 'vsl.mkv'), 'x');
  fs.writeFileSync(path.join(pasta, 'vsl.mkv.part'), 'x');
  fs.writeFileSync(path.join(pasta, 'vsl-m2.mp4'), 'x');
  let r = rodar(pasta, pasta, 'achar_arquivo_baixado ./vsl');
  assert.strictEqual(r.stdout.trim(), './vsl.mkv');
  r = rodar(pasta, pasta, 'achar_arquivo_baixado ./nada');
  assert.strictEqual(r.stdout.trim(), './nada.mp4');
});
