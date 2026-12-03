#!/usr/bin/env node
// Confere a ficha de um caso ANTES de montar o quadro. Erro = o quadro nao e montado.
// Uso:  node scripts/quadro/conferir-ficha.js --caso <pasta-do-caso>
const fs = require('node:fs');
const path = require('node:path');
const { TERMINA_EM_ARQUIVO, CHAVES_DE_MIDIA, E_ENDERECO_DE_INTERNET } = require('./ler-ficha.js');
const { caminhoRelativoPermitido, dentroDaPastaMae } = require('./caminhos.js');

// As 20 respostas permitidas da ficha do produto (references/ficha-hackeando-o-produto.md da skill).
const CHAVES_DA_FICHA_DO_PRODUTO = [
  'concorrente', 'instagram', 'produto', 'paginaDeVendas', 'promessa', 'problema',
  'comoResolve', 'comoDemonstraMetodo', 'formatoDeEntrega', 'quantosBonus', 'bonus',
  'outrosMateriais', 'pontosFortes', 'pontosFracos', 'maiorVantagem', 'anunciosPrometem',
  'preco', 'garantia', 'provas', 'estrategiaDeVendas',
];

const MARCAS_NO_ITEM = ['circulo', 'elipse', 'risco', 'sublinhado', 'rasura'];
const ALVOS_PROIBIDOS_PARA_CIRCULO = /^(selo|titulo|menu|foto|video|miniatura)-/;
const TEXTO_QUE_SUGERE_FAZER = /\b(copi(e|ar|em)|modele|modelar|modelável|teste|use|ponha|faça|imite)\b/i;
const PROMESSA_QUEBRADA = /promessa quebrada/i;

// Titulos dos blocos: a nota nao pode repetir palavra deles.
const TITULOS = {
  numeros: 'O caso em números', escada: 'Escada de valor', funis: 'Os funis do caso',
  diagnostico: 'O que está quebrado', portas: 'Portas de entrada', cadencia: 'Cadência do funil pago',
  criativos: 'Criativos', vsls: 'VSLs baixadas', quem: 'Quem está por trás',
  escalados: 'Mais escalados no mesmo motor', prints: 'Quiz e páginas, tela por tela',
  eventos: 'Eventos e vendedores', concorrentes: 'Concorrentes',
};
const PALAVRAS_PEQUENAS = new Set(['caso', 'para', 'pelo', 'pela', 'mesmo', 'mesma', 'tela', 'está', 'quem', 'mais', 'funis', 'funil', 'números']);
const palavrasDe = texto => String(texto || '').toLowerCase().normalize('NFD')
  .replace(/[̀-ͯ]/g, '').replace(/\*/g, '').match(/[a-z0-9]{4,}/g) || [];

const ehObjeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const comoLista = v => (Array.isArray(v) ? v : []);
const temTexto = v => String(v === undefined || v === null ? '' : v).trim() !== '';

// Junta todos os "pedacos" onde pode haver lista de ids de etapa dentro de degraus (lista de listas ou lista simples).
function achatar(valor) {
  if (!Array.isArray(valor)) return valor === undefined || valor === null ? [] : [valor];
  return valor.flatMap(achatar);
}

// ---------- 1. IDs de etapa ----------
function conferirIds(ficha, erros) {
  const funil = ficha.funil || {};
  if (!Array.isArray(funil.etapas)) return; // sem funil.json, ninguem cita id que possa faltar
  const existentes = new Set(funil.etapas.map(e => e && e.id).filter(Boolean));
  const cobrar = (id, onde) => {
    if (typeof id !== 'string' || id === '') return;
    if (!existentes.has(id)) erros.push(`${onde}: a etapa ${id} não existe em funil.json (etapas[].id).`);
  };

  comoLista(funil.funis).forEach((f, i) => comoLista(f && f.etapas).forEach(id => cobrar(id, `funil.json: funis[${i}].etapas`)));
  comoLista(funil.caminhosDoLead).forEach((c, i) => comoLista(c && c.etapas).forEach(id => cobrar(id, `funil.json: caminhosDoLead[${i}].etapas`)));
  comoLista(funil.ligacoes).forEach((l, i) => {
    cobrar(l && l.de, `funil.json: ligacoes[${i}].de`);
    cobrar(l && l.para, `funil.json: ligacoes[${i}].para`);
  });
  if (ehObjeto(funil.quebrasTecnicas)) Object.keys(funil.quebrasTecnicas).forEach(id => cobrar(id, 'funil.json: quebrasTecnicas'));

  const escada = ficha.escada || {};
  comoLista(escada.escadas).forEach((e, i) => {
    achatar(e && e.degraus).forEach((degrau, j) => {
      comoLista(degrau && degrau.etapas).forEach(id => cobrar(id, `escada.json: escadas[${i}].degraus[${j}].etapas`));
    });
  });

  const produtos = ficha.produtos || {};
  comoLista(produtos.lista).forEach((p, i) => comoLista(p && p.etapas).forEach(id => cobrar(id, `produtos.json: lista[${i}].etapas`)));

  const vsls = ficha.vsls || {};
  if (ehObjeto(vsls.videoDaEtapa)) Object.keys(vsls.videoDaEtapa).forEach(id => cobrar(id, 'vsls.json: videoDaEtapa'));
}

