// Monta a tela CASOS-HACKEADOS.html: a lista de todos os casos de funnel hacking que estao na pasta raiz.
//
// O que faz:
//  1. LE (sem alterar nada e sem copiar midia) as pastas de caso: o _estado.md (alvo, nicho, datas do registro),
//     a ficha em quadro/ (caso.json e pontas.json), a contagem de prints, VSLs e videos, os quadros HTML que existem.
//  2. ESCONDE da lista toda pasta citada no pontas.json de algum caso (ela aparece dentro do quadro do caso-mae).
//  3. JUNTA o modelo (casos-hackeados.html + casos.css + casos.js) com a Web Awesome, as fontes, os icones, o logo
//     e o tema do quadro num HTML unico, que abre com dois cliques (sem internet, sem fetch).
//
// Uso: node scripts/quadro/montar-lista-de-casos.js <pasta-raiz-funnel-hacking>
const fs = require('node:fs');
const path = require('node:path');
const { lerFicha } = require('./ler-ficha');
const embutir = require('./embutir');
const { paraUrl } = require('./caminhos');
const { semIdsDeRastreioEmTudo } = require('../../assets/quadro-infinito/motor/adaptador.js');

const NOME_DA_LISTA = 'CASOS-HACKEADOS.html';
const PASTA_DOS_CASOS_FEITOS = 'Casos com Hacking Etico Feito';

// pastas da raiz que nao sao caso (ferramentas, dados gerados)
const PASTAS_QUE_NAO_SAO_CASO = new Set(['boards-auto', 'case-data', 'scripts', 'strategy-plans']);
const PREFIXO_DE_PASTA_QUE_NAO_E_CASO = 'prints-instagram-concorrentes';
// pastas de material bruto: um .html ali dentro e codigo de pagina salvo, nao um quadro
const PASTAS_BRUTAS = new Set([
  'codigo-das-paginas-salvo', 'html-bruto', 'respostas-brutas', '_bruto', 'arquivo-historico', 'html',
  'node_modules', 'cloaker', 'desbloqueio-playwright', 'comparacao-pagina-real', 'funil-infiltrado',
]);
const PROFUNDIDADE_MAXIMA_DE_QUADRO_ANTIGO = 2;

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const E_QUADRO_NOVO = /^QUADRO-INFINITO-.*\.html$/i;
const E_QUADRO_ANTIGO = /^(QUADRO|painel|mapa-visual).*\.html$/i;
const E_IMAGEM = /\.(png|jpe?g|webp)$/i;
const E_VIDEO = /\.mp4$/i;

// ---------------------------------------------------------------- leitura de pastas (so leitura)
function listar(pasta) {
  try {
    return fs.readdirSync(pasta, { withFileTypes: true }).sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0));
  } catch {
    return [];
  }
}

function lerTextoSeExistir(arquivo) {
  try {
    return fs.readFileSync(arquivo, 'utf8').replace(/^﻿/, '');
  } catch {
    return '';
  }
}

// Conta arquivos que combinam com `padrao` embaixo de `pasta`; `aceita(caminhoRelativo)` filtra pelo caminho.
function contarArquivos(pasta, padrao, aceita = () => true, partes = []) {
  let total = 0;
  for (const item of listar(pasta)) {
    if (item.name === 'node_modules') continue;
    const dentro = [...partes, item.name];
    if (item.isDirectory()) {
      total += contarArquivos(path.join(pasta, item.name), padrao, aceita, dentro);
    } else if (item.isFile() && padrao.test(item.name) && aceita(dentro.join('/'))) {
      total += 1;
    }
  }
  return total;
}

function existeComo(tipo, caminho) {
  try {
    const dados = fs.statSync(caminho);
    return tipo === 'pasta' ? dados.isDirectory() : dados.isFile();
  } catch {
    return false;
  }
}

// Identidade de uma pasta: o caminho real com as letras como estao no disco (realpath nativo), para que
// "../Fulano-Exemplo" e "fulano-exemplo" sejam a mesma pasta no Mac e no Windows, que nao diferenciam maiusculas.
// Pasta que nao existe: so o caminho resolvido.
function chaveDeCaminho(caminho) {
  const absoluto = path.resolve(caminho);
  try {
    return fs.realpathSync.native(absoluto);
  } catch {
    return absoluto;
  }
}

function limparAlvo(alvo) {
  let limpo = alvo.replace(/\s*\(.*?\)/g, '');
  limpo = limpo.split(/\s+[—-]\s+/)[0];
  return limpo.replace(/^[\s"]+|[\s"]+$/g, '');
}

function primeiraMaiuscula(texto) {
  return texto ? texto[0].toUpperCase() + texto.slice(1) : texto;
}

function textoOuVazio(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}


