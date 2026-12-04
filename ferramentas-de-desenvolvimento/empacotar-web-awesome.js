#!/usr/bin/env node
/*
 * SO PARA QUEM MANTEM A SKILL. Quem usa a skill nunca roda este programa:
 * o resultado dele ja vem pronto dentro de assets/quadro-infinito/.
 *
 * O que faz (PADRAO SEGURO: so o passo 1):
 *   1. Junta a Web Awesome (versao gratis, MIT) num JS e num CSS unicos, com o esbuild
 *      (mesmos argumentos que o montar.py do prototipo aprovado usava).
 *   Com --copiar-motor-do-prototipo (e --origem), tambem:
 *   2. Junta os icones do prototipo com os icones extras do conjunto de sistema da Web Awesome
 *      e salva em assets/quadro-infinito/icones/font-awesome-free.json.
 *   3. Copia motor, marcas, fontes e logo do prototipo aprovado para assets/quadro-infinito/.
 *      RECUSA (nada e copiado) se algum arquivo do motor/marcas do repositorio for mais novo que o do prototipo:
 *      as correcoes feitas aqui seriam apagadas.
 *
 * Como rodar:   node ferramentas-de-desenvolvimento/empacotar-web-awesome.js --node-modules <pasta>
 *               node ferramentas-de-desenvolvimento/empacotar-web-awesome.js --node-modules <pasta> --copiar-motor-do-prototipo --origem <pasta>
 * Caminhos SEMPRE informados (nenhum caminho de computador pessoal fica escrito aqui):
 *   --origem        pasta _prototipagem-do-painel-novo do prototipo aprovado (ou a variavel PASTA_PROTOTIPO)
 *   --node-modules  pasta com @awesome.me/webawesome e esbuild (ou a variavel PASTA_NODE_MODULES)
 */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');
const DESTINO = path.join(RAIZ, 'assets', 'quadro-infinito');
// valor de "--nome <valor>" na linha de comando (ou da variavel de ambiente); sem os dois: vazio
function argumento(nome, variavel) {
  const i = process.argv.indexOf(nome);
  const valor = i >= 0 ? process.argv[i + 1] : process.env[variavel];
  return valor && !valor.startsWith('--') ? path.resolve(valor) : '';
}
const PASTA_NODE_MODULES = argumento('--node-modules', 'PASTA_NODE_MODULES');
const PASTA_PROTOTIPO = argumento('--origem', 'PASTA_PROTOTIPO');
const PECAS = path.join(PASTA_PROTOTIPO, 'quadro-infinito-com-material-real', 'fontes-para-editar', 'pecas');
const MARCAS = path.join(PASTA_PROTOTIPO, 'anotacoes-a-mao');
const ENTRADA_JS = path.join(__dirname, 'entrada-web-awesome.js');
const ENTRADA_CSS = path.join(__dirname, 'estilo-web-awesome-entrada.css');

const ICONES_EXTRAS = ['chevron-down', 'chevron-up', 'chevron-left', 'chevron-right', 'angle-left', 'angle-right',
  'bars', 'clock', 'thumbtack', 'star', 'user', 'film', 'image', 'play', 'arrow-up', 'gauge'];
const FAMILIAS_NOVAS = ['Archivo', 'Covered By Your Grace', 'Architects Daughter', 'Nothing You Could Do'];

function ler(caminho) { return fs.readFileSync(caminho, 'utf8'); }
function garantirPasta(caminho) { fs.mkdirSync(caminho, { recursive: true }); }
function copiar(origem, destino) {
  if (!fs.existsSync(origem)) throw new Error('Arquivo de origem nao existe: ' + origem);
  garantirPasta(path.dirname(destino));
  fs.copyFileSync(origem, destino);
}

function esbuild(argumentos) {
  const programa = path.join(PASTA_NODE_MODULES, '.bin', process.platform === 'win32' ? 'esbuild.cmd' : 'esbuild');
  const resultado = spawnSync(programa, argumentos, {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    cwd: path.dirname(PASTA_NODE_MODULES),
    env: Object.assign({}, process.env, { NODE_PATH: PASTA_NODE_MODULES }),
  });
  if (resultado.status !== 0) throw new Error('esbuild falhou: ' + (resultado.stderr || resultado.error));
  return resultado.stdout;
}