// ---------- 2. Midia ----------
function caminhoParaConferir(valor) {
  if (typeof valor !== 'string' || valor.length > 400 || /[\r\n]/.test(valor)) return false;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(valor) || /^data:/i.test(valor)) return false;
  if (!TERMINA_EM_ARQUIVO.test(valor)) return false;
  // frase solta que termina em ".md"/".txt" (tem espaco e nenhuma barra) nao e caminho
  if (/\s/.test(valor) && !/[\\/]/.test(valor)) return false;
  return true;
}

function conferirUmCaminho(valor, onde, pastaDoCaso, erros, avisos, { permitePastaIrma = false, exigePasta = false, nomeDaBase = 'pasta do caso' } = {}) {
  const limpo = String(valor).replace(/\\+/g, '/');
  if (path.isAbsolute(limpo) || limpo.startsWith('/') || /^[a-z]:\//i.test(limpo)) {
    erros.push(`${onde}: o caminho "${valor}" é absoluto; use um caminho relativo à ${nomeDaBase} (o quadro precisa abrir em qualquer computador).`);
    return;
  }
  const segmentos = limpo.split('/');
  if (segmentos.includes('..') && !permitePastaIrma) {
    erros.push(`${onde}: o caminho "${valor}" sai da ${nomeDaBase} (".."). Só pontas.json (lista[].pasta) e as provas de produtos.json podem começar com "../".`);
    return;
  }
  const alvo = path.resolve(pastaDoCaso, ...segmentos);
  // pasta irma: um ".." so, no comeco, e o resultado continua dentro da pasta-mae do caso (a funnel-hacking/)
  if (permitePastaIrma && (!caminhoRelativoPermitido(limpo) || !dentroDaPastaMae(pastaDoCaso, alvo))) {
    erros.push(`${onde}: o caminho "${valor}" sobe demais ou volta no meio (".."). Pasta irmã é só "../<pasta>/...": um ".." no começo e nada mais.`);
    return;
  }
  if (!fs.existsSync(alvo)) {
    erros.push(`${onde}: ${exigePasta ? 'a pasta' : 'o arquivo'} "${valor}" não existe${exigePasta ? '' : ` na ${nomeDaBase}`}.`);
  } else if (!dentroDaPastaMae(pastaDoCaso, alvo)) {
    // atalho (link simbolico) que leva para fora da funnel-hacking/: o montador nao le nem embute
    erros.push(`${onde}: "${valor}" é um atalho que leva para fora da pasta funnel-hacking/. Aponte para o arquivo salvo dentro da pesquisa.`);
  } else if (exigePasta && !fs.statSync(alvo).isDirectory()) {
    erros.push(`${onde}: "${valor}" existe, mas não é uma pasta.`);
  }
}

// Mesma regra do motor (adaptador.js, caminhoDe): com "/" ou extensao e um caminho a partir da pasta do caso
// (poe a extensao padrao so se nao tiver); sem os dois e um nome curto dentro da pasta padrao.
const TEM_EXTENSAO = /\.[a-z0-9]{2,5}$/i;
function resolverMidiaCitada(arquivo, pastaPadrao, extensao) {
  const limpo = String(arquivo).replace(/\\+/g, '/');
  if (limpo.includes('/') || TEM_EXTENSAO.test(limpo)) return TEM_EXTENSAO.test(limpo) ? limpo : limpo + extensao;
  return pastaPadrao + limpo + extensao;
}

