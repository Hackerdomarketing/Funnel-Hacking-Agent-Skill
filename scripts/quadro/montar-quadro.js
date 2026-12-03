#!/usr/bin/env node
// Monta o QUADRO INFINITO de um caso: le a ficha (<caso>/quadro/*.json), confere, mede as midias, gera as miniaturas,
// le os textos citados (transcricoes, mapas) e junta tudo num HTML unico <caso>/QUADRO-INFINITO-<ALVO>.html,
// que abre com dois cliques (file://), sem internet. No fim refaz a lista de todos os casos (CASOS-HACKEADOS.html).
// Uso:  node scripts/quadro/montar-quadro.js --caso <pasta-do-caso> [--raiz <pasta-da-lista>] [--abrir]
//   sem --raiz: caso dentro da pasta fixa "Funnel Hacking" (Documentos) -> a lista fica nela.
// Nunca altera as midias da pesquisa: so escreve <caso>/quadro/miniaturas/, o HTML do caso e a lista da raiz.
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { lerFicha } = require('./ler-ficha');
const { conferirFicha } = require('./conferir-ficha');
const { tamanhoDaImagem, duracaoDoVideo } = require('./medir-midias');
const { gerarMiniaturas } = require('./miniaturas');
const { montarListaDeCasos, NOME_DA_LISTA, PASTA_DOS_CASOS_FEITOS } = require('./montar-lista-de-casos');
const embutir = require('./embutir');
const { pathToFileURL } = require('node:url');
const { paraUrl, nomeDoArquivoDoQuadro, caminhoRelativoPermitido, dentroDaPastaMae, pastaDoFunnelHacking } = require('./caminhos');
const { adaptarFicha, nomeDaMiniatura, semIdsDeRastreio, semIdsDeRastreioEmTudo } = require('../../assets/quadro-infinito/motor/adaptador.js');

const PASTA_DAS_MINIATURAS = 'quadro/miniaturas/';
// segundo do video que vira miniatura (o mesmo do quadro aprovado): criativo 2 s, VSL 8 s (pula a abertura)
const SEGUNDO_DA_MINIATURA = { criativo: 2, vsl: 8 };
const E_IMAGEM = /\.(png|jpe?g|webp|gif|avif)$/i;
const E_VIDEO = /\.(mp4|webm|mov|m4v)$/i;
// Miniatura embutida de video sem quadro possivel: bloco escuro neutro com o simbolo de play (SVG em base64, porque o
// motor passa o endereco por encodeURI e um "%" ja codificado seria codificado de novo).
const SVG_DE_VIDEO_SEM_MINIATURA = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270">'
  + '<rect width="480" height="270" fill="#1c1c1e"/><circle cx="240" cy="135" r="44" fill="none" stroke="#8a8a8e" stroke-width="4"/>'
  + '<path d="M226 113 L264 135 L226 157 Z" fill="#8a8a8e"/></svg>';
const MINIATURA_DE_VIDEO_EMBUTIDA = `data:image/svg+xml;base64,${Buffer.from(SVG_DE_VIDEO_SEM_MINIATURA).toString('base64')}`;
const E_MIDIA = /\.(png|jpe?g|webp|gif|avif|svg|mp4|webm|mov|m4v)$/i;

const ehObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const comoLista = (v) => (Array.isArray(v) ? v : []);
const barras = (t) => String(t).replace(/\\+/g, '/');

// Caminho relativo da ficha (sempre com "/") -> arquivo no disco, a partir da pasta do caso.
// Mesma regra do conferidor: caminho fora da regra (".." no meio, "../../", absoluto) ou fora da pasta-mae do caso
// devolve null, e nada e lido, medido ou embutido dele.
function noDisco(pastaDoCaso, relativo) {
  if (!caminhoRelativoPermitido(relativo)) return null;
  const alvo = path.resolve(pastaDoCaso, ...barras(relativo).split('/').filter(Boolean));
  return dentroDaPastaMae(pastaDoCaso, alvo) ? alvo : null;
}
function eArquivo(caminho) {
  try { return fs.statSync(caminho).isFile(); } catch (_) { return false; }
}

