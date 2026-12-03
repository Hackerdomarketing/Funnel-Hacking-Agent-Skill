// Windows testado so por simulacao: nao ha maquina Windows aqui. Prova que (1) os enderecos do HTML saem iguais com
// caminhos escritos no estilo do Windows, (2) o codigo do montador nao usa nada que so existe no Mac, (3) abrir o
// quadro e os instaladores usam os programas certos do Windows.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { montarQuadro, comandoParaAbrir, enderecoDaLista } = require('../../scripts/quadro/montar-quadro');
const { paraUrl, nomeDoArquivoDoQuadro, caminhoRelativoPermitido, dentroDaPastaMae } = require('../../scripts/quadro/caminhos');

const RAIZ = path.join(__dirname, '..', '..');
const RAIZ_DO_EXEMPLO = path.join(RAIZ, 'assets', 'quadro-infinito', 'exemplo', 'funnel-hacking');
const NOME_DO_CASO = 'clinica-sorriso-exemplo';
const E_ARQUIVO_DA_PESQUISA = /^[^\\]+\/[^\\]+\.(png|jpe?g|webp|gif|mp4|webm|txt|md|json)$/i;

test('paraUrl: caminho do Windows (com "\\" e espaco) vira endereco com "/" e partes codificadas', () => {
  assert.strictEqual(paraUrl('x\\a b.png'), 'x/a%20b.png');
  assert.strictEqual(paraUrl('objetivo-4-funis\\screenshots\\a b#1.png'), 'objetivo-4-funis/screenshots/a%20b%231.png');
  assert.strictEqual(paraUrl('Casos com Hacking Etico Feito\\São João\\print 1.png'), 'Casos%20com%20Hacking%20Etico%20Feito/S%C3%A3o%20Jo%C3%A3o/print%201.png');
  assert.strictEqual(paraUrl('..\\pasta irma\\x.png'), '../pasta%20irma/x.png');
  // a parte do caminho que o Windows acrescenta (C:\Users\Aluno\funnel-hacking) nunca entra: so a parte relativa
  const relativo = path.win32.relative('C:\\Users\\Aluno\\funnel-hacking\\x', 'C:\\Users\\Aluno\\funnel-hacking\\x\\a b.png');
  assert.strictEqual(relativo, 'a b.png');
  assert.strictEqual(paraUrl(relativo), 'a%20b.png');
  assert.ok(!paraUrl('x\\a b.png').includes('\\'));
});

test('caminhos do Windows: nome do arquivo do quadro, caminho permitido e pasta-mae', () => {
  assert.strictEqual(nomeDoArquivoDoQuadro('C:\\Users\\Aluno\\funnel-hacking\\Clínica Sorriso'), 'QUADRO-INFINITO-CLINICA-SORRISO.html');
  assert.ok(caminhoRelativoPermitido('objetivo-4-funis\\screenshots\\a.png'));
  assert.ok(caminhoRelativoPermitido('..\\pasta-irma\\a.png'));
  assert.ok(!caminhoRelativoPermitido('..\\..\\a.png'));
  assert.ok(!caminhoRelativoPermitido('C:\\Users\\Aluno\\a.png'));
  assert.ok(!caminhoRelativoPermitido('\\\\servidor\\pasta\\a.png'));
  assert.ok(dentroDaPastaMae('/fh/caso', '/fh/outra/a.png'));
  assert.ok(!dentroDaPastaMae('/fh/caso', '/fora/a.png'));
  // de verdade com as regras do Windows (letra de disco, "\\", maiusculas/minusculas do disco)
  const w = path.win32;
  assert.ok(dentroDaPastaMae('C:\\Users\\Aluno\\funnel-hacking\\caso a', 'C:\\Users\\Aluno\\funnel-hacking\\outra pasta\\São.png', w));
  assert.ok(dentroDaPastaMae('C:\\fh\\caso', 'C:\\fh\\caso\\quadro\\a.png', w));
  assert.ok(!dentroDaPastaMae('C:\\fh\\caso', 'C:\\Users\\Aluno\\a.png', w));
  assert.ok(!dentroDaPastaMae('C:\\fh\\caso', 'D:\\fh\\outra\\a.png', w), 'outro disco do Windows esta fora da pasta-mae');
  assert.ok(!dentroDaPastaMae('C:\\fh\\caso', 'C:\\fh\\caso\\..\\..\\x.png', w));
});

test('Voltar e abrir no Windows: caminho do Windows sem barra invertida no HTML; explorer.exe com lista de argumentos', () => {
  assert.strictEqual(enderecoDaLista('C:\\Users\\Aluno\\funnel-hacking\\São João', 'C:\\Users\\Aluno\\funnel-hacking', path.win32), '../CASOS-HACKEADOS.html');
  assert.deepStrictEqual(comandoParaAbrir('C:\\Users\\Aluno\\a b\\Q.html', 'win32'), { comando: 'explorer.exe', argumentos: ['C:\\Users\\Aluno\\a b\\Q.html'] });
});

