/* =====================================================================
   ADAPTADOR — a ficha do caso vira as constantes que o motor (quadro.js) ja le
   Entrada: QUADRO_DO_CASO = { ficha, medidas, textos, geradoEm, miniaturas? }
     ficha      = os JSONs de <caso>/quadro/ (caso, funil, escada, anuncios, vsls, prints, produtos,
                  diagnostico, concorrentes, pontas, anotacoes), lidos pelo montador
     medidas    = { caminhoRelativo: [largura, altura] | segundos | { largura, altura, segundos } } (o montador mede)
     textos     = { caminhoRelativo: conteudo } (transcricoes e mapas, embutidos: nada de buscar arquivo)
     miniaturas = opcional { caminhoDaMidia: caminhoDaMiniatura } (o montador avisa a miniatura que usou)
   Saida: { DADOS, ROTEIRO, MATERIAL_EXTRA, FICHAS_DE_PRODUTO, PONTAS_DO_CASO, TEXTOS, MIDIAS }
   Puro (sem DOM): roda no navegador e no Node. Todos os caminhos sao relativos a pasta do caso.
   ===================================================================== */
'use strict';

/* Itens do dock (o unico menu do quadro): uma linha por regiao. "objetivo" liga o item a pesquisa que produziu a regiao. */
const MENU_PADRAO = [
  { grupo: 'Funil', regiao: 'funis', nome: 'Funil completo', icone: 'filter-circle-dollar', objetivo: '4' },
  { grupo: 'Funil', regiao: 'escada', nome: 'Escada de valor', icone: 'stairs', objetivo: '4' },
  { grupo: 'Funil', regiao: 'portas', nome: 'Portas de entrada', icone: 'lock-open', objetivo: '4' },
  { grupo: 'Funil', regiao: 'cadencia', nome: 'Cadência', icone: 'stopwatch', objetivo: '4' },
  { grupo: 'Funil', regiao: 'eventos', nome: 'Eventos e vendedores', icone: 'tower-broadcast', objetivo: '4' },
  { grupo: 'Funil', regiao: 'quem', nome: 'Quem está por trás', icone: 'user-secret', objetivo: '4' },
  { grupo: 'Material', regiao: 'criativos', nome: 'Anúncios', icone: 'bullseye', objetivo: '2' },
  { grupo: 'Material', regiao: 'vsls', nome: 'VSLs', icone: 'clapperboard', objetivo: '5' },
  { grupo: 'Material', regiao: 'prints', nome: 'Infiltração com prints', icone: 'person-through-window', objetivo: '7' },
  { grupo: 'Análise', regiao: 'diagnostico', nome: 'Diagnóstico', icone: 'bug', objetivo: '4' },
  { grupo: 'Análise', regiao: 'concorrentes', nome: 'Concorrentes', icone: 'crosshairs', objetivo: '3' },
  { grupo: 'Análise', regiao: 'escalados', nome: 'Mais escalados', icone: 'fire-flame-curved', objetivo: 'caso' },
  { grupo: 'Análise', regiao: 'pontas', nome: 'Pontas do caso', icone: 'spider', objetivo: 'caso' },
];

/* Mosaico (bento): cada linha lista os blocos lado a lado; um grupo entre colchetes vira uma coluna empilhada. */
const MOSAICO_PADRAO = [
  ['escada', ['quem', 'escalados']],
  ['funis'],
  ['diagnostico', 'portas', 'cadencia'],
  ['criativos', 'vsls'],
  ['prints', ['eventos', 'concorrentes'], 'pontas'],
  ['numeros'],
];

const CAMINHOS_PADRAO = { originais: 'objetivo-4-funis/screenshots/', miniaturas: 'quadro/miniaturas/' };
const TEM_EXTENSAO = /\.[a-z0-9]{2,5}$/i;

/* PROIBIDO guardar ou mostrar o NUMERO do pixel da Meta e do GTM (regra 16a da skill). Regra UNICA, usada pelo
   montador (antes de embutir transcricoes, mapas, registros e a ficha) e pelo motor (na hora de mostrar). */
