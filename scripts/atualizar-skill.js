#!/usr/bin/env node
// Atualizacao automatica da skill. A IA roda isto no Passo 0, antes de tudo:
//   node [base-da-skill]/scripts/atualizar-skill.js            (no maximo uma checagem a cada 24 horas)
//   node [base-da-skill]/scripts/atualizar-skill.js --forcar   (ignora as 24 horas)
// Se houver versao nova no GitHub, baixa o repositorio inteiro e troca os arquivos da skill DO MESMO JEITO que o
// instalador (install.sh / install.ps1): scripts/quadro e assets/quadro-infinito trocados inteiros; o resto copiado por
// cima, sem apagar nenhum outro arquivo. So mexe dentro da pasta da skill: a pasta de pesquisa do usuario nunca e tocada.
// Atualizou: imprime UMA linha "Funnel Hacking atualizado (versão X)". Qualquer outro caso (em dia, sem internet, erro):
// nao imprime nada e sai com 0 — a skill continua funcionando com a versao que ja tem.
// FUNNEL_HACKING_SEM_ATUALIZAR=1 desliga a atualizacao.
// Para os testes (nunca usados no dia a dia): FUNNEL_HACKING_PASTA_DA_SKILL, FUNNEL_HACKING_URL_DA_VERSAO,
// FUNNEL_HACKING_URL_DO_PACOTE (aceitam file://).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { fileURLToPath } = require('node:url');

const URL_DA_VERSAO = 'https://raw.githubusercontent.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill/main/VERSAO';
const URL_DO_PACOTE_TAR = 'https://codeload.github.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill/tar.gz/refs/heads/main';
const URL_DO_PACOTE_ZIP = 'https://codeload.github.com/Hackerdomarketing/Funnel-Hacking-Agent-Skill/zip/refs/heads/main';
const ARQUIVO_DA_ULTIMA_CHECAGEM = '.ultima-checagem-de-atualizacao';
const UM_DIA = 24 * 60 * 60 * 1000;
const TEMPO_MAXIMO_DA_VERSAO = 5000;
const TEMPO_MAXIMO_DO_PACOTE = 60000;

// Mesmas listas do instalador
const ARQUIVOS_DA_RAIZ = ['SKILL.md', 'README.md', 'package.json', 'package-lock.json'];
const PASTAS_TROCADAS_INTEIRAS = [['assets', 'quadro-infinito'], ['scripts', 'quadro']];
const PASTAS_COPIADAS_POR_CIMA = ['scripts', 'references', 'assets'];

// Versao no formato AAAA.MM.DD-N. Devolve >0 se "nova" for mais nova, 0 se igual, <0 se mais velha, NaN se "nova" nao
// for uma versao. Versao instalada ausente ou estragada conta como mais velha que qualquer versao.
function partesDaVersao(texto) {
  const limpo = String(texto == null ? '' : texto).trim();
  if (!/^\d+(?:[.-]\d+)*$/.test(limpo)) return null;
  return limpo.split(/[.-]/).map(Number);
}

function compararVersoes(nova, instalada) {
  const a = partesDaVersao(nova);
  if (!a) return NaN;
  const b = partesDaVersao(instalada);
  if (!b) return 1;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diferenca = (a[i] || 0) - (b[i] || 0);
    if (diferenca !== 0) return diferenca;
  }
  return 0;
}

// true = conferiu ha menos de 24 horas (nao confere de novo)
function estaNaJanela(pastaDaSkill, agora) {
  try {
    const ultima = Number(fs.readFileSync(path.join(pastaDaSkill, ARQUIVO_DA_ULTIMA_CHECAGEM), 'utf8').trim());
    if (!Number.isFinite(ultima) || ultima > agora) return false;
    return agora - ultima < UM_DIA;
  } catch {
    return false;
  }
}