function empacotarWebAwesome() {
  const js = esbuild([ENTRADA_JS, '--bundle', '--format=iife', '--minify', '--legal-comments=eof']).replace(/<\/script/g, '<\\/script');
  const css = esbuild([ENTRADA_CSS, '--bundle', '--minify', '--loader:.woff2=dataurl']);
  if (js.includes('@awesome.me/webawesome-pro') || css.includes('@awesome.me/webawesome-pro')) {
    throw new Error('A versao Pro da Web Awesome entrou no pacote. Abortado.');
  }
  garantirPasta(path.join(DESTINO, 'vendor'));
  fs.writeFileSync(path.join(DESTINO, 'vendor', 'web-awesome.min.js'), js);
  fs.writeFileSync(path.join(DESTINO, 'vendor', 'web-awesome.min.css'), css);
  copiar(path.join(PASTA_NODE_MODULES, '@awesome.me', 'webawesome', 'LICENSE.md'), path.join(DESTINO, 'vendor', 'LICENSE-web-awesome.txt'));
  return { js: js.length, css: css.length };
}

function juntarIcones() {
  const icones = JSON.parse(ler(path.join(PECAS, 'icones-font-awesome-free.json')));
  const pastaChunks = path.join(PASTA_NODE_MODULES, '@awesome.me', 'webawesome', 'dist', 'chunks');
  let sistema = '';
  for (const nome of fs.readdirSync(pastaChunks)) {
    const texto = ler(path.join(pastaChunks, nome));
    if (texto.includes('library.system.ts')) { sistema = texto; break; }
  }
  if (!sistema) throw new Error('Conjunto de icones de sistema da Web Awesome nao encontrado em ' + pastaChunks);
  const acrescentados = [];
  const ausentes = [];
  for (const nome of ICONES_EXTRAS) {
    if (icones[nome]) continue;
    const m = new RegExp('"?' + nome.replace(/[-]/g, '\\-') + '"?: `<svg[^>]*viewBox="0 0 (\\d+) (\\d+)"[^`]*?<path d="([^"]+)"').exec(sistema);
    if (m) { icones[nome] = [Number(m[1]), Number(m[2]), m[3]]; acrescentados.push(nome); } else { ausentes.push(nome); }
  }
  garantirPasta(path.join(DESTINO, 'icones'));
  fs.writeFileSync(path.join(DESTINO, 'icones', 'font-awesome-free.json'), JSON.stringify(icones));
  return { total: Object.keys(icones).length, acrescentados, ausentes };
}

const ARQUIVOS_DO_MOTOR = ['quadro.js', 'quadro.css', 'quadro-infinito.html', 'casos.js', 'casos.css', 'casos-hackeados.html'];
const ARQUIVOS_DAS_MARCAS = ['marcas-a-mao.js', 'marcas-a-mao.css', 'bibliotecas-das-marcas.js', 'peel.css', 'REGRAS-DAS-MARCAS.md'];

// Pares [origem no prototipo, destino no repositorio] em que o do repositorio e MAIS NOVO (foi corrigido aqui depois
// da ultima copia). Arquivo que falta no repositorio nao conta; origem que falta, sim (nao ha o que copiar por cima).
function motorDoRepositorioMaisNovo(pecas, marcas, destino) {
  const pares = [
    ...ARQUIVOS_DO_MOTOR.map((a) => [path.join(pecas, a), path.join(destino, 'motor', a)]),
    ...ARQUIVOS_DAS_MARCAS.map((a) => [path.join(marcas, a), path.join(destino, 'marcas', a)]),
  ];
  const quando = (c) => { try { return fs.statSync(c).mtimeMs; } catch (_) { return null; } };
  return pares.filter(([origem, alvo]) => {
    const doRepositorio = quando(alvo);
    if (doRepositorio === null) return false;
    const doPrototipo = quando(origem);
    return doPrototipo === null || doRepositorio > doPrototipo;
  });
}