const CAMINHOS_PADRAO_ORIGINAIS = 'objetivo-4-funis/screenshots/';
// "fonte", "fonteDaFrase", "fonteDaNota"...: CITACAO de onde saiu o fato (pode citar varios arquivos com ";" ou texto
// livre), nao caminho de midia: nunca conferida como arquivo.
const EH_CITACAO = /^fonte/;
// ultima chave de um rotulo ("lista[0].prints[2]" -> "prints")
const chaveFinal = rotulo => { const m = /(?:^|\.)([^.[\]]+)(?:\[\d+\])*$/.exec(String(rotulo)); return m ? m[1] : ''; };

function conferirMidia(ficha, pastaDoCaso, erros, avisos) {
  const caminhosDoCaso = ehObjeto((ficha.caso || {}).caminhos) ? ficha.caso.caminhos : {};
  const pastaDosPrints = Object.prototype.hasOwnProperty.call(caminhosDoCaso, 'originais') ? caminhosDoCaso.originais : CAMINHOS_PADRAO_ORIGINAIS;
  // campos "arquivo" que o motor resolve (nome curto ou caminho sem extensao): conferidos a parte
  const CAMPOS_RESOLVIDOS = [
    { peca: 'anuncios', rotulo: /^criativos\[\d+\]\.arquivo$/, pasta: 'criativos-anuncios/', extensao: '.mp4' },
    { peca: 'vsls', rotulo: /^lista\[\d+\]\.arquivo$/, pasta: 'vsls-capturados/', extensao: '.mp4' },
    { peca: 'prints', rotulo: /^porGrupo\..*\[\d+\]\.arquivo$/, pasta: typeof pastaDosPrints === 'string' ? pastaDosPrints : CAMINHOS_PADRAO_ORIGINAIS, extensao: '.png' },
    // prints da etapa: mesma regra do motor (MIDIAS.print): nome curto = pasta dos prints + ".png"
    { peca: 'funil', rotulo: /^etapas\[\d+\]\.imagens\[\d+\]$/, pasta: typeof pastaDosPrints === 'string' ? pastaDosPrints : CAMINHOS_PADRAO_ORIGINAIS, extensao: '.png' },
  ];

  const percorrer = (valor, rotulo, arquivoJson, base, opcoes) => {
    if (typeof valor === 'string') {
      const onde = `${arquivoJson}.json: ${rotulo}`;
      // endereco da internet em campo de midia: o erro sai de conferirEnderecosDaInternet (aqui so nao confere como arquivo)
      if (CHAVES_DE_MIDIA.has(chaveFinal(rotulo)) && E_ENDERECO_DE_INTERNET.test(valor.trim())) return;
      const resolvido = CAMPOS_RESOLVIDOS.find(c => c.peca === arquivoJson && c.rotulo.test(rotulo));
      if (resolvido) {
        if (valor.trim() !== '') conferirUmCaminho(resolverMidiaCitada(valor, resolvido.pasta, resolvido.extensao), onde, base, erros, avisos, opcoes);
      } else if (caminhoParaConferir(valor)) {
        conferirUmCaminho(valor, onde, base, erros, avisos, opcoes);
      }
    } else if (Array.isArray(valor)) {
      valor.forEach((v, i) => percorrer(v, `${rotulo}[${i}]`, arquivoJson, base, opcoes));
    } else if (ehObjeto(valor)) {
      for (const [chave, v] of Object.entries(valor)) {
        if (EH_CITACAO.test(chave)) continue;
        percorrer(v, rotulo ? `${rotulo}.${chave}` : chave, arquivoJson, base, opcoes);
      }
    }
  };

  // Pasta da ponta (pode comecar com ../): so serve de base se existir e for pasta.
  const baseDaPonta = pasta => {
    if (typeof pasta !== 'string' || pasta.trim() === '') return null;
    const limpo = pasta.replace(/\\+/g, '/');
    if (path.isAbsolute(limpo) || limpo.startsWith('/') || /^[a-z]:\//i.test(limpo)) return null;
    if (!caminhoRelativoPermitido(limpo)) return null;
    const alvo = path.resolve(pastaDoCaso, ...limpo.split('/'));
    if (!dentroDaPastaMae(pastaDoCaso, alvo)) return null;
    try { return fs.statSync(alvo).isDirectory() ? alvo : null; } catch (_) { return null; }
  };

  for (const [peca, conteudo] of Object.entries(ficha)) {
    if (!ehObjeto(conteudo)) continue;
    if (peca === 'pontas') {
      comoLista(conteudo.lista).forEach((ponta, i) => {
        if (!ehObjeto(ponta)) return;
        const base = baseDaPonta(ponta.pasta);
        for (const [chave, v] of Object.entries(ponta)) {
          if (EH_CITACAO.test(chave)) continue;
          if (chave === 'pasta') {
            if (typeof v === 'string' && v.trim() !== '') {
              conferirUmCaminho(v, `pontas.json: lista[${i}].pasta`, pastaDoCaso, erros, avisos, { permitePastaIrma: true, exigePasta: true });
            }
          } else if (base) {
            // prints, mapa e estado da ponta sao relativos a PASTA DA PONTA (sem "..")
            percorrer(v, `lista[${i}].${chave}`, 'pontas', base, { nomeDaBase: 'pasta da ponta' });
          }
        }
      });
      for (const [chave, v] of Object.entries(conteudo)) if (chave !== 'lista') percorrer(v, chave, 'pontas', pastaDoCaso, {});
    } else {
      // produtos.json: a prova de um produto pode estar na pesquisa de OUTRA pasta (ex.: o video de depoimento salvo na
      // investigacao da empresa dona do funil): "../<outra-pasta>/..." e aceito, desde que o arquivo exista
      percorrer(conteudo, '', peca, pastaDoCaso, peca === 'produtos' ? { permitePastaIrma: true } : {});
    }
  }
}

// ---------- 2b. Endereco da internet em campo de midia (em qualquer peca, inclusive ponta sem pasta) ----------
// Link de texto (destino, url, link, endereco) continua permitido: so os campos de midia precisam do arquivo salvo.
function conferirEnderecosDaInternet(ficha, erros) {
  const percorrer = (valor, rotulo, arquivoJson, chave) => {
    if (typeof valor === 'string') {
      if (CHAVES_DE_MIDIA.has(chave) && E_ENDERECO_DE_INTERNET.test(valor.trim())) {
        erros.push(`${arquivoJson}.json: ${rotulo}: "${valor}" é um endereço da internet. O quadro abre sem internet: use o arquivo salvo pela pesquisa (caminho a partir da pasta do caso).`);
      }
    } else if (Array.isArray(valor)) {
      valor.forEach((v, i) => percorrer(v, `${rotulo}[${i}]`, arquivoJson, chave));
    } else if (ehObjeto(valor)) {
      for (const [k, v] of Object.entries(valor)) if (!EH_CITACAO.test(k)) percorrer(v, rotulo ? `${rotulo}.${k}` : k, arquivoJson, k);
    }
  };
  for (const [peca, conteudo] of Object.entries(ficha)) percorrer(conteudo, '', peca, '');
}

// ---------- 3. Textos proibidos fora das anotacoes ----------
function conferirPromessaQuebrada(ficha, erros) {
  const percorrer = (valor, rotulo, arquivoJson) => {
    if (typeof valor === 'string') {
      if (PROMESSA_QUEBRADA.test(valor)) erros.push(`${arquivoJson}.json: ${rotulo || 'texto'} usa "promessa quebrada". As quebras do funil são técnicas (página fora do ar, botão que não funciona), não de promessa.`);
    } else if (Array.isArray(valor)) {
      valor.forEach((v, i) => percorrer(v, `${rotulo}[${i}]`, arquivoJson));
    } else if (ehObjeto(valor)) {
      for (const [chave, v] of Object.entries(valor)) percorrer(v, rotulo ? `${rotulo}.${chave}` : chave, arquivoJson);
    }
  };
  for (const [peca, conteudo] of Object.entries(ficha)) percorrer(conteudo, '', peca);
}

// Regra do dono do projeto (2026-12-02): nunca guardar o NUMERO do pixel da Meta nem do container GTM.
const NUMERO_DE_GTM = /GTM-[A-Z0-9]{4,}/;
const NUMERO_DE_PIXEL_PERTO_DA_PALAVRA = /pixels?[\s\S]{0,24}?(?<!\d)\d{12,17}(?!\d)/i;
// o numero escrito ANTES da palavra ("1400595315390784 é o pixel da página")
const NUMERO_DE_PIXEL_ANTES_DA_PALAVRA = /(?<!\d)\d{12,17}(?!\d)[^\n]{0,40}?\bpixels?\b/i;
const NUMERO_DE_PIXEL_NO_FBQ = /fbq\(\s*['"]init['"]\s*,\s*['"]?\d+/i;
// campo cujo NOME fala de pixel/fbq/GTM ("pixelId", "idDoPixel", "gtm"): numero de 12 a 17 digitos ali e o numero proibido
const CHAVE_DE_RASTREIO = /pixel|fbq|gtm/i;
const NUMERO_DE_RASTREIO_SOZINHO = /(?<!\d)\d{12,17}(?!\d)/;
const AVISO_DO_NUMERO = 'é proibido guardar o número do pixel da Meta ou do GTM; escreva só "tem GTM: sim" / "tem pixel da Meta: sim"';

function conferirNumerosProibidos(ficha, erros) {
  const percorrer = (valor, rotulo, arquivoJson, chave) => {
    const onde = `${arquivoJson}.json (${rotulo || 'texto'})`;
    if (typeof valor === 'number') {
      if (CHAVE_DE_RASTREIO.test(chave) && NUMERO_DE_RASTREIO_SOZINHO.test(String(valor))) erros.push(`${onde}: tem o número do pixel da Meta — ${AVISO_DO_NUMERO}`);
    } else if (typeof valor === 'string') {
      if (NUMERO_DE_GTM.test(valor)) erros.push(`${onde}: tem o número do GTM — ${AVISO_DO_NUMERO}`);
      else if (NUMERO_DE_PIXEL_PERTO_DA_PALAVRA.test(valor) || NUMERO_DE_PIXEL_ANTES_DA_PALAVRA.test(valor) || NUMERO_DE_PIXEL_NO_FBQ.test(valor)
        || (CHAVE_DE_RASTREIO.test(chave) && NUMERO_DE_RASTREIO_SOZINHO.test(valor))) {
        erros.push(`${onde}: tem o número do pixel da Meta — ${AVISO_DO_NUMERO}`);
      }
    } else if (Array.isArray(valor)) {
      valor.forEach((v, i) => percorrer(v, `${rotulo}[${i}]`, arquivoJson, chave));
    } else if (ehObjeto(valor)) {
      for (const [k, v] of Object.entries(valor)) percorrer(v, rotulo ? `${rotulo}.${k}` : k, arquivoJson, k);
    }
  };
  for (const [peca, conteudo] of Object.entries(ficha)) percorrer(conteudo, '', peca, '');
}

// ---------- 3b. Valores que o quadro escreve direto na tela: ids de etapa simples e contagens que sao numeros ----------
const ID_DE_ETAPA = /^[A-Za-z0-9_-]+$/;
function conferirFormatos(ficha, erros) {
  comoLista((ficha.funil || {}).etapas).forEach((e, i) => {
    if (!ehObjeto(e) || e.id === undefined) return;
    if (typeof e.id !== 'string' || !ID_DE_ETAPA.test(e.id)) {
      erros.push(`funil.json: etapas[${i}].id "${e.id}" tem caractere não permitido. Use só letras, números, "-" e "_" (ex.: "CK01").`);
    }
  });
  const exigirNumero = (valor, onde) => {
    if (valor === undefined || valor === null) return;
    if (typeof valor !== 'number' || !Number.isFinite(valor)) erros.push(`${onde}: "${valor}" precisa ser um número (sem aspas).`);
  };
  const anuncios = ehObjeto(ficha.anuncios) ? ficha.anuncios : {};
  const resumo = ehObjeto(anuncios.resumo) ? anuncios.resumo : {};
  ['total', 'ativos', 'parados'].forEach(k => exigirNumero(resumo[k], `anuncios.json: resumo.${k}`));
  comoLista(resumo.textos).forEach((t, i) => { if (Array.isArray(t)) exigirNumero(t[0], `anuncios.json: resumo.textos[${i}][0]`); });
  comoLista(resumo.destinos).forEach((d, i) => { if (Array.isArray(d)) exigirNumero(d[1], `anuncios.json: resumo.destinos[${i}][1]`); });
  comoLista(anuncios.criativos).forEach((c, i) => {
    if (ehObjeto(c)) ['anuncios', 'ativos'].forEach(k => exigirNumero(c[k], `anuncios.json: criativos[${i}].${k}`));
  });
  const escalados = ehObjeto((ficha.concorrentes || {}).escalados) ? ficha.concorrentes.escalados : {};
  comoLista(escalados.lista).forEach((x, i) => {
    if (ehObjeto(x)) ['anuncios', 'ativos'].forEach(k => exigirNumero(x[k], `concorrentes.json: escalados.lista[${i}].${k}`));
  });
}

function conferirRespostasDosProdutos(ficha, erros) {
  comoLista((ficha.produtos || {}).lista).forEach((produto, i) => {
    if (!ehObjeto(produto) || !ehObjeto(produto.respostas)) return;
    for (const chave of Object.keys(produto.respostas)) {
      if (!CHAVES_DA_FICHA_DO_PRODUTO.includes(chave)) {
        erros.push(`produtos.json: lista[${i}].respostas tem a chave "${chave}", que não existe na ficha do produto. Chaves permitidas: ${CHAVES_DA_FICHA_DO_PRODUTO.join(', ')}.`);
      }
    }
  });
}

// ---------- 4. Trocas de nome ----------
function conferirTrocasDeNome(ficha, erros) {
  comoLista((ficha.funil || {}).trocasDeNome).forEach((troca, i) => {
    if (!ehObjeto(troca) || !temTexto(troca.explicacao)) {
      const nome = ehObjeto(troca) && troca.de ? ` ("${troca.de}")` : '';
      erros.push(`funil.json: trocasDeNome[${i}]${nome} não tem "explicacao". Todo jargão trocado precisa de uma explicação em linguagem simples.`);
    }
  });
}

// ---------- 5. Anotacoes a mao (regras de REGRAS-DAS-MARCAS.md) ----------
function conferirAnotacoes(ficha, erros, avisos) {
  const lista = comoLista((ficha.anotacoes || {}).lista).filter(ehObjeto);
  const porRegiao = {};
  const numeroDe = new Map(lista.map((a, i) => [a, i + 1]));
  lista.forEach(a => { (porRegiao[a.regiao] = porRegiao[a.regiao] || []).push(a); });
  const e = msg => erros.push(`anotacoes.json: ${msg}`);

  for (const [regiao, marcas] of Object.entries(porRegiao)) {
    const circulos = marcas.filter(m => m.tipo === 'circulo');
    if (circulos.length > 1) e(`bloco "${regiao}" tem ${circulos.length} círculos (anotações ${circulos.map(c => numeroDe.get(c)).join(', ')}). Só 1 por bloco: o achado nº 1.`);
    marcas.filter(m => m.tipo === 'elipse').forEach(m => e(`anotação ${numeroDe.get(m)}: a marca "elipse" é proibida neste projeto. Use o círculo vermelho liso (1 por bloco) ou nenhuma marca.`));
    for (const c of circulos) {
      if (!c.alvo) { e(`anotação ${numeroDe.get(c)}: círculo sem alvo (código do item).`); continue; }
      if (ALVOS_PROIBIDOS_PARA_CIRCULO.test(c.alvo)) e(`anotação ${numeroDe.get(c)}: círculo em "${c.alvo}". Selo, título, menu, foto ou vídeo não levam círculo.`);
      const notaDireta = marcas.find(m => m.tipo === 'nota' && m.alvo === c.alvo);
      const seta = marcas.find(m => /^seta/.test(String(m.tipo)) && (m.alvo === c.alvo || comoLista(m.alvos).includes(c.alvo)) && typeof m.de === 'string');
      const notaDaSeta = seta && marcas.find(m => m.tipo === 'nota' && m.id === seta.de);
      const nota = notaDireta || notaDaSeta;
      if (!nota) e(`anotação ${numeroDe.get(c)}: círculo em "${c.alvo}" sem nota explicando por quê. Ponha uma nota no mesmo item ou uma seta da nota até ele.`);
      else if (!temTexto(nota.fonte)) e(`anotação ${numeroDe.get(nota)}: a nota do círculo em "${c.alvo}" não tem "fonte" (de onde saiu o fato).`);
      const outras = marcas.filter(m => m !== c && MARCAS_NO_ITEM.includes(m.tipo) && m.alvo === c.alvo);
      if (outras.length) e(`anotação ${numeroDe.get(c)}: "${c.alvo}" tem círculo e também ${outras.map(o => o.tipo).join(', ')}. Uma marca só por item.`);
      if (/^degrau-/.test(c.alvo)) avisos.push(`anotacoes.json: anotação ${numeroDe.get(c)}: círculo no cartão inteiro "${c.alvo}". Prefira o nome ("nome-...") ou o preço ("preco-...").`);
    }
  }

  const todasAsNotas = lista.filter(a => a.tipo === 'nota');
  const conclusoes = todasAsNotas.filter(n => n.papel === 'conclusao');
  if (conclusoes.length > 1) e(`${conclusoes.length} conclusões finais (anotações ${conclusoes.map(c => numeroDe.get(c)).join(', ')}). Só UMA por painel.`);

  for (const n of todasAsNotas) {
    const ref = `anotação ${numeroDe.get(n)} ("${String(n.texto).slice(0, 36)}")`;
    if (n.copiar) e(`${ref}: tem o campo "copiar". O painel não sugere copiar nada: tire o campo.`);
    if (TEXTO_QUE_SUGERE_FAZER.test(String(n.texto))) e(`${ref}: o texto sugere o que fazer (copiar, modelar, testar...). A nota só aponta o fato.`);
    if (!['detalhe', 'conclusao'].includes(n.papel)) { e(`${ref}: sem papel. Toda nota é papel "detalhe" ou "conclusao".`); continue; }
    if (!temTexto(n.fonte)) e(`${ref}: sem fonte (de onde saiu o fato).`);
    if (n.papel === 'detalhe') {
      if (!['numero', 'contradicao', 'divisao'].includes(n.prova)) e(`${ref}: detalhe sem prova ("numero", "contradicao" ou "divisao").`);
      if (n.prova === 'numero' && !/\d/.test(String(n.texto))) e(`${ref}: prova "numero" mas o texto não traz número.`);
      const doTitulo = new Set(palavrasDe(TITULOS[n.regiao]).filter(w => !PALAVRAS_PEQUENAS.has(w)));
      const repetidas = palavrasDe(n.texto).filter(w => doTitulo.has(w));
      if (repetidas.length) e(`${ref}: repete o título do bloco ("${repetidas.join(', ')}"). A marca tem que acrescentar, não repetir.`);
    }
    if (n.papel === 'conclusao') {
      const apoios = comoLista(n.apoios).map(id => todasAsNotas.find(o => o.id === id));
      if (apoios.length < 2 || apoios.some(o => !o)) e(`${ref}: conclusão precisa de pelo menos 2 apoios que existam (ids de notas de detalhe).`);
      else if (apoios.some(o => o.papel !== 'detalhe')) e(`${ref}: os apoios da conclusão têm que ser detalhes.`);
    }
  }
}

function conferirFicha(ficha, pastaDoCaso) {
  const erros = [];
  const avisos = [];
  const f = ehObjeto(ficha) ? ficha : {};
  conferirIds(f, erros);
  conferirMidia(f, pastaDoCaso, erros, avisos);
  conferirEnderecosDaInternet(f, erros);
  conferirPromessaQuebrada(f, erros);
  conferirNumerosProibidos(f, erros);
  conferirFormatos(f, erros);
  conferirRespostasDosProdutos(f, erros);
  conferirTrocasDeNome(f, erros);
  conferirAnotacoes(f, erros, avisos);
  return { erros, avisos };
}

function principal(argumentos) {
  const indice = argumentos.indexOf('--caso');
  const pasta = indice >= 0 ? argumentos[indice + 1] : undefined;
  if (!pasta) {
    console.error('Uso: node scripts/quadro/conferir-ficha.js --caso <pasta-do-caso>');
    return 2;
  }
  const { lerFicha } = require('./ler-ficha.js');
  const pastaDoCaso = path.resolve(pasta);
  const { ficha, problemas } = lerFicha(pastaDoCaso);
  const { erros, avisos } = conferirFicha(ficha, pastaDoCaso);
  const todosOsErros = [...problemas, ...erros];
  avisos.forEach(a => console.log(`⚠️  ${a}`));
  if (todosOsErros.length) {
    todosOsErros.forEach(x => console.error(`❌ ${x}`));
    console.error(`\n${todosOsErros.length} problema(s) na ficha. O quadro não foi montado.`);
    return 1;
  }
  console.log('✅ Ficha conferida');
  return 0;
}

module.exports = { conferirFicha, CHAVES_DA_FICHA_DO_PRODUTO };

if (require.main === module) process.exit(principal(process.argv.slice(2)));