// Programa e argumentos para abrir o pacote. Nenhum caminho entra em texto de comando: no Windows vao por variavel
// de ambiente, lidas pelo proprio PowerShell.
function comandoParaExtrair(plataforma, arquivo, destino) {
  if (plataforma === 'win32') {
    return {
      comando: 'powershell.exe',
      argumentos: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',
        'Expand-Archive -LiteralPath $env:FH_ARQUIVO -DestinationPath $env:FH_DESTINO -Force'],
      env: { FH_ARQUIVO: arquivo, FH_DESTINO: destino },
    };
  }
  return { comando: 'tar', argumentos: ['-xzf', arquivo, '-C', destino], env: {} };
}

async function baixar(endereco, tempoMaximo) {
  if (endereco.startsWith('file:')) return fs.readFileSync(fileURLToPath(endereco));
  if (typeof fetch !== 'function') throw new Error('Node sem fetch');
  const resposta = await fetch(endereco, { signal: AbortSignal.timeout(tempoMaximo), redirect: 'follow' });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  return Buffer.from(await resposta.arrayBuffer());
}

function lerTexto(arquivo) {
  try { return fs.readFileSync(arquivo, 'utf8'); } catch { return null; }
}

function dependenciasDe(arquivo) {
  try {
    const pacote = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    return JSON.stringify([pacote.dependencies || {}, pacote.devDependencies || {}]);
  } catch {
    return null;
  }
}

// npm install calado (so quando as dependencias mudaram). Falhou: tudo bem, o painel funciona sem o Playwright.
function instalarDependenciasPadrao(pastaDaSkill) {
  const opcoes = { cwd: pastaDaSkill, stdio: 'ignore', timeout: 5 * 60 * 1000, windowsHide: true };
  if (process.platform === 'win32') spawnSync('cmd.exe', ['/d', '/s', '/c', 'npm install --silent'], opcoes);
  else spawnSync('npm', ['install', '--silent'], opcoes);
}

// Copia a skill baixada para a pasta da skill, como o instalador faz.
function aplicarPacote(pastaBaixada, pastaDaSkill) {
  fs.rmSync(path.join(pastaBaixada, 'scripts', 'quadro', 'dev'), { recursive: true, force: true });
  for (const pasta of PASTAS_COPIADAS_POR_CIMA) fs.mkdirSync(path.join(pastaDaSkill, pasta), { recursive: true });
  for (const arquivo of ARQUIVOS_DA_RAIZ) {
    const origem = path.join(pastaBaixada, arquivo);
    if (fs.existsSync(origem)) fs.copyFileSync(origem, path.join(pastaDaSkill, arquivo));
  }
  for (const partes of PASTAS_TROCADAS_INTEIRAS) {
    const origem = path.join(pastaBaixada, ...partes);
    const destino = path.join(pastaDaSkill, ...partes);
    if (fs.existsSync(origem)) {
      fs.rmSync(destino, { recursive: true, force: true });
      fs.mkdirSync(destino, { recursive: true });
      fs.cpSync(origem, destino, { recursive: true, force: true });
    }
  }
  for (const pasta of PASTAS_COPIADAS_POR_CIMA) {
    const origem = path.join(pastaBaixada, pasta);
    if (fs.existsSync(origem)) fs.cpSync(origem, path.join(pastaDaSkill, pasta), { recursive: true, force: true });
  }
  // VERSAO por ultimo: se algo falhar no meio, a versao antiga continua registrada e a proxima checagem tenta de novo
  fs.copyFileSync(path.join(pastaBaixada, 'VERSAO'), path.join(pastaDaSkill, 'VERSAO'));
}

