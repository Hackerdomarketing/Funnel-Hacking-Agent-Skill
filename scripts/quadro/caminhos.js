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

module.exports = { paraUrl, nomeDoArquivoDoQuadro, textoSeguroParaScript, caminhoRelativoPermitido, dentroDaPastaMae };