// ---------------------------------------------------------------- quais pastas sao caso
function pastasDeCaso(raiz) {
  const ids = [];
  for (const item of listar(raiz)) {
    if (!item.isDirectory() || /^[_.]/.test(item.name)) continue;
    if (PASTAS_QUE_NAO_SAO_CASO.has(item.name) || item.name.startsWith(PREFIXO_DE_PASTA_QUE_NAO_E_CASO)) continue;
    if (item.name === PASTA_DOS_CASOS_FEITOS) continue;
    const pasta = path.join(raiz, item.name);
    if (existeComo('arquivo', path.join(pasta, '_estado.md')) || existeComo('pasta', path.join(pasta, 'quadro'))) {
      ids.push(item.name);
    }
  }
  for (const item of listar(path.join(raiz, PASTA_DOS_CASOS_FEITOS))) {
    if (item.isDirectory() && !item.name.startsWith('.')) ids.push(`${PASTA_DOS_CASOS_FEITOS}/${item.name}`);
  }
  return ids;
}

// ---------------------------------------------------------------- quadros que existem na pasta do caso
function acharQuadroNovo(pasta) {
  const candidatos = listar(pasta).filter((i) => i.isFile() && E_QUADRO_NOVO.test(i.name));
  if (!candidatos.length) return null;
  const maisRecente = candidatos
    .map((i) => ({ nome: i.name, quando: fs.statSync(path.join(pasta, i.name)).mtimeMs }))
    .sort((x, y) => y.quando - x.quando || (x.nome < y.nome ? -1 : 1))[0];
  return maisRecente.nome;
}

function acharQuadrosAntigos(pasta, partes = [], nivel = 0) {
  const achados = [];
  const itens = listar(pasta);
  for (const item of itens) {
    if (item.isFile() && E_QUADRO_ANTIGO.test(item.name) && !E_QUADRO_NOVO.test(item.name)) achados.push([...partes, item.name]);
  }
  if (nivel < PROFUNDIDADE_MAXIMA_DE_QUADRO_ANTIGO) {
    for (const item of itens) {
      if (!item.isDirectory() || PASTAS_BRUTAS.has(item.name) || (nivel === 0 && item.name === 'quadro')) continue;
      achados.push(...acharQuadrosAntigos(path.join(pasta, item.name), [...partes, item.name], nivel + 1));
    }
  }
  return achados;
}

function rotuloDoQuadroAntigo(nomeDoArquivo) {
  const minusculo = nomeDoArquivo.toLowerCase();
  if (minusculo.startsWith('painel')) return 'painel antigo';
  if (minusculo.startsWith('mapa-visual')) return 'mapa visual antigo';
  return 'quadro antigo';
}