async function atualizar(opcoes = {}) {
  const env = opcoes.env || process.env;
  const plataforma = opcoes.plataforma || process.platform;
  const pastaDaSkill = path.resolve(opcoes.pastaDaSkill || env.FUNNEL_HACKING_PASTA_DA_SKILL || path.join(__dirname, '..'));
  const urlDaVersao = opcoes.urlDaVersao || env.FUNNEL_HACKING_URL_DA_VERSAO || URL_DA_VERSAO;
  const urlDoPacote = opcoes.urlDoPacote || env.FUNNEL_HACKING_URL_DO_PACOTE
    || (plataforma === 'win32' ? URL_DO_PACOTE_ZIP : URL_DO_PACOTE_TAR);
  const agora = opcoes.agora || Date.now();
  const instalarDependencias = opcoes.instalarDependencias || instalarDependenciasPadrao;

  if (env.FUNNEL_HACKING_SEM_ATUALIZAR === '1') return { estado: 'desligado' };
  if (!fs.existsSync(path.join(pastaDaSkill, 'SKILL.md'))) return { estado: 'sem-skill' };
  // repositorio de desenvolvimento (tem .git): nunca sobrescrever com o que esta publicado
  if (fs.existsSync(path.join(pastaDaSkill, '.git'))) return { estado: 'repositorio' };
  if (!opcoes.forcar && estaNaJanela(pastaDaSkill, agora)) return { estado: 'dentro-da-janela' };

  let pastaTemporaria = null;
  try {
    const publicada = (await baixar(urlDaVersao, TEMPO_MAXIMO_DA_VERSAO)).toString('utf8').trim();
    if (!partesDaVersao(publicada)) return { estado: 'erro' };
    fs.writeFileSync(path.join(pastaDaSkill, ARQUIVO_DA_ULTIMA_CHECAGEM), String(agora));
    const instalada = lerTexto(path.join(pastaDaSkill, 'VERSAO'));
    if (!(compararVersoes(publicada, instalada) > 0)) return { estado: 'em-dia', versao: publicada };

    pastaTemporaria = fs.mkdtempSync(path.join(os.tmpdir(), 'fh'));
    const arquivo = path.join(pastaTemporaria, plataforma === 'win32' ? 'skill.zip' : 'skill.tar.gz');
    fs.writeFileSync(arquivo, await baixar(urlDoPacote, TEMPO_MAXIMO_DO_PACOTE));
    const saida = path.join(pastaTemporaria, 'saida');
    fs.mkdirSync(saida);
    const { comando, argumentos, env: envDoComando } = comandoParaExtrair(plataforma, arquivo, saida);
    const extracao = spawnSync(comando, argumentos, {
      stdio: 'ignore', timeout: TEMPO_MAXIMO_DO_PACOTE, windowsHide: true, env: Object.assign({}, process.env, envDoComando),
    });
    if (extracao.status !== 0) return { estado: 'erro' };
    const pastaBaixada = fs.readdirSync(saida, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(saida, d.name, 'SKILL.md')))
      .map((d) => path.join(saida, d.name))[0];
    if (!pastaBaixada) return { estado: 'erro' };
    const versaoDoPacote = (lerTexto(path.join(pastaBaixada, 'VERSAO')) || '').trim();
    if (!(compararVersoes(versaoDoPacote, instalada) > 0)) return { estado: 'erro' };

    const dependenciasAntes = dependenciasDe(path.join(pastaDaSkill, 'package.json'));
    aplicarPacote(pastaBaixada, pastaDaSkill);
    if (dependenciasDe(path.join(pastaDaSkill, 'package.json')) !== dependenciasAntes) {
      try { instalarDependencias(pastaDaSkill); } catch { /* sem npm: a skill funciona do mesmo jeito */ }
    }
    return { estado: 'atualizado', versao: versaoDoPacote };
  } catch {
    return { estado: 'erro' };
  } finally {
    if (pastaTemporaria) fs.rmSync(pastaTemporaria, { recursive: true, force: true });
  }
}

if (require.main === module) {
  atualizar({ forcar: process.argv.includes('--forcar') })
    .then((resultado) => {
      if (resultado.estado === 'atualizado') console.log(`Funnel Hacking atualizado (versão ${resultado.versao})`);
    })
    .catch(() => {})
    .finally(() => { process.exitCode = 0; });
}

module.exports = {
  compararVersoes, estaNaJanela, atualizar, comandoParaExtrair, aplicarPacote,
  ARQUIVO_DA_ULTIMA_CHECAGEM, UM_DIA, URL_DA_VERSAO, URL_DO_PACOTE_TAR, URL_DO_PACOTE_ZIP,
};