// Pasta da ponta como o motor a usa (quadro.js, pastaDaPonta): "pasta/" sem barra repetida no fim.
function prefixoDaPonta(ponta) {
  return ponta && ponta.pasta ? `${String(ponta.pasta).replace(/\/+$/, '')}/` : '';
}

function cssSeguroParaStyle(codigo) {
  return String(codigo).replace(/<\/style/gi, '<\\/style');
}

// Copia da ficha para embutir: a pasta das pontas tambem com "/" (o ler-ficha so troca "\" em caminhos de arquivo),
// para o motor montar enderecos validos no file:// do Mac e do Windows.
function fichaParaEmbutir(ficha) {
  const copia = JSON.parse(JSON.stringify(ficha));
  if (ehObjeto(copia.pontas)) {
    comoLista(copia.pontas.lista).forEach((ponta) => {
      if (ehObjeto(ponta) && typeof ponta.pasta === 'string') ponta.pasta = barras(ponta.pasta);
    });
  }
  return copia;
}

// Toda midia que o quadro pode mostrar, ja resolvida pelo proprio adaptador (mesma regra do motor).
// Devolve { exibidas: [{ src, tipo, reserva }], citadas: Set de caminhos para medir }.
function midiasDoQuadro(ficha, adaptado) {
  const exibidas = new Map();
  const exibir = (src, tipo, reserva, segundo) => {
    // endereco da internet nunca e baixado nem embutido (o conferidor ja barra; aqui e a ultima porta)
    if (!src || exibidas.has(src) || /^[a-z][a-z0-9+.-]*:/i.test(src)) return;
    exibidas.set(src, { src, tipo, reserva: reserva || null, segundo });
  };
  const X = adaptado.MATERIAL_EXTRA;
  Object.values(X.prints).flat().forEach((p) => exibir(p.src, 'imagem'));
  comoLista(adaptado.DADOS.etapas).forEach((e) => comoLista(e && e.imagens).forEach((f) => {
    if (typeof f === 'string' && f.trim()) exibir(adaptado.MIDIAS.print(f).src, 'imagem');
  }));
  X.criativos.forEach((c) => {
    if (!c.midia) return;
    const imagem = typeof c.imagem === 'string' && c.imagem.trim() ? barras(c.imagem.trim()) : null;
    exibir(c.midia.src, c.midia.tipo, c.midia.tipo === 'video' && imagem && E_IMAGEM.test(imagem) ? imagem : null, SEGUNDO_DA_MINIATURA.criativo);
  });
  X.vsls.forEach((v) => exibir(v.midia.src, 'video', null, SEGUNDO_DA_MINIATURA.vsl));

  // tudo que tem cara de midia na ficha (pontas: a partir da pasta da ponta) tambem e medido
  const citadas = new Set([...exibidas.keys()]);
  const andar = (valor, prefixo) => {
    if (typeof valor === 'string') {
      const t = valor.trim();
      if (E_MIDIA.test(t) && !/^[a-z][a-z0-9+.-]*:/i.test(t) && !/[\r\n]/.test(t)) citadas.add(prefixo + barras(t));
    } else if (Array.isArray(valor)) valor.forEach((v) => andar(v, prefixo));
    else if (ehObjeto(valor)) Object.values(valor).forEach((v) => andar(v, prefixo));
  };
  for (const [peca, conteudo] of Object.entries(ficha)) {
    if (peca !== 'pontas') { andar(conteudo, ''); continue; }
    if (!ehObjeto(conteudo)) continue;
    for (const [chave, v] of Object.entries(conteudo)) {
      if (chave !== 'lista') andar(v, '');
    }
    comoLista(conteudo.lista).forEach((ponta) => {
      if (!ehObjeto(ponta)) return;
      for (const [chave, v] of Object.entries(ponta)) if (chave !== 'pasta') andar(v, prefixoDaPonta(ponta));
    });
  }
  return { exibidas: [...exibidas.values()], citadas };
}

