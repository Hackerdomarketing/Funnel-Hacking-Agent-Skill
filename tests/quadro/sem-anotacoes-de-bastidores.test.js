// O repositorio e publico: o codigo e os documentos dizem O QUE fazem e POR QUE, nunca quem pediu, quando, nem
// como era antes (isso fica no historico do git). Este teste barra anotacoes de bastidores em tudo o que e publicado.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..', '..');
const ESTE_ARQUIVO = path.relative(RAIZ, __filename).split(path.sep).join('/');
const PASTAS_E_ARQUIVOS = ['SKILL.md', 'README.md', 'install.sh', 'install.ps1', 'package.json', '.gitignore', '.gitattributes',
  'references', 'scripts', 'assets/quadro-infinito', 'tests', 'ferramentas-de-desenvolvimento'];
// dados do caso de exemplo, bibliotecas de terceiros e arquivos gerados nao sao texto do projeto
const FORA = /(^|\/)(exemplo|fixtures|vendor|fontes|icones|node_modules)\/|\.min\.|bibliotecas-das-marcas\.js$/;
const TEXTO = /\.(md|js|css|html|sh|ps1|json)$|^\.git(ignore|attributes)$/;
const CODIGO = /\.(js|css|html|sh|ps1)$/;

function arquivosPublicados() {
  const andar = (relativo) => {
    const cheio = path.join(RAIZ, relativo);
    if (!fs.existsSync(cheio)) return [];
    if (fs.statSync(cheio).isFile()) return [relativo];
    return fs.readdirSync(cheio).flatMap((n) => andar(`${relativo}/${n}`));
  };
  return PASTAS_E_ARQUIVOS.flatMap(andar)
    .filter((f) => f !== ESTE_ARQUIVO && !FORA.test(f) && TEXTO.test(path.basename(f)));
}

const BASTIDORES = [
  [/dono do projeto|pedido do dono|escolha do dono|decis[aã]o do dono|o dono reprovou|aprovad[oa] pelo dono/i, 'cita quem pediu'],
  [/\bElon\b|\bJobs\b/, 'cita agente ou conselheiro interno'],
  [/\(teste\)|teste pedido/i, 'resto de experimento'],
];
// so em comentario de codigo: datas e "como era antes"
const COMENTARIO = /(\/\/|\/\*|^\s*\*|^\s*#|<!--)(.*)$/;
const SO_EM_COMENTARIO = [
  [/\b20\d\d-[01]\d-[0-3]\d\b/, 'data em comentario'],
  [/\bantes era\b|\bantes eram\b|\bcomo antes\b|\(era [^)]*\)|\bera [0-9]/i, 'conta como era antes'],
];

test('nenhum arquivo publicado tem anotacao de bastidores', () => {
  const arquivos = arquivosPublicados();
  assert.ok(arquivos.length > 40, `achei poucos arquivos (${arquivos.length})`);
  const achados = [];
  for (const arquivo of arquivos) {
    const linhas = fs.readFileSync(path.join(RAIZ, arquivo), 'utf8').split(/\r?\n/);
    linhas.forEach((linha, i) => {
      for (const [regra, motivo] of BASTIDORES) if (regra.test(linha)) achados.push(`${arquivo}:${i + 1} ${motivo}: ${linha.trim().slice(0, 90)}`);
      if (!CODIGO.test(arquivo)) return;
      const comentario = linha.match(COMENTARIO);
      if (!comentario) return;
      for (const [regra, motivo] of SO_EM_COMENTARIO) if (regra.test(comentario[2])) achados.push(`${arquivo}:${i + 1} ${motivo}: ${linha.trim().slice(0, 90)}`);
    });
  }
  assert.deepStrictEqual(achados, []);
});
