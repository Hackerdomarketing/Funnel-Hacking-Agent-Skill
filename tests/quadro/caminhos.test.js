// Testa as pecas pequenas de caminho e de texto seguro usadas pelo montador do quadro.
const test = require('node:test');
const assert = require('node:assert');
const { caminhoRelativoPermitido, dentroDaPastaMae, paraUrl, nomeDoArquivoDoQuadro, textoSeguroParaScript } = require('../../scripts/quadro/caminhos');

test('paraUrl troca "\\" por "/" e codifica cada parte (espaco e acento)', () => {
  assert.strictEqual(
    paraUrl('Casos com Hacking Etico Feito\\x\\São.png'),
    'Casos%20com%20Hacking%20Etico%20Feito/x/S%C3%A3o.png',
  );
  assert.strictEqual(paraUrl('../a b/c#d.html'), '../a%20b/c%23d.html');
});

test('nomeDoArquivoDoQuadro usa o nome da pasta em maiusculas, sem acento e com "-"', () => {
  assert.strictEqual(nomeDoArquivoDoQuadro('/a/fulano-de-tal'), 'QUADRO-INFINITO-FULANO-DE-TAL.html');
  assert.strictEqual(nomeDoArquivoDoQuadro('C:\\casos\\lojinha - Maria Exemplo - Msl'.replace(/\\/g, '/')),
    'QUADRO-INFINITO-LOJINHA---MARIA-EXEMPLO---MSL.html');
  assert.strictEqual(nomeDoArquivoDoQuadro('/x/São João/'), 'QUADRO-INFINITO-SAO-JOAO.html');
});

test('textoSeguroParaScript nao deixa </script nem <!-- e continua sendo o mesmo JSON', () => {
  const original = '{"t":"</script><!--\u2028\u2029"}';
  const seguro = textoSeguroParaScript(original);
  assert.ok(!seguro.includes('</script'));
  assert.ok(!seguro.includes('<!--'));
  assert.ok(!seguro.includes('\u2028') && !seguro.includes('\u2029'));
  assert.deepStrictEqual(JSON.parse(seguro), JSON.parse(original));
});

test('pecas compartilhadas: um so escape de JSON, um de JS e um formato de data', () => {
  const embutir = require('../../scripts/quadro/embutir');
  const caminhos = require('../../scripts/quadro/caminhos');
  assert.strictEqual(embutir.jsonSeguroParaScript({ t: '</script>' }), caminhos.textoSeguroParaScript(JSON.stringify({ t: '</script>' })));
  const js = embutir.jsSeguroParaScript('a = "</script><!--"; b = "</SCRIPT"');
  assert.ok(!/<\/script/i.test(js) && !js.includes('<!--'));
  assert.strictEqual(embutir.formatarGeradoEm(new Date(2026, 11, 2, 9, 5)), '02/12/2026 09:05');
  assert.strictEqual(paraUrl('a//b/'), 'a/b');
});

test('caminhoRelativoPermitido: sem ".." ou com um so no comeco; dentroDaPastaMae barra o que sai da funnel-hacking', () => {
  for (const ok of ['a/b.png', '../irmao/x.png', '..\\irmao\\x.png', 'quadro/miniaturas/a.jpg']) assert.ok(caminhoRelativoPermitido(ok), ok);
  for (const ruim of ['../../x', 'a/../../x', '..\\..\\x', 'a/../b', '../a/../b', '/abs/x', 'C:\\x', 'c:/x', '', null]) assert.ok(!caminhoRelativoPermitido(ruim), String(ruim));
  assert.ok(dentroDaPastaMae('/fh/caso', '/fh/irmao/x.png'));
  assert.ok(dentroDaPastaMae('/fh/caso', '/fh/caso/x.png'));
  assert.ok(!dentroDaPastaMae('/fh/caso', '/outra/x.png'));
  assert.ok(!dentroDaPastaMae('/fh/caso', '/fh'));
});