function medir(pastaDoCaso, citadas) {
  const medidas = {};
  for (const relativo of citadas) {
    const arquivo = noDisco(pastaDoCaso, relativo);
    if (!eArquivo(arquivo)) continue;
    if (E_IMAGEM.test(relativo)) {
      const tamanho = tamanhoDaImagem(arquivo);
      if (tamanho) medidas[relativo] = tamanho;
    } else if (E_VIDEO.test(relativo)) {
      const segundos = duracaoDoVideo(arquivo);
      // milesimos (nao decimos): arredondar duas vezes mostrava 26:28 num video de 1587,456 s (o certo e 26:27)
      if (segundos != null) medidas[relativo] = Math.round(segundos * 1000) / 1000;
    }
  }
  return medidas;
}

// Gera as miniaturas que faltam em <caso>/quadro/miniaturas/<nomeDaMiniatura(src)>.
// Miniatura mais velha que o original e refeita num nome temporario e so troca a antiga se der certo.
// Miniatura que nao sai: imagem usa o proprio original; video usa a imagem do criativo, se houver, ou a miniatura
// embutida de video. Nunca um <img> apontando para .mp4.
async function prepararMiniaturas(pastaDoCaso, exibidas, caminhoPadrao) {
  const miniaturas = {};
  const usadas = new Set(); // nomes em quadro/miniaturas/ que este quadro usa (para a limpeza no fim)
  const itens = [];
  for (const midia of exibidas) {
    const origem = noDisco(pastaDoCaso, midia.src);
    if (!eArquivo(origem) || !(E_IMAGEM.test(midia.src) || E_VIDEO.test(midia.src))) {
      // original sumido ou extensao que nao vira miniatura: a miniatura antiga (se houver) fica guardada, nao e "sobra"
      usadas.add(nomeDaMiniatura(midia.src));
      continue;
    }
    const nome = nomeDaMiniatura(midia.src);
    const relativoDaMiniatura = PASTA_DAS_MINIATURAS + nome;
    const destino = noDisco(pastaDoCaso, relativoDaMiniatura);
    let gerarEm = destino;
    try {
      if (fs.statSync(destino).mtimeMs < fs.statSync(origem).mtimeMs) {
        gerarEm = noDisco(pastaDoCaso, `${PASTA_DAS_MINIATURAS}.refazendo-${process.pid}-${nome}`);
        fs.rmSync(gerarEm, { force: true });
      }
    } catch (_) { /* ainda nao existe */ }
    itens.push({ midia, origem, destino, gerarEm, relativoDaMiniatura, tipo: E_VIDEO.test(midia.src) ? 'video' : 'imagem' });
  }
  if (itens.some((i) => !fs.existsSync(i.gerarEm))) {
    fs.mkdirSync(noDisco(pastaDoCaso, PASTA_DAS_MINIATURAS), { recursive: true });
  }
  const resultado = await gerarMiniaturas(itens.map(({ origem, gerarEm, tipo, midia }) => Object.assign({ origem, destino: gerarEm, tipo }, midia.segundo != null ? { segundo: midia.segundo } : {})));
  for (const item of itens) {
    if (item.gerarEm !== item.destino) {
      // refeita: troca a antiga so agora; se falhou, a antiga continua valendo
      if (fs.existsSync(item.gerarEm)) {
        try { fs.renameSync(item.gerarEm, item.destino); } catch (_) { fs.rmSync(item.gerarEm, { force: true }); }
      }
    }
    const { midia } = item;
    if (fs.existsSync(item.destino)) {
      usadas.add(path.basename(item.destino));
      // o caso pode ter trocado caminhos.miniaturas: o mapa garante que o motor ache a miniatura gravada aqui
      if (caminhoPadrao !== PASTA_DAS_MINIATURAS) miniaturas[midia.src] = item.relativoDaMiniatura;
    } else if (item.tipo === 'imagem') {
      miniaturas[midia.src] = midia.src;
    } else if (midia.reserva && eArquivo(noDisco(pastaDoCaso, midia.reserva))) {
      miniaturas[midia.src] = midia.reserva;
    } else {
      miniaturas[midia.src] = MINIATURA_DE_VIDEO_EMBUTIDA;
    }
  }
  return { miniaturas, resultado, usadas };
}