// ---------------------------------------------------------------- um caso
function lerCaso(raiz, id, listaDePontas) {
  const pasta = path.join(raiz, ...id.split('/'));
  const chave = id.split('/').pop();
  const estado = lerTextoSeExistir(path.join(pasta, '_estado.md'));
  const datas = [...estado.matchAll(/^\[(\d{4}-\d\d-\d\d)/gm)].map((m) => m[1]).sort();
  const alvo = estado.match(/^Alvo:[ \t]*(.+)$/m);
  const nicho = estado.match(/^Nicho:[ \t]*(.+)$/m);
  const identidade = (listaDePontas.ficha.caso && listaDePontas.ficha.caso.identidade) || {};

  const nome = textoOuVazio(identidade.pessoa) || textoOuVazio(identidade.nome)
    || (alvo ? limparAlvo(alvo[1]) : '') || primeiraMaiuscula(chave.replace(/-/g, ' '));
  const descricao = textoOuVazio(identidade.descricao) || textoOuVazio(identidade.nicho) || (nicho ? nicho[1].trim() : '');

  const caso = {
    id,
    nome,
    empresa: textoOuVazio(identidade.empresa),
    descricao: primeiraMaiuscula(descricao),
    inicio: datas[0] || '',
    atualizado: datas[datas.length - 1] || '',
    numeros: [],
    entradas: [],
    quadroNovo: false,
    mes: '',
  };
  caso.mes = caso.atualizado ? `${MESES[Number(caso.atualizado.slice(5, 7)) - 1]} de ${caso.atualizado.slice(0, 4)}` : 'sem data registrada';

  // numeros: contagem de arquivos salvos (nada inventado). O que o proprio painel gerou (quadro/) nao conta.
  const prints = contarArquivos(pasta, E_IMAGEM, (relativo) => !/^quadro\//.test(relativo) && /screenshot/i.test(relativo));
  const vsls = contarArquivos(path.join(pasta, 'vsls-capturados'), E_VIDEO);
  const videos = contarArquivos(path.join(pasta, 'criativos-anuncios'), E_VIDEO) + contarArquivos(path.join(pasta, 'anuncios'), E_VIDEO);
  const pontas = listaDePontas.quantas;
  for (const [valor, rotulo] of [
    [prints, 'prints'],
    [vsls, vsls === 1 ? 'VSL' : 'VSLs'],
    [videos, videos === 1 ? 'vídeo de anúncio' : 'vídeos de anúncio'],
    [pontas, pontas === 1 ? 'ponta dentro do quadro' : 'pontas dentro do quadro'],
  ]) {
    if (valor) caso.numeros.push([String(valor), rotulo]);
  }

  // entradas do menu "Entrar" (links relativos a raiz)
  const quadroNovo = acharQuadroNovo(pasta);
  if (quadroNovo) {
    caso.quadroNovo = true;
    caso.entradas.push({ rotulo: 'Abrir quadro', icone: 'layer-group', href: paraUrl([id, quadroNovo].join('/')) });
    caso.entradas.push({ separador: true });
  }
  for (const partes of acharQuadrosAntigos(pasta)) {
    caso.entradas.push({
      rotulo: `Abrir ${rotuloDoQuadroAntigo(partes[partes.length - 1])}`,
      icone: 'clock-rotate-left',
      href: paraUrl([id, ...partes].join('/')),
    });
  }
  const pastaDosFunis = path.join(pasta, 'objetivo-4-funis');
  const mapa = listar(pastaDosFunis).find((i) => i.isFile() && /^funil-.*\.md$/.test(i.name));
  if (mapa) {
    caso.entradas.push({ rotulo: 'Ler o mapa do funil (texto)', icone: 'file-lines', href: paraUrl([id, 'objetivo-4-funis', mapa.name].join('/')) });
  }
  caso.entradas.push({ rotulo: 'Abrir a pasta do caso', icone: 'folder-open', href: `${paraUrl(id)}/` });
  return caso;
}

// Cada caso le a ficha uma vez: o caso.json (nome, empresa, descricao) e o pontas.json (pastas citadas).
// Ficha quebrada nao derruba a lista: o que nao da para ler e ignorado (o conferidor avisa na hora de montar o quadro).
function lerFichaDaLista(raiz, id) {
  const pasta = path.join(raiz, ...id.split('/'));
  const { ficha } = lerFicha(pasta);
  const lista = ficha.pontas && Array.isArray(ficha.pontas.lista) ? ficha.pontas.lista : [];
  const citadas = [];
  for (const ponta of lista) {
    if (ponta && typeof ponta.pasta === 'string' && ponta.pasta.trim()) {
      citadas.push(chaveDeCaminho(path.resolve(pasta, ponta.pasta.trim().replace(/\\+/g, '/'))));
    }
  }
  return { ficha, quantas: lista.length, citadas, chaveDaPasta: chaveDeCaminho(pasta) };
}

// Tema do quadro (cores, botoes 3D, cabecalho, letra dos titulos, logo), tirado do proprio quadro.css do pacote:
// todo trecho entre os marcadores "/* == TEMA (lista de casos) == */" e "/* == FIM TEMA == */" (pode haver varios).
const MARCA_DO_TEMA = '/* == TEMA (lista de casos) == */';
const FIM_DO_TEMA = '/* == FIM TEMA == */';
function lerTemaDoQuadro(css = embutir.lerArquivoDoPacote('motor', 'quadro.css')) {
  const trechos = [];
  let de = 0;
  for (;;) {
    const inicio = css.indexOf(MARCA_DO_TEMA, de);
    if (inicio < 0) break;
    const fim = css.indexOf(FIM_DO_TEMA, inicio);
    if (fim < 0) throw new Error(`quadro.css do pacote: o marcador ${MARCA_DO_TEMA} não tem o ${FIM_DO_TEMA} correspondente.`);
    trechos.push(css.slice(inicio + MARCA_DO_TEMA.length, fim).trim());
    de = fim + FIM_DO_TEMA.length;
  }
  if (!trechos.length) throw new Error(`quadro.css do pacote não tem nenhum trecho marcado com ${MARCA_DO_TEMA} … ${FIM_DO_TEMA}.`);
  return trechos.join('\n');
}

function ordenar(casos) {
  const dataComoNumero = (c) => (c.atualizado ? Number(c.atualizado.replace(/-/g, '')) : 0);
  casos.sort((x, y) => (Number(y.quadroNovo) - Number(x.quadroNovo))
    || (dataComoNumero(y) - dataComoNumero(x))
    || x.nome.localeCompare(y.nome, 'pt-BR'));
}

// O caso "de" chega em "para" seguindo as citacoes do pontas.json? (usado para achar citacoes em roda)
function alcanca(citam, de, para) {
  const visitados = new Set();
  const fila = [...citam.get(de)];
  while (fila.length) {
    const atual = fila.pop();
    if (atual === para) return true;
    if (visitados.has(atual)) continue;
    visitados.add(atual);
    fila.push(...citam.get(atual));
  }
  return false;
}

// ---------------------------------------------------------------- quais casos existem e quais sao pontas
// Regra unica de "o que e caso" e "o que e ponta escondida": usada pela lista de casos e pela varredura da abertura
// da skill (casos-sem-quadro.js). So le; nao grava nada.
function descobrirCasos(raizAbsoluta) {
  const ids = pastasDeCaso(raizAbsoluta);
  const fichas = new Map(ids.map((id) => [id, lerFichaDaLista(raizAbsoluta, id)]));

  // pasta citada no pontas.json de OUTRO caso some da lista (aparece dentro do quadro do caso-mae)
  const idDaChave = new Map(ids.map((id) => [fichas.get(id).chaveDaPasta, id]));
  const citam = new Map(ids.map((id) => [id, new Set()])); // caso -> casos que ele cita no pontas.json
  const citadaPorOutro = new Set();
  for (const [id, lida] of fichas) {
    for (const citada of lida.citadas) {
      const alvo = idDaChave.get(citada);
      if (alvo === id) continue;
      if (alvo !== undefined) citam.get(id).add(alvo);
      citadaPorOutro.add(citada);
    }
  }
  // Casos que se citam em roda (A cita B e B cita A, ou uma roda maior) nao somem: esconder todos deixaria
  // a roda inteira fora da lista. Ficam visiveis e a lista avisa.
  const emRoda = ids.filter((id) => alcanca(citam, id, id));
  const avisos = [];
  if (emRoda.length) {
    avisos.push(`Estes casos citam uns aos outros no pontas.json e por isso continuam na lista: ${emRoda.sort().join(', ')}. Tire a citação que estiver sobrando.`);
  }
  const escondidas = ids
    .filter((id) => citadaPorOutro.has(fichas.get(id).chaveDaPasta) && !emRoda.includes(id))
    .sort();
  const visiveis = ids.filter((id) => !escondidas.includes(id));
  return { ids, fichas, escondidas, visiveis, avisos };
}

// ---------------------------------------------------------------- principal
function montarListaDeCasos(raiz) {
  const raizAbsoluta = path.resolve(raiz);
  const { fichas, escondidas, visiveis, avisos } = descobrirCasos(raizAbsoluta);

  const casos = visiveis.map((id) => lerCaso(raizAbsoluta, id, fichas.get(id)));
  ordenar(casos);

  const modelo = embutir.lerArquivoDoPacote('motor', 'casos-hackeados.html');
  const html = embutir.preencherModelo(modelo, {
    FONTES: embutir.cssDasFontes(),
    CSS_WEB_AWESOME: embutir.lerWebAwesomeCss(),
    CSS_TEMA: lerTemaDoQuadro(),
    CSS_CASOS: embutir.lerArquivoDoPacote('motor', 'casos.css'),
    CASOS: `const CASOS = ${embutir.jsonSeguroParaScript(semIdsDeRastreioEmTudo(casos))};\nconst GERADO_EM = ${embutir.jsonSeguroParaScript(embutir.formatarGeradoEm(new Date()))};`,
    LOGO_HACKERS: embutir.logoComoDataUrl(),
    ICONES: embutir.textoDosIcones(),
    JS_WEB_AWESOME: embutir.lerWebAwesomeJs(),
    JS_CASOS: embutir.lerArquivoDoPacote('motor', 'casos.js'),
  });

  const arquivo = path.join(raizAbsoluta, NOME_DA_LISTA);
  fs.writeFileSync(arquivo, html, 'utf8');
  return { arquivo, casos: casos.length, escondidas, avisos };
}

module.exports = {
  montarListaDeCasos, descobrirCasos, acharQuadroNovo, listar, NOME_DA_LISTA, PASTA_DOS_CASOS_FEITOS,
  E_QUADRO_NOVO, E_QUADRO_ANTIGO, PASTAS_BRUTAS, lerTemaDoQuadro,
};

if (require.main === module) {
  const raiz = process.argv[2];
  if (!raiz) {
    console.error('Uso: node scripts/quadro/montar-lista-de-casos.js <pasta-raiz-funnel-hacking>');
    process.exit(1);
  }
  const resultado = montarListaDeCasos(raiz);
  console.log(`pronto: ${resultado.arquivo} (${resultado.casos} casos; ${resultado.escondidas.length} escondidas por serem pontas)`);
  for (const aviso of resultado.avisos) console.warn(`aviso: ${aviso}`);
}