// Transforma, na copia do exemplo, todo caminho de arquivo da ficha para o jeito que o Windows escreve ("\").
function paraBarrasInvertidas(valor) {
  if (typeof valor === 'string') return E_ARQUIVO_DA_PESQUISA.test(valor) ? valor.replace(/\//g, '\\') : valor;
  if (Array.isArray(valor)) return valor.map(paraBarrasInvertidas);
  if (valor && typeof valor === 'object') return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, paraBarrasInvertidas(v)]));
  return valor;
}

function lerQuadroDoCaso(arquivo) {
  const html = fs.readFileSync(arquivo, 'utf8');
  const inicio = html.indexOf('const QUADRO_DO_CASO = ') + 'const QUADRO_DO_CASO = '.length;
  return JSON.parse(html.slice(inicio, html.indexOf(';</script>', inicio)));
}

test('ficha escrita com "\\" (estilo Windows), em pasta com espaco e acento, monta o mesmo quadro da ficha com "/"', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'windows-quadro-'));
  try {
    const montar = async (nomeDaRaiz, comBarraInvertida) => {
      const raiz = path.join(tmp, nomeDaRaiz);
      fs.cpSync(RAIZ_DO_EXEMPLO, raiz, { recursive: true });
      const pastaDoCaso = path.join(raiz, NOME_DO_CASO);
      if (comBarraInvertida) {
        const pastaDaFicha = path.join(pastaDoCaso, 'quadro');
        for (const nome of fs.readdirSync(pastaDaFicha).filter((n) => n.endsWith('.json'))) {
          const caminho = path.join(pastaDaFicha, nome);
          fs.writeFileSync(caminho, JSON.stringify(paraBarrasInvertidas(JSON.parse(fs.readFileSync(caminho, 'utf8')))));
        }
      }
      const resultado = await montarQuadro({ caso: pastaDoCaso });
      return { raiz, ...resultado };
    };
    const normal = await montar('com barras', false);
    const windows = await montar('Usuário Aluno', true);
    assert.deepStrictEqual(normal.erros, [], normal.erros.join('\n'));
    assert.deepStrictEqual(windows.erros, [], windows.erros.join('\n'));
    const a = lerQuadroDoCaso(normal.arquivo);
    const b = lerQuadroDoCaso(windows.arquivo);
    delete a.geradoEm; delete b.geradoEm;
    assert.deepStrictEqual(b, a, 'o quadro da ficha com "\\" tem de ser identico ao da ficha com "/"');
    const html = fs.readFileSync(windows.arquivo, 'utf8');
    assert.ok(!/"(arquivo|src)":"[^"]*\\\\/.test(html), 'sobrou "\\" num caminho de arquivo dentro do HTML');
    assert.ok(!html.includes(windows.raiz), 'o HTML nao pode guardar o caminho do computador');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// Pecas do montador: todo .js dentro de scripts/quadro, em qualquer subpasta, EXCETO dev/ (ferramentas so de quem mantem a skill).
function arquivosDoMontador(pasta = path.join(RAIZ, 'scripts', 'quadro')) {
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap((d) => {
    const cheio = path.join(pasta, d.name);
    if (d.isDirectory()) return d.name === 'dev' && pasta === path.join(RAIZ, 'scripts', 'quadro') ? [] : arquivosDoMontador(cheio);
    return d.name.endsWith('.js') ? [cheio] : [];
  });
}

test('o montador nao usa execSync, shell, sips, python nem caminho /Users/', () => {
  const arquivos = arquivosDoMontador();
  assert.ok(arquivos.length >= 8, 'achei poucos arquivos do montador');
  const proibidos = [/execSync\(/, /shell:\s*true/, /\bsips\b/, /python/i, /\/Users\//, /child_process['"]\)\.exec\b/, /\bexecFile(Sync)?\(/,/spawn(Sync)?\([^)]*['"`](sh|bash|cmd|powershell)['"`]/];
  for (const arquivo of arquivos) {
    const texto = fs.readFileSync(arquivo, 'utf8');
    for (const regra of proibidos) assert.ok(!regra.test(texto), `${path.basename(arquivo)} usa ${regra}`);
  }
});

test('o instalador do Windows copia o painel e usa so comandos do PowerShell e do npm', () => {
  const ps = fs.readFileSync(path.join(RAIZ, 'install.ps1'), 'utf8');
  for (const trecho of ['assets\\quadro-infinito', 'scripts\\quadro', 'Join-Path', 'Expand-Archive', 'npm install', 'playwright install chromium']) {
    assert.ok(ps.includes(trecho), `install.ps1 nao tem ${trecho}`);
  }
  assert.ok(!/\bpython\b|\bsips\b|\bbrew\b/i.test(ps.replace(/^\s*#.*$/gm, '')), 'install.ps1 chama programa so do Mac');
  assert.ok(!/\/Users\//.test(ps));
});