// Depois de um quadro montado com sucesso: apaga de <caso>/quadro/miniaturas/ as miniaturas (.jpg/.png) que este quadro
// nao gerou nem usa (midia que saiu da ficha, nome antigo). So arquivos soltos dentro dessa pasta; nada fora dela.
// Nao limpa: caso com caminhos.miniaturas proprio (a pasta e do caso); "quadro" ou "quadro/miniaturas" que sejam atalho
// (link simbolico) ou cujo caminho real nao seja <caso real>/quadro/miniaturas (poderia ser a pasta de OUTRO caso).
// Arquivos ".refazendo-*" sao temporarios de outra montagem rodando ao mesmo tempo: nunca apagados aqui.
function limparMiniaturasSobrando(pastaDoCaso, usadas, caminhoDoCaso) {
  if (caminhoDoCaso !== PASTA_DAS_MINIATURAS) return [];
  const pastaDoQuadro = path.join(path.resolve(pastaDoCaso), 'quadro');
  const pasta = path.join(pastaDoQuadro, 'miniaturas');
  try {
    if (fs.lstatSync(pastaDoQuadro).isSymbolicLink() || fs.lstatSync(pasta).isSymbolicLink()) return [];
    if (fs.realpathSync.native(pasta) !== path.join(fs.realpathSync.native(pastaDoCaso), 'quadro', 'miniaturas')) return [];
  } catch (_) {
    return []; // a pasta nao existe (nada a limpar) ou nao da para conferir: nao mexe
  }
  let itens;
  try { itens = fs.readdirSync(pasta, { withFileTypes: true }); } catch (_) { return []; }
  const apagadas = [];
  for (const item of itens) {
    if (!item.isFile() || item.name.startsWith('.refazendo-') || !/\.(jpe?g|png)$/i.test(item.name) || usadas.has(item.name)) continue;
    try { fs.rmSync(path.join(pasta, item.name)); apagadas.push(item.name); } catch (_) { /* fica para a proxima */ }
  }
  return apagadas;
}

function lerTexto(arquivo) {
  return fs.readFileSync(arquivo, 'utf8').replace(/^﻿/, '');
}

// Textos que o motor pode pedir, com a mesma chave que ele procura (quadro.js: textoEmbutido).
function lerTextos(pastaDoCaso, adaptado, fichaEmbutida) {
  const textos = {};
  const guardar = (chave) => {
    if (typeof chave !== 'string' || !chave.trim() || chave in textos) return;
    const arquivo = noDisco(pastaDoCaso, chave);
    // regra 16a: o numero do pixel/GTM que a pesquisa salvou nunca entra no HTML (so o valor muda; a chave e o caminho)
    if (eArquivo(arquivo)) textos[chave] = semIdsDeRastreio(lerTexto(arquivo));
  };
  adaptado.MATERIAL_EXTRA.criativos.forEach((c) => guardar(c.transcricao));
  adaptado.MATERIAL_EXTRA.vsls.forEach((v) => guardar(v.transcricao));
  comoLista(ehObjeto(fichaEmbutida.pontas) ? fichaEmbutida.pontas.lista : []).forEach((ponta) => {
    if (!ehObjeto(ponta)) return;
    for (const campo of ['mapa', 'estado']) {
      if (typeof ponta[campo] === 'string' && ponta[campo].trim()) guardar(prefixoDaPonta(ponta) + ponta[campo]);
    }
  });
  return textos;
}

// Endereco do Voltar: a lista da raiz, a partir da pasta do caso (cada parte codificada). Em discos diferentes do
// Windows nao existe caminho relativo (path.relative devolve o absoluto): vira um endereco file:/// completo.
// "modulo" = path do sistema (os testes passam path.win32 / path.posix).
function enderecoDaLista(pastaDoCaso, pastaRaiz, modulo = path) {
  const lista = modulo.join(modulo.resolve(pastaRaiz), NOME_DA_LISTA);
  const relativo = modulo.relative(modulo.resolve(pastaDoCaso), lista);
  if (modulo.isAbsolute(relativo)) return pathToFileURL(lista, { windows: modulo === path.win32 }).href;
  return paraUrl(relativo);
}