function semIdsDeRastreio(t) {
  return String(t).replace(/GTM-[A-Z0-9]{4,}/g, 'GTM (nº omitido)')
    .replace(/(pixels?\b[^\d\n]{0,24})\d{12,17}((?:\s*(?:,|e)\s*\d{12,17})*)/gi, '$1(nº omitido)')
    /* o numero escrito ANTES da palavra ("1400595315390784 é o pixel") */
    .replace(/(?<!\d)\d{12,17}(?!\d)(?=[^\n]{0,40}?\bpixels?\b)/gi, '(nº omitido)')
    .replace(/(fbq\(\s*['"]init['"]\s*,\s*['"])\d{8,}/gi, '$1(nº omitido)');
}
/* campo cujo NOME fala de pixel/fbq/GTM ("pixelId", "gtm"): todo numero de 12 a 17 digitos nele e o numero proibido */
const CHAVE_DE_RASTREIO = /pixel|fbq|gtm/i;
function semNumeroDeRastreioNoCampo(v) {
  if (typeof v === 'number') return /^\d{12,17}$/.test(String(v)) ? '(nº omitido)' : v;
  if (typeof v === 'string') return semIdsDeRastreio(v).replace(/(?<!\d)\d{12,17}(?!\d)/g, '(nº omitido)');
  return semIdsDeRastreioEmTudo(v, true);
}
/* o mesmo em todos os VALORES de texto de um objeto (as chaves ficam: sao caminhos usados para achar o texto) */
function semIdsDeRastreioEmTudo(v, dentroDeCampoDeRastreio) {
  if (dentroDeCampoDeRastreio && (typeof v === 'string' || typeof v === 'number')) return semNumeroDeRastreioNoCampo(v);
  if (typeof v === 'string') return semIdsDeRastreio(v);
  if (Array.isArray(v)) return v.map(x => semIdsDeRastreioEmTudo(x, dentroDeCampoDeRastreio));
  if (v && typeof v === 'object') {
    const o = {};
    Object.keys(v).forEach(k => { o[k] = (dentroDeCampoDeRastreio || CHAVE_DE_RASTREIO.test(k)) ? semNumeroDeRastreioNoCampo(v[k]) : semIdsDeRastreioEmTudo(v[k]); });
    return o;
  }
  return v;
}
/* nome da pasta de uma ponta, para mostrar ("../outra-pasta" -> "outra-pasta/"): a ultima parte que nao e "." nem "..";
   sem pasta (ou so ".."): vazio */
function nomeDaPastaDaPonta(ponta) {
  const partes = String((ponta && ponta.pasta) || '').split(/[\\/]+/).filter(p => p && p !== '.' && p !== '..');
  return partes.length ? partes[partes.length - 1] + '/' : '';
}
/* nome do arquivo de miniatura de uma midia (o montador grava com este mesmo nome em quadro/miniaturas/).
   A extensao do original fica no nome ("a/x.png" -> "a--x--png.jpg"; "a/x.mp4" -> "a--x--mp4.jpg"): x.png e x.mp4 na
   mesma pasta nao disputam a mesma miniatura. */
function nomeDaMiniatura(caminho) {
  return String(caminho).replace(/\\/g, '/').replace(/\.([^./]+)$/, '--$1').split('/').filter(Boolean).join('--') + '.jpg';
}
/* nome curto de um arquivo de midia para legendas: so o nome, sem pasta e sem extensao
   ("objetivo-4-funis/screenshots/05-vsl-celular.png" -> "05-vsl-celular") */
function nomeCurtoDoArquivo(caminho) {
  const partes = String(caminho == null ? '' : caminho).replace(/\\/g, '/').split('/').filter(Boolean);
  return partes.length ? partes[partes.length - 1].replace(/\.[^.]+$/, '') : '';
}
/* como o print aparece na legenda: so o numero quando a pesquisa numerou os arquivos com 3 digitos
   ("004-quiz-capa" -> "004"); senao, o nome curto inteiro ("05-vsl-celular") */
function nomeDoPrint(caminho) {
  const nome = nomeCurtoDoArquivo(caminho), numero = /^(\d{3})-/.exec(nome);
  return numero ? numero[1] : nome;
}
const pareceCaminho = t => typeof t === 'string' && (t.includes('/') || TEM_EXTENSAO.test(t));
const copiar = v => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const objeto = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const lista = v => (Array.isArray(v) ? v : []);

/* medida de uma midia, em qualquer dos formatos aceitos -> { largura, altura, segundos } */
function lerMedida(m) {
  if (m == null) return null;
  if (typeof m === 'number') return { segundos: m };
  if (Array.isArray(m)) return Object.assign({ largura: m[0], altura: m[1] }, m[2] != null ? { segundos: m[2] } : {});
  if (typeof m === 'object') return Object.assign({}, m);
  return null;
}
/* troca de nome: na ficha e { de, para, modo?, explicacao } (o conferidor exige a explicacao); o motor aplica [de, para, modo] */
function trocaParaOMotor(t) {
  if (Array.isArray(t)) return t.length >= 2 ? t : null;
  if (!t || typeof t !== 'object' || typeof t.de !== 'string' || !t.de || typeof t.para !== 'string') return null;
  return t.modo ? [t.de, t.para, t.modo] : [t.de, t.para];
}
function textoDaDuracao(seg) { seg = Math.round(seg || 0); return Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0'); }

/* opcao ligada/desligada do quadro (dock so com nomes). Ordem: o endereco (#dock=) >
   a escolha guardada (so existe se a pessoa escolheu pelo endereco: '1' ou '0') > o caso.json > desligado.
   guardar = true so quando a escolha veio do endereco (o padrao do caso nunca e guardado). */
function escolherOpcao(daUrl, guardada, doCaso) {
  if (daUrl === true || daUrl === false) return { ligado: daUrl, guardar: true };
  if (guardada === '1' || guardada === '0') return { ligado: guardada === '1', guardar: false };
  return { ligado: doCaso === true, guardar: false };
}

/* ---------- ASCENSAO (regra do dono do projeto, 2026-12-03) ----------
   Uma ligacao de um funil para outro so e "Ascensao" quando sobe na escada de valor pelo PRECO (em reais):
     frontend -> backend, frontend -> highend, backend -> highend (uma SEGUNDA ascensao: o caminho pode ter duas pilulas)
     e produto MAIS CARO dentro do backend ou do highend ("Ascensão no backend" / "Ascensão no highend").
   Dentro do frontend, produto mais caro NAO e ascensao (e aumento de ticket); descendo ou mesmo preco: nunca. Quais niveis sobem "por dentro"
   (produto mais caro do mesmo nivel) fica em SOBE_DENTRO_DO_NIVEL (uma linha so).
   As fronteiras ficam so aqui (ajustaveis):
     frontend = de R$ 0 (gratis conta como frontend) ate menos de R$ 697   (pedido: R$ 7 a R$ 397)
     backend  = de R$ 697 ate menos de R$ 4.000                            (pedido: R$ 697 a R$ 2.997)
     highend  = R$ 4.000 ou mais
   Preco desconhecido (sem "R$", outra moeda, texto sem numero) = sem nivel = nunca ascensao (nao se adivinha). */
const FRONTEIRAS_DE_PRECO = { inicioDoBackend: 697, inicioDoHighend: 4000 };
const SOBE_DENTRO_DO_NIVEL = { frontend: false, backend: true, highend: true };
const ORDEM_DOS_NIVEIS = { frontend: 0, backend: 1, highend: 2 };
/* Preco CHEIO em reais, lido do texto como ele aparece na pagina/na ficha:
     "R$ 1.997" -> 1997; "12x de R$ 416,42 (R$ 4.997)" -> 4997 (o total entre parenteses depois da parcela);
     "R$ 1.997 à vista ou 12x de R$ 199" e "12x de R$ 199 ou R$ 1.997 à vista" -> 1997 (o primeiro valor que nao e parcela);
     "De R$ 997 por R$ 497" e "R$ 84 (de R$ 420, 80% de desconto)" -> o preco atual (valor depois de "de"/"original"/"total" e preco
     antigo, ancora ou soma, nunca o preco); "12x de R$ 29,70" (so a parcela) -> 356.4 (parcelas x valor);
     "Grátis" -> 0; "$497" -> null (outra moeda: sem nivel). */
function valorEmReais(preco) {
  if (typeof preco === 'number') return Number.isFinite(preco) && preco >= 0 ? preco : null;
  const texto = String(preco == null ? '' : preco);
  if (/^\s*(gr[aá]tis|gratuito|free)\b/i.test(texto)) return 0;
  const numeroEmReais = (milhares, centavos) => parseFloat(milhares.replace(/\./g, '') + (centavos ? '.' + centavos : ''));
  const valores = [];
  const procurarValores = /R\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/g;
  let encontrado;
  while ((encontrado = procurarValores.exec(texto)) !== null) {
    const textoAntes = texto.slice(0, encontrado.index);
    const parcelas = /(\d+)\s*x\s*(de\s*)?$/i.exec(textoAntes);
    valores.push({
      valor: numeroEmReais(encontrado[1], encontrado[2]),
      parcelas: parcelas ? parseInt(parcelas[1], 10) : null,
      entreParenteses: /\(\s*$/.test(textoAntes),
      precoAntigoOuSoma: !parcelas && /(?<!cerca\s+|perto\s+)\b(de|original(\s+declarado)?|total|soma)\s*:?\s*["“]?\s*$/i.test(textoAntes),
    });
  }
  if (!valores.length) return null;
  const totalDepoisDaParcela = valores.find((item, posicao) => item.entreParenteses && !item.parcelas && posicao > 0 && valores[posicao - 1].parcelas);
  if (totalDepoisDaParcela) return totalDepoisDaParcela.valor;
  const precoAtual = valores.find(item => !item.parcelas && !item.precoAntigoOuSoma);
  if (precoAtual) return precoAtual.valor;
  const soParcelado = valores.find(item => item.parcelas);
  if (soParcelado) return Math.round(soParcelado.valor * soParcelado.parcelas * 100) / 100;
  return valores[0].valor;
}
function faixaDoPreco(preco) {
  const valor = valorEmReais(preco);
  if (valor === null) return null;
  if (valor >= FRONTEIRAS_DE_PRECO.inicioDoHighend) return 'highend';
  if (valor >= FRONTEIRAS_DE_PRECO.inicioDoBackend) return 'backend';
  return 'frontend';
}
/* Que ascensao e: "backend" / "highend" (subiu de nivel), "dentro-do-highend" (highend mais caro) ou null (nao e).
   origem = o preco do que o lead ja comprou/esta comprando; destino = o preco do produto do funil de chegada. */
function nivelDaAscensao(precoDaOrigem, precoDoDestino) {
  const nivelDaOrigem = faixaDoPreco(precoDaOrigem), nivelDoDestino = faixaDoPreco(precoDoDestino);
  if (!nivelDaOrigem || !nivelDoDestino) return null;
  if (ORDEM_DOS_NIVEIS[nivelDoDestino] > ORDEM_DOS_NIVEIS[nivelDaOrigem]) return nivelDoDestino;
  if (nivelDaOrigem === nivelDoDestino && SOBE_DENTRO_DO_NIVEL[nivelDoDestino] && valorEmReais(precoDoDestino) > valorEmReais(precoDaOrigem)) return 'dentro-do-' + nivelDoDestino;
  return null;
}
function ehAscensao(precoDaOrigem, precoDoDestino) { return nivelDaAscensao(precoDaOrigem, precoDoDestino) !== null; }
/* texto da pilula: "Ascensão para o backend" / "Ascensão para o highend" / "Ascensão no highend" */
function textoDaAscensao(nivel) {
  if (!nivel) return '';
  const subidaDentroDoNivel = /^dentro-do-(.+)$/.exec(nivel);
  return subidaDentroDoNivel ? `Ascensão no ${subidaDentroDoNivel[1]}` : `Ascensão para o ${nivel}`;
}

function adaptarFicha(quadro) {
  const Q = objeto(quadro);
  const ficha = copiar(objeto(Q.ficha));
  const medidas = objeto(Q.medidas), miniaturasDoMontador = objeto(Q.miniaturas);
  const caso = objeto(ficha.caso), funil = objeto(ficha.funil), escada = objeto(ficha.escada), anuncios = objeto(ficha.anuncios);
  const vsls = objeto(ficha.vsls), prints = objeto(ficha.prints), produtos = objeto(ficha.produtos), diagnostico = objeto(ficha.diagnostico);
  const concorrentes = objeto(ficha.concorrentes), pontas = objeto(ficha.pontas), anotacoes = objeto(ficha.anotacoes);

  const caminhos = Object.assign({}, CAMINHOS_PADRAO, objeto(caso.caminhos));
  const miniaturaDe = src => miniaturasDoMontador[src] || caminhos.miniaturas + nomeDaMiniatura(src);
  /* midia citada pelo nome curto (como nos dados antigos) ou pelo caminho inteiro a partir da pasta do caso */
  /* a barra do Windows vira "/" ANTES de decidir: "criativos-anuncios\video-01" e caminho, nao nome curto */
  const caminhoDe = (arquivo, pasta, extensao) => {
    const limpo = String(arquivo == null ? '' : arquivo).replace(/\\+/g, '/');
    return pareceCaminho(limpo) ? (TEM_EXTENSAO.test(limpo) ? limpo : limpo + extensao) : pasta + limpo + extensao;
  };
  const semExtensao = t => String(t).replace(/\.[^./]+$/, '');

  const MIDIAS = {
    print(arquivo) {
      const src = caminhoDe(arquivo, caminhos.originais, '.png');
      const m = lerMedida(medidas[src]) || lerMedida(medidas[arquivo]);
      return { src, mini: miniaturaDe(src), tamanho: m && m.largura && m.altura ? [m.largura, m.altura] : null };
    },
    miniatura: miniaturaDe,
  };

  const porGrupo = {};
  Object.entries(objeto(prints.porGrupo)).forEach(([chave, itens]) => {
    porGrupo[chave] = lista(itens).map(p => {
      const r = MIDIAS.print(p.arquivo);
      return Object.assign({}, p, { src: r.src, mini: r.mini }, r.tamanho ? { tamanho: r.tamanho } : (p.tamanho ? { tamanho: p.tamanho } : {}));
    });
  });

  const criativos = lista(anuncios.criativos).map(c => {
    const video = !!c.arquivo;
    const src = video ? caminhoDe(c.arquivo, 'criativos-anuncios/', '.mp4') : (c.imagem || null);
    const m = (src && lerMedida(medidas[src])) || {};
    /* sem video e sem imagem: o criativo fica so com o texto (nenhum caminho inventado) */
    const midia = src ? { tipo: video ? 'video' : 'imagem', src, mini: miniaturaDe(src) } : null;
    return Object.assign({}, c, {
      video: Object.assign({ segundos: 0 }, objeto(c.video), m),
      anuncios: c.anuncios != null ? c.anuncios : (c.ativos || 0),
      ativos: c.ativos || 0,
      /* a pesquisa contou os anuncios deste criativo? sem contagem o quadro nao pode dizer "no ar" nem "parado" */
      contagemVista: c.anuncios != null || c.ativos != null,
      gancho: c.gancho || '',
      midia,
      /* criativo sem midia guardada (video apagado, nunca baixado): o cartao compacto mostra os dados salvos
         e o aviso "vídeo não guardado". "tipo" diz o que era ("video" ou "imagem"); "duracao" vem como texto da pesquisa. */
      tipoSemMidia: midia ? '' : (c.tipo === 'imagem' ? 'imagem' : c.tipo === 'video' || c.duracao ? 'video' : ''),
      duracaoTexto: typeof c.duracao === 'string' ? c.duracao : '',
      pagina: c.pagina || '',
      transcricao: c.transcricao || (video ? semExtensao(src) + '.txt' : ''),
    });
  });

  const listaDeVsls = lista(vsls.lista).map(v => {
    const src = caminhoDe(v.arquivo, 'vsls-capturados/', '.mp4');
    const m = lerMedida(medidas[src]) || {};
    const video = Object.assign({}, objeto(v.video), m);
    return Object.assign({}, v, {
      rotulo: v.rotulo || '',
      duracao: v.duracao || (video.segundos ? textoDaDuracao(video.segundos) : ''),
      video,
      midia: { tipo: 'video', src, mini: miniaturaDe(src) },
      transcricao: v.transcricao || semExtensao(src) + '.txt',
    });
  });

  const DADOS = {
    identidade: objeto(caso.identidade),
    caminhos,
    faixas: objeto(funil.faixas),
    escadas: lista(funil.caminhosDoLead),
    etapas: lista(funil.etapas),
    ligacoes: lista(funil.ligacoes),
  };
  const ROTEIRO = {
    pastaDoCaso: '',
    titulo: caso.titulo || [objeto(caso.identidade).pessoa, objeto(caso.identidade).empresa].filter(Boolean).join(' · '),
    subtitulo: caso.subtitulo || '',
    funis: lista(funil.funis),
    escadaDeValor: lista(escada.escadas),
    quebrasTecnicas: objeto(funil.quebrasTecnicas),
    anotacoes: lista(anotacoes.lista),
    videoDaEtapa: objeto(vsls.videoDaEtapa),
    marcaDaVsl: objeto(vsls.marcaDaVsl),
    vslDuplicada: objeto(vsls.duplicadas),
    etapaDaPorta: objeto(funil.etapaDaPorta),
    gruposDePrints: lista(prints.grupos),
    trocasDeNome: lista(funil.trocasDeNome).map(trocaParaOMotor).filter(Boolean),
    /* itens do dock (o unico menu); regiao sem dados some sozinha. caso.json "rotulos.menu" troca o nome completo
       de um item (o do balao), ex.: { "pontas": "Pontas da Empresa X" } */
    menu: copiar(MENU_PADRAO).map(item => {
      const nome = objeto(objeto(caso.rotulos).menu)[item.regiao];
      return typeof nome === 'string' && nome.trim() ? Object.assign(item, { nome }) : item;
    }),
    dockSoTexto: caso.dockSoTexto === true,
    mosaico: Array.isArray(caso.mosaico) ? caso.mosaico : copiar(MOSAICO_PADRAO),
    resposta: lista(caso.resposta),
    rotulos: objeto(caso.rotulos),
  };
  const MATERIAL_EXTRA = {
    geradoEm: Q.geradoEm || '',
    prints: porGrupo,
    portas: lista(funil.portas),
    cadencia: lista(funil.cadencia),
    eventos: lista(funil.eventos),
    quem: lista(funil.quem),
    diagnostico: Object.assign({ fortes: { titulo: 'Fortes', itens: [] }, fracos: { titulo: 'Fracos', itens: [] } }, diagnostico),
    aberturas: objeto(vsls.aberturas),
    vsls: listaDeVsls,
    avisoVsls: vsls.aviso || '',
    criativos,
    anuncios: Object.assign({ total: 0, ativos: 0, parados: 0, textos: [], destinos: [], criativosDoMaisAntigoAtivo: [], destinoDoMaisAntigoAtivo: [] }, objeto(anuncios.resumo)),
    concorrentes: Array.isArray(concorrentes.lista) ? concorrentes : { lista: [] },
    escalados: Object.assign({ lista: [] }, objeto(concorrentes.escalados)),
    pesquisas: lista(caso.pesquisas),
  };
  return {
    DADOS, ROTEIRO, MATERIAL_EXTRA,
    FICHAS_DE_PRODUTO: lista(produtos.lista),
    PONTAS_DO_CASO: lista(pontas.lista),
    TEXTOS: Object.assign({}, objeto(Q.textos)),
    MIDIAS,
  };
}

if (typeof module !== 'undefined') module.exports = { adaptarFicha, MENU_PADRAO, MOSAICO_PADRAO, nomeDaMiniatura, nomeCurtoDoArquivo, nomeDoPrint, escolherOpcao, semIdsDeRastreio, semIdsDeRastreioEmTudo, nomeDaPastaDaPonta, valorEmReais, faixaDoPreco, ehAscensao, nivelDaAscensao, textoDaAscensao, FRONTEIRAS_DE_PRECO, SOBE_DENTRO_DO_NIVEL };
