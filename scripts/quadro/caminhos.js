// Pecas pequenas do montador do quadro: caminho -> endereco de pagina, nome do arquivo do quadro, JSON seguro no <script>.
// Funcionam igual no Mac e no Windows (aceitam "/" e "\" como separador).

// Caminho relativo (com "/" ou "\") -> endereco para usar no HTML: cada parte codificada, partes unidas por "/".
// ".." e "." ficam como estao (encodeURIComponent nao mexe neles); pedacos vazios ("a//b", "/" no fim) somem.
function paraUrl(relativo) {
  return String(relativo).split(/[\\/]+/).filter((p) => p !== '').map(encodeURIComponent).join('/');
}

// Pasta do caso -> "QUADRO-INFINITO-<ALVO>.html": nome da pasta em maiusculas, sem acento, e o que nao for letra
// ou numero vira "-" (um "-" por caractere, como o nome que a pessoa ja ve na pasta).
function nomeDoArquivoDoQuadro(pastaDoCaso) {
  const partes = String(pastaDoCaso).split(/[\\/]+/).filter(Boolean);
  const pasta = partes.length ? partes[partes.length - 1] : 'CASO';
  const alvo = pasta.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '-');
  return `QUADRO-INFINITO-${alvo}.html`;
}

// Texto JSON pronto para ir dentro de <script>: "<" vira \u003c (nao fecha o script nem abre <!--) e os separadores
// U+2028/U+2029 sao escapados. Continua sendo o mesmo JSON (JSON.parse le igual).
function textoSeguroParaScript(json) {
  return String(json)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

// Caminho relativo da ficha que o quadro pode usar: sem "..", ou com UM ".." so, no comeco ("../pasta-irma/x.png":
// pasta irma do caso, dentro da mesma funnel-hacking/). "../../x", "a/../../x", "..\\..\\x" e caminho absoluto: nao.
function caminhoRelativoPermitido(relativo) {
  const limpo = String(relativo == null ? '' : relativo).replace(/\\+/g, '/');
  if (limpo === '' || limpo.startsWith('/') || /^[a-z]:\//i.test(limpo)) return false;
  const segmentos = limpo.split('/');
  const pontos = segmentos.filter((s) => s === '..').length;
  return pontos === 0 || (pontos === 1 && segmentos[0] === '..');
}

// O arquivo resolvido fica dentro da pasta-mae do caso (a funnel-hacking/)? Ultima barreira contra sair dela.
// Atalhos (links simbolicos) sao seguidos quando o alvo existe: um atalho dentro do caso que aponta para fora e recusado.
// O terceiro parametro existe so para o teste usar path.win32 (no Windows de verdade o padrao ja e esse).
function dentroDaPastaMae(pastaDoCaso, alvo, path = require('node:path')) {
  const nativo = path === require('node:path');
  // caminho real: o que existe e seguido ate o fim; o pedaco que ainda nao existe (ex.: a miniatura a gerar) e
  // pendurado no caminho real da parte que existe (no Mac, /var e /private/var sao a mesma pasta)
  const real = (caminho) => {
    const absoluto = path.resolve(caminho);
    if (!nativo) return absoluto;
    const fs = require('node:fs');
    const faltando = [];
    let atual = absoluto;
    for (;;) {
      try { return path.join(fs.realpathSync.native(atual), ...faltando); } catch (_) { /* ainda nao existe: sobe um */ }
      const acima = path.dirname(atual);
      if (acima === atual) return absoluto;
      faltando.unshift(path.basename(atual));
      atual = acima;
    }
  };
  const relativo = path.relative(real(path.dirname(path.resolve(pastaDoCaso))), real(alvo));
  return relativo !== '' && !relativo.startsWith('..') && !path.isAbsolute(relativo);
}

// ---------------------------------------------------------------- pasta fixa de toda a pesquisa
// Toda pesquisa e todos os paineis moram numa pasta so: Documentos + "Funnel Hacking" (no Mac o Finder mostra
// "Documentos"; no Windows e a pasta Documentos de verdade, que pode estar redirecionada para o OneDrive).
// A variavel FUNNEL_HACKING_PASTA troca essa pasta (testes e usuarios avancados).
const NOME_DA_PASTA = 'Funnel Hacking';
const CHAVE_DO_REGISTRO = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders';

function lerRegistroDeVerdade(programa, argumentos) {
  // sem shell: o programa e os argumentos vao direto, sem interpretacao
  const r = require('node:child_process').spawnSync(programa, argumentos, {
    encoding: 'utf8', windowsHide: true, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'],
  });
  if (r.error || r.status !== 0) throw r.error || new Error(`${programa} saiu com ${r.status}`);
  return r.stdout;
}

// "%USERPROFILE%\Docs" -> valor da variavel (sem diferenciar maiusculas, como no Windows). Variavel que nao existe: null.
function expandirVariaveis(texto, env) {
  let faltou = false;
  const chaves = Object.keys(env || {});
  const expandido = texto.replace(/%([^%]+)%/g, (_, nome) => {
    const chave = chaves.find((c) => c.toUpperCase() === nome.toUpperCase());
    if (chave === undefined || !env[chave]) { faltou = true; return ''; }
    return env[chave];
  });
  return faltou ? null : expandido;
}

// Pasta Documentos do usuario (caminho absoluto). Os parametros existem so para o teste simular outro sistema.
function pastaDeDocumentos({
  plataforma = process.platform, env = process.env, pastaPessoal, lerRegistro = lerRegistroDeVerdade,
  existe = (p) => { try { return require('node:fs').statSync(p).isDirectory(); } catch (_) { return false; } },
  path = require('node:path'),
} = {}) {
  const casa = pastaPessoal || require('node:os').homedir();
  if (plataforma === 'win32') {
    const perfil = expandirVariaveis('%USERPROFILE%', env) || casa;
    try {
      const saida = String(lerRegistro('reg', ['query', CHAVE_DO_REGISTRO, '/v', 'Personal']) || '');
      const achado = saida.match(/^\s*Personal\s+REG_(?:EXPAND_)?SZ\s+(.+?)\s*$/mi);
      if (achado) {
        const caminho = expandirVariaveis(achado[1], { USERPROFILE: perfil, ...env });
        if (caminho && path.isAbsolute(caminho)) return path.normalize(caminho);
      }
    } catch (_) { /* sem registro: plano B */ }
    const noOneDrive = path.join(perfil, 'OneDrive', 'Documents');
    if (existe(noOneDrive)) return noOneDrive;
    return path.join(perfil, 'Documents');
  }
  const documentos = path.join(casa, 'Documents');
  return existe(documentos) ? documentos : casa;
}

// Pasta fixa "Funnel Hacking" (caminho absoluto). criar: true (padrao) cria a pasta se faltar.
function pastaDoFunnelHacking(opcoes = {}) {
  const { env = process.env, criar = true, path = require('node:path') } = opcoes;
  const pasta = env.FUNNEL_HACKING_PASTA
    ? path.resolve(env.FUNNEL_HACKING_PASTA)
    : path.join(pastaDeDocumentos(opcoes), NOME_DA_PASTA);
  if (criar) require('node:fs').mkdirSync(pasta, { recursive: true });
  return pasta;
}

module.exports = {
  paraUrl, nomeDoArquivoDoQuadro, textoSeguroParaScript, caminhoRelativoPermitido, dentroDaPastaMae,
  pastaDeDocumentos, pastaDoFunnelHacking, NOME_DA_PASTA,
};