function montarHtml(quadroDoCaso, enderecoDoVoltar) {
  const modelo = embutir.lerArquivoDoPacote('motor', 'quadro-infinito.html')
    .replace(/^[ \t]*<script src="dados\/[^"]*"><\/script>[ \t]*\r?\n/gm, '')
    .replace('href="CASOS-HACKEADOS.html"', `href="${enderecoDoVoltar}"`);
  const pacote = (...partes) => embutir.lerArquivoDoPacote(...partes);
  return embutir.preencherModelo(modelo, {
    FONTES: cssSeguroParaStyle(embutir.cssDasFontes()),
    CSS_WEB_AWESOME: cssSeguroParaStyle(embutir.lerWebAwesomeCss()),
    CSS_QUADRO: cssSeguroParaStyle([
      pacote('motor', 'quadro.css'), pacote('marcas', 'peel.css'), pacote('marcas', 'marcas-a-mao.css'),
    ].join('\n')),
    JS_WEB_AWESOME: embutir.lerWebAwesomeJs(),
    QUADRO_DO_CASO: `const QUADRO_DO_CASO = ${embutir.jsonSeguroParaScript(quadroDoCaso)};`,
    ICONES: embutir.textoDosIcones(),
    JS_QUADRO: embutir.jsSeguroParaScript([
      pacote('marcas', 'bibliotecas-das-marcas.js'), pacote('marcas', 'marcas-a-mao.js'),
      pacote('motor', 'adaptador.js'), pacote('motor', 'quadro.js'),
    ].join('\n;\n')),
    LOGO_HACKERS: embutir.logoComoDataUrl(),
  });
}

// Programa e argumentos para abrir o arquivo no navegador padrao de cada sistema (sempre lista, nunca texto de shell).
// No Windows: explorer.exe recebe o caminho direto (sem o cmd interpretar % ^ &); o codigo de saida dele e ignorado.
function comandoParaAbrir(arquivo, plataforma = process.platform) {
  if (plataforma === 'darwin') return { comando: 'open', argumentos: [arquivo] };
  if (plataforma === 'win32') return { comando: 'explorer.exe', argumentos: [arquivo] };
  return { comando: 'xdg-open', argumentos: [arquivo] };
}

function abrirNoNavegador(arquivo) {
  const { comando, argumentos } = comandoParaAbrir(arquivo);
  try {
    const processo = spawn(comando, argumentos, { detached: true, stdio: 'ignore', windowsHide: true });
    processo.on('error', () => {});
    processo.unref();
    return true;
  } catch (_) {
    return false;
  }
}

// Raiz da lista quando --raiz nao vem: se o caso mora dentro da pasta fixa "Funnel Hacking" (Documentos), e ela.
// Fora dela: a pasta acima do caso; se o caso mora em "Casos com Hacking Etico Feito/", uma acima dessa.
function raizPadrao(pastaDoCaso) {
  const fixa = pastaDoFunnelHacking({ criar: false });
  const real = (p) => { try { return fs.realpathSync.native(p); } catch (_) { return path.resolve(p); } };
  for (const [base, caso] of [[path.resolve(fixa), path.resolve(pastaDoCaso)], [real(fixa), real(pastaDoCaso)]]) {
    const relativo = path.relative(base, caso);
    if (relativo && !relativo.startsWith('..') && !path.isAbsolute(relativo)) return fixa;
  }
  const mae = path.dirname(pastaDoCaso);
  return path.basename(mae) === PASTA_DOS_CASOS_FEITOS ? path.dirname(mae) : mae;
}