function copiarMotorMarcasEFontes() {
  for (const a of ARQUIVOS_DO_MOTOR) {
    copiar(path.join(PECAS, a), path.join(DESTINO, 'motor', a));
  }
  for (const a of ARQUIVOS_DAS_MARCAS) {
    copiar(path.join(MARCAS, a), path.join(DESTINO, 'marcas', a));
  }
  copiar(path.join(PECAS, 'logo-hackers-do-marketing.png'), path.join(DESTINO, 'logo-hackers-do-marketing.png'));

  // Fontes: Work Sans e Oswald vem das pecas; as 4 familias novas vem de anotacoes-a-mao/fontes.css.
  copiar(path.join(PECAS, 'work-sans-latin.woff2'), path.join(DESTINO, 'fontes', 'work-sans-latin.woff2'));
  copiar(path.join(PECAS, 'Oswald-Regular.ttf'), path.join(DESTINO, 'fontes', 'oswald-regular.ttf'));
  let css = "@font-face{font-family:'Work Sans';font-style:normal;font-weight:400 800;font-display:block;src:url(work-sans-latin.woff2) format('woff2');}\n"
    + "@font-face{font-family:'Oswald';font-style:normal;font-weight:400 700;font-display:block;src:url(oswald-regular.ttf) format('truetype');}\n";
  const blocos = ler(path.join(MARCAS, 'fontes.css')).match(/@font-face \{[\s\S]*?\}/g) || [];
  for (const bloco of blocos) {
    const familia = /font-family: '([^']+)'/.exec(bloco)[1];
    if (!FAMILIAS_NOVAS.includes(familia)) continue;
    const arquivo = /url\(([^)]+)\)/.exec(bloco)[1];
    const nomeDoArquivo = path.basename(arquivo);
    copiar(path.join(MARCAS, arquivo), path.join(DESTINO, 'fontes', nomeDoArquivo));
    css += bloco.replace('font-display: swap', 'font-display: block').replace('url(' + arquivo + ')', 'url(' + nomeDoArquivo + ')') + '\n';
  }
  fs.writeFileSync(path.join(DESTINO, 'fontes', 'fontes.css'), css);
}

function main() {
  // padrao: so a Web Awesome. O motor do prototipo so e copiado com a bandeira explicita (e se nao apagar correcao).
  const copiarMotor = process.argv.includes('--copiar-motor-do-prototipo');
  const faltando = [];
  if (!PASTA_NODE_MODULES) faltando.push('--node-modules <pasta com @awesome.me/webawesome e esbuild>');
  if (copiarMotor && !PASTA_PROTOTIPO) faltando.push('--origem <pasta _prototipagem-do-painel-novo>');
  if (faltando.length) {
    console.error('Informe: ' + faltando.join(' e ') + '\nUso: node ferramentas-de-desenvolvimento/empacotar-web-awesome.js --node-modules <pasta> [--copiar-motor-do-prototipo --origem <pasta>]');
    process.exitCode = 2;
    return;
  }
  if (copiarMotor) {
    const maisNovos = motorDoRepositorioMaisNovo(PECAS, MARCAS, DESTINO);
    if (maisNovos.length) {
      console.error('⚠️  RECUSADO: estes arquivos do repositorio sao MAIS NOVOS que os do prototipo (ou faltam no prototipo).');
      console.error('    Copiar o motor do prototipo apagaria as correcoes feitas aqui. Nada foi copiado.');
      maisNovos.forEach(([origem, alvo]) => console.error(`    - ${path.relative(RAIZ, alvo)}  (origem: ${origem})`));
      console.error('    Leve as correcoes para o prototipo primeiro, ou rode sem --copiar-motor-do-prototipo (so a Web Awesome).');
      process.exitCode = 1;
      return;
    }
    copiarMotorMarcasEFontes();
  }
  const wa = empacotarWebAwesome();
  console.log('Web Awesome empacotada: JS', Math.round(wa.js / 1024), 'KB, CSS', Math.round(wa.css / 1024), 'KB');
  if (copiarMotor) {
    const ic = juntarIcones();
    console.log('Icones:', ic.total, '(acrescentados do conjunto de sistema:', ic.acrescentados.join(', ') || 'nenhum', ')');
    if (ic.ausentes.length) console.log('Aviso: nao existem no conjunto de sistema da Web Awesome 3.15 (o motor nao os usa):', ic.ausentes.join(', '));
  }
  console.log('Pacote em', DESTINO);
}

module.exports = { motorDoRepositorioMaisNovo, ARQUIVOS_DO_MOTOR, ARQUIVOS_DAS_MARCAS };

if (require.main === module) main();