// atualizarLista: false pula a refeita do CASOS-HACKEADOS.html (quem monta varios casos refaz a lista uma vez no fim).
async function montarQuadro({ caso, raiz, abrir = false, atualizarLista = true } = {}) {
  if (typeof caso !== 'string' || !caso.trim()) throw new Error('montarQuadro: informe a pasta do caso ({ caso })');
  const pastaDoCaso = path.resolve(caso);
  const pastaRaiz = path.resolve(raiz || raizPadrao(pastaDoCaso));
  const arquivo = path.join(pastaDoCaso, nomeDoArquivoDoQuadro(pastaDoCaso));

  // 1. ler e conferir: com erro, nada e escrito
  const { ficha, problemas } = lerFicha(pastaDoCaso);
  const conferencia = conferirFicha(ficha, pastaDoCaso);
  const erros = [...problemas, ...conferencia.erros];
  const avisos = [...conferencia.avisos];
  if (erros.length) return { arquivo, erros, avisos };

  // 2. resolver as midias como o motor resolve, medir e gerar as miniaturas
  const fichaEmbutida = fichaParaEmbutir(ficha);
  const adaptado = adaptarFicha({ ficha: fichaEmbutida });
  const { exibidas, citadas } = midiasDoQuadro(fichaEmbutida, adaptado);
  const medidas = medir(pastaDoCaso, citadas);
  const { miniaturas, resultado, usadas } = await prepararMiniaturas(pastaDoCaso, exibidas, adaptado.DADOS.caminhos.miniaturas);
  // o mapa do montador tambem pode apontar para dentro de quadro/miniaturas/ (ex.: um print que ja e miniatura)
  // e a propria ficha pode citar um arquivo dessa pasta (ex.: um print guardado como quadro/miniaturas/x.png num produto)
  [...Object.values(miniaturas), ...citadas].forEach((m) => {
    if (typeof m === 'string' && m.startsWith(PASTA_DAS_MINIATURAS)) usadas.add(path.posix.basename(m));
  });
  if (resultado.falhas.length) {
    avisos.push(`${resultado.falhas.length} miniatura(s) não puderam ser geradas${resultado.motivo ? ` (${resultado.motivo})` : ''}; o quadro usa o original ou a imagem do criativo.`);
  }

  // 3. textos citados (transcricoes, mapas e registros das pontas)
  const textos = lerTextos(pastaDoCaso, adaptado, fichaEmbutida);

  // 4. HTML unico
  const quadroDoCaso = { ficha: semIdsDeRastreioEmTudo(fichaEmbutida), medidas, textos, geradoEm: embutir.formatarGeradoEm(new Date()), miniaturas };
  fs.writeFileSync(arquivo, montarHtml(quadroDoCaso, enderecoDaLista(pastaDoCaso, pastaRaiz)), 'utf8');
  limparMiniaturasSobrando(pastaDoCaso, usadas, adaptado.DADOS.caminhos.miniaturas);

  // 5. lista de todos os casos (um problema nela nao desfaz o quadro ja montado)
  let lista = null;
  if (atualizarLista) {
    try {
      lista = montarListaDeCasos(pastaRaiz);
      avisos.push(...lista.avisos);
    } catch (erro) {
      avisos.push(`A lista de casos (${NOME_DA_LISTA}) não foi refeita: ${erro.message}`);
    }
  }

  if (abrir) abrirNoNavegador(arquivo);
  return { arquivo, erros: [], avisos, lista };
}

function lerArgumentos(argumentos) {
  const opcoes = { abrir: false };
  for (let i = 0; i < argumentos.length; i++) {
    const a = argumentos[i];
    if (a === '--caso') opcoes.caso = argumentos[++i];
    else if (a === '--raiz') opcoes.raiz = argumentos[++i];
    else if (a === '--abrir') opcoes.abrir = true;
  }
  return opcoes;
}

async function principal(argumentos) {
  const opcoes = lerArgumentos(argumentos);
  if (!opcoes.caso) {
    console.error('Uso: node scripts/quadro/montar-quadro.js --caso <pasta-do-caso> [--raiz <pasta>] [--abrir]');
    return 2;
  }
  const { arquivo, erros, avisos, lista } = await montarQuadro(opcoes);
  avisos.forEach((a) => console.log(`⚠️  ${a}`));
  if (erros.length) {
    erros.forEach((e) => console.error(`❌ ${e}`));
    console.error(`\n${erros.length} problema(s) na ficha. O quadro não foi montado.`);
    return 1;
  }
  console.log(`✅ Quadro montado: ${arquivo}`);
  if (lista) console.log(`✅ Lista de casos: ${lista.arquivo}`);
  return 0;
}

module.exports = { montarQuadro, comandoParaAbrir, enderecoDaLista, raizPadrao, limparMiniaturasSobrando, prepararMiniaturas };

if (require.main === module) {
  principal(process.argv.slice(2)).then((codigo) => { process.exitCode = codigo; }, (erro) => {
    console.error(`❌ ${erro && erro.stack ? erro.stack : erro}`);
    process.exitCode = 1;
  });
}
