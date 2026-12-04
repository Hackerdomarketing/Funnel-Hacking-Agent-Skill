// Testa o adaptador: a ficha do caso (os JSONs de quadro/) vira as constantes internas que o motor do quadro ja le.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { lerNomesProibidos, expressaoDosNomes } = require('./nomes-proibidos');
const MOTOR = path.join(__dirname, '..', '..', 'assets', 'quadro-infinito', 'motor');
const { adaptarFicha, MENU_PADRAO, MOSAICO_PADRAO, nomeDaMiniatura, nomeCurtoDoArquivo, nomeDoPrint, escolherOpcao, nomeDaPastaDaPonta, semIdsDeRastreio, semIdsDeRastreioEmTudo } = require(path.join(MOTOR, 'adaptador.js'));

const quadroCom = (ficha, extra) => Object.assign({ ficha, medidas: {}, textos: {}, geradoEm: '02/12/2026 10:00' }, extra);

test('ficha vazia: mosaico padrao, listas vazias, menu padrao', () => {
  const r = adaptarFicha(quadroCom({}));
  assert.deepStrictEqual(r.ROTEIRO.mosaico, MOSAICO_PADRAO);
  assert.deepStrictEqual(MOSAICO_PADRAO, [['escada', ['quem', 'escalados']], ['funis'], ['diagnostico', 'portas', 'cadencia'], ['criativos', 'vsls'], ['prints', ['eventos', 'concorrentes'], 'pontas'], ['numeros']]);
  assert.deepStrictEqual(r.MATERIAL_EXTRA.criativos, []);
  assert.deepStrictEqual(r.ROTEIRO.menu, MENU_PADRAO);
  assert.strictEqual(r.ROTEIRO.pastaDoCaso, '');
  assert.deepStrictEqual(r.FICHAS_DE_PRODUTO, []);
  assert.deepStrictEqual(r.PONTAS_DO_CASO, []);
  assert.deepStrictEqual(r.TEXTOS, {});
  assert.deepStrictEqual(r.MATERIAL_EXTRA.concorrentes.lista, []);
  assert.deepStrictEqual(r.MATERIAL_EXTRA.escalados.lista, []);
  assert.strictEqual(r.MATERIAL_EXTRA.anuncios.total, 0);
  assert.deepStrictEqual(r.DADOS.caminhos, { originais: 'objetivo-4-funis/screenshots/', miniaturas: 'quadro/miniaturas/' });
});

test('menu padrao: 13 itens com os icones aprovados e objetivo "caso" (nada de caso real)', (t) => {
  assert.strictEqual(MENU_PADRAO.length, 13);
  assert.deepStrictEqual(MENU_PADRAO.map(m => m.icone), ['filter-circle-dollar', 'stairs', 'lock-open', 'stopwatch', 'tower-broadcast', 'user-secret',
    'bullseye', 'clapperboard', 'person-through-window', 'bug', 'crosshairs', 'fire-flame-curved', 'spider']);
  assert.ok(MENU_PADRAO.some(m => m.regiao === 'pontas' && m.objetivo === 'caso'));
  const nomes = lerNomesProibidos();
  if (nomes) assert.ok(!expressaoDosNomes(nomes).test(JSON.stringify(MENU_PADRAO)), 'menu padrao cita um caso real');
  const icones = JSON.parse(fs.readFileSync(path.join(MOTOR, '..', 'icones', 'font-awesome-free.json'), 'utf8'));
  MENU_PADRAO.forEach(m => assert.ok(Array.isArray(icones[m.icone]), 'icone do menu sem desenho embutido: ' + m.icone));
});

test('so existe o dock: sem barra lateral, sem modo de menu no caso.json, html ja nasce em modo dock', () => {
  const r = adaptarFicha(quadroCom({ caso: { menu: 'lateral' } }));
  assert.strictEqual(r.ROTEIRO.menuPadrao, undefined);
  assert.deepStrictEqual(r.ROTEIRO.menu, MENU_PADRAO);
  const html = fs.readFileSync(path.join(MOTOR, 'quadro-infinito.html'), 'utf8');
  assert.match(html, /<html[^>]*class="[^"]*\bmodo-dock\b/);
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  assert.ok(!js.includes('quadro-menu-dock'));
  assert.ok(!js.includes("menu') === 'lateral'") && !js.includes("lateral: false"));
  assert.ok(js.includes('ligarDock(true)'));
});

test('medidas entram no print pelo caminho (caminho inteiro ou nome curto)', () => {
  const medidas = { 'objetivo-4-funis/screenshots/a.png': [780, 1818] };
  const inteiro = adaptarFicha(quadroCom({ prints: { porGrupo: { quiz: [{ arquivo: 'objetivo-4-funis/screenshots/a.png', titulo: 'Capa' }] } } }, { medidas }));
  assert.deepStrictEqual(inteiro.MATERIAL_EXTRA.prints.quiz[0].tamanho, [780, 1818]);
  assert.strictEqual(inteiro.MATERIAL_EXTRA.prints.quiz[0].src, 'objetivo-4-funis/screenshots/a.png');
  const curto = adaptarFicha(quadroCom({ prints: { porGrupo: { quiz: [{ arquivo: 'a', titulo: 'Capa' }] } } }, { medidas }));
  assert.deepStrictEqual(curto.MATERIAL_EXTRA.prints.quiz[0].tamanho, [780, 1818]);
  assert.strictEqual(curto.MIDIAS.print('a').src, 'objetivo-4-funis/screenshots/a.png');
});

test('medidas de video entram no criativo e na VSL; miniatura segue a regra do montador', () => {
  const medidas = { 'criativos-anuncios/video-01.mp4': { largura: 720, altura: 1280, segundos: 55.3 }, 'vsls-capturados/vsl-a.mp4': 875.4 };
  const r = adaptarFicha(quadroCom({
    anuncios: { criativos: [{ numero: '01', arquivo: 'criativos-anuncios/video-01', transcricao: 'criativos-anuncios/video-01.txt', ativos: 1 }] },
    vsls: { lista: [{ arquivo: 'vsl-a', rotulo: 'VSL A' }] },
  }, { medidas }));
  const c = r.MATERIAL_EXTRA.criativos[0];
  assert.deepStrictEqual(c.video, { largura: 720, altura: 1280, segundos: 55.3 });
  assert.strictEqual(c.anuncios, 1);
  assert.strictEqual(c.midia.src, 'criativos-anuncios/video-01.mp4');
  assert.strictEqual(c.midia.mini, 'quadro/miniaturas/' + nomeDaMiniatura('criativos-anuncios/video-01.mp4'));
  assert.strictEqual(c.transcricao, 'criativos-anuncios/video-01.txt');
  const v = r.MATERIAL_EXTRA.vsls[0];
  assert.strictEqual(v.midia.src, 'vsls-capturados/vsl-a.mp4');
  assert.strictEqual(v.duracao, '14:35');
  assert.strictEqual(v.transcricao, 'vsls-capturados/vsl-a.txt');
  assert.strictEqual(nomeDaMiniatura('pasta/sub/São.png'), 'pasta--sub--São--png.jpg');
  assert.notStrictEqual(nomeDaMiniatura('a/x.png'), nomeDaMiniatura('a/x.mp4'), 'x.png e x.mp4 nao podem dividir a miniatura');
});

test('miniaturas informadas pelo montador tem prioridade (ex.: sem Playwright, usa o original)', () => {
  const r = adaptarFicha(quadroCom({ prints: { porGrupo: { g: [{ arquivo: 'objetivo-4-funis/screenshots/a.png' }] } } },
    { miniaturas: { 'objetivo-4-funis/screenshots/a.png': 'objetivo-4-funis/screenshots/a.png' } }));
  assert.strictEqual(r.MATERIAL_EXTRA.prints.g[0].mini, 'objetivo-4-funis/screenshots/a.png');
});

test('rotulos vem do caso.json', () => {
  const r = adaptarFicha(quadroCom({ caso: { rotulos: { pontas: { titulo: 'Pontas da Empresa X' } } } }));
  assert.strictEqual(r.ROTEIRO.rotulos.pontas.titulo, 'Pontas da Empresa X');
});

test('mapeamento das pecas da ficha', () => {
  const r = adaptarFicha(quadroCom({
    caso: { identidade: { pessoa: 'P' }, titulo: 'P · E', subtitulo: 's', resposta: ['x'], pesquisas: [{ objetivo: '4', feita: true }] },
    funil: { faixas: { A: { titulo: 'Negócio A' } }, etapas: [{ id: 'E1', forma: 'pagina', nome: 'Página' }], ligacoes: [], funis: [{ numero: 1, faixa: 'A', etapas: ['E1'] }],
      portas: [['1', 'p', 'd', 'CONFIRMADO']], cadencia: [['Dia 0', 't', 'x']], eventos: [], quem: [['Dono', 'Fulano', '']], trocasDeNome: [['a', 'b']], etapaDaPorta: { 1: 'E1' } },
    escada: { escadas: [{ faixa: 'A', frase: 'f', degraus: [] }] },
    vsls: { aviso: 'av', videoDaEtapa: { E1: 'v' }, duplicadas: { v: 'w' } },
    prints: { grupos: [{ chave: 'g', titulo: 'G' }] },
    produtos: { lista: [{ produto: 'X', etapas: ['E1'], respostas: {} }] },
    diagnostico: { fracos: { titulo: 'Fracos', itens: ['a'] } },
    concorrentes: { titulo: 'T', lista: [['Q', 'd']], escalados: { lista: [{ quem: 'Z', anuncios: 3 }] } },
    pontas: { lista: [{ grupo: 'G', nome: 'N', pasta: '../n', prints: [], achados: [] }] },
    anotacoes: { lista: [{ regiao: 'funis' }] },
  }, { textos: { 'a.txt': 'oi' } }));
  assert.strictEqual(r.DADOS.identidade.pessoa, 'P');
  assert.strictEqual(r.DADOS.faixas.A.titulo, 'Negócio A');
  assert.strictEqual(r.DADOS.etapas[0].id, 'E1');
  assert.strictEqual(r.ROTEIRO.titulo, 'P · E');
  assert.strictEqual(r.ROTEIRO.funis.length, 1);
  assert.strictEqual(r.ROTEIRO.escadaDeValor.length, 1);
  assert.deepStrictEqual(r.ROTEIRO.trocasDeNome, [['a', 'b']]);
  assert.deepStrictEqual(r.ROTEIRO.videoDaEtapa, { E1: 'v' });
  assert.deepStrictEqual(r.ROTEIRO.vslDuplicada, { v: 'w' });
  assert.strictEqual(r.ROTEIRO.anotacoes.length, 1);
  assert.strictEqual(r.ROTEIRO.gruposDePrints[0].chave, 'g');
  assert.strictEqual(r.MATERIAL_EXTRA.portas.length, 1);
  assert.strictEqual(r.MATERIAL_EXTRA.quem[0][1], 'Fulano');
  assert.strictEqual(r.MATERIAL_EXTRA.avisoVsls, 'av');
  assert.strictEqual(r.MATERIAL_EXTRA.concorrentes.lista.length, 1);
  assert.strictEqual(r.MATERIAL_EXTRA.escalados.lista[0].quem, 'Z');
  assert.deepStrictEqual(r.MATERIAL_EXTRA.diagnostico.fracos.itens, ['a']);
  assert.deepStrictEqual(r.MATERIAL_EXTRA.diagnostico.fortes.itens, []);
  assert.strictEqual(r.MATERIAL_EXTRA.pesquisas.length, 1);
  assert.strictEqual(r.MATERIAL_EXTRA.geradoEm, '02/12/2026 10:00');
  assert.strictEqual(r.FICHAS_DE_PRODUTO[0].produto, 'X');
  assert.strictEqual(r.PONTAS_DO_CASO[0].nome, 'N');
  assert.strictEqual(r.TEXTOS['a.txt'], 'oi');
});

test('o adaptador nao altera a ficha recebida (o motor muda os textos com as trocas de nome)', () => {
  const ficha = { funil: { etapas: [{ id: 'E1', nome: 'a' }] } };
  const r = adaptarFicha(quadroCom(ficha));
  r.DADOS.etapas[0].nome = 'b';
  assert.strictEqual(ficha.funil.etapas[0].nome, 'a');
});

test('motor sem nada de caso real e sem fetch nem caminho para fora da pasta do caso', () => {
  const nomes = lerNomesProibidos();
  for (const arquivo of ['quadro.js', 'adaptador.js', 'quadro-infinito.html']) {
    const texto = fs.readFileSync(path.join(MOTOR, arquivo), 'utf8');
    if (nomes) assert.ok(!expressaoDosNomes(nomes).test(texto), `${arquivo} ainda cita um caso real`);
    for (const proibido of ['fetch(', '../../']) {
      assert.ok(!texto.includes(proibido), `${arquivo} ainda contem ${proibido}`);
    }
  }
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  assert.ok(js.includes('adaptarFicha(QUADRO_DO_CASO)'));
  assert.ok(js.includes('semIdsDeRastreio'), 'regra 16a: o motor precisa esconder numeros de pixel/GTM');
  for (const morto of ['htmlCartaoProduto', 'htmlVendasDoFunil', 'htmlBonus', 'htmlPontos', 'blocoDaFicha', 'FICHA_DA_OFERTA', 'FICHAS_NA_ESCADA', 'alturaDasVendas']) {
    assert.ok(!js.includes(morto), 'codigo morto ainda no motor: ' + morto);
  }
  const css = fs.readFileSync(path.join(MOTOR, 'quadro.css'), 'utf8');
  for (const morto of ['.ficha-produto', '.fichas-da-escada', '.coluna-ficha', '.vendas-do-funil', '.grade-vendas', '.coluna-vendas', '.outros-produtos', '.grade-outros-produtos', '.lista-bonus', '.lista-pontos', '.faltam-ficha']) {
    assert.ok(!css.includes(morto), 'CSS morto ainda no motor: ' + morto);
  }
});

test('icones fixos da pagina so ganham nome depois que a biblioteca embutida e registrada', () => {
  const html = fs.readFileSync(path.join(MOTOR, 'quadro-infinito.html'), 'utf8');
  assert.ok(!/<wa-icon[^>]*\sname=/.test(html), 'wa-icon com name fixo no HTML busca o icone na internet antes do registro');
  assert.ok(html.includes('/*__QUADRO_DO_CASO__*/'));
  assert.ok(!html.includes('<script src='));
});

test('criativo sem video e sem imagem: fica so com o texto, sem caminho inventado', () => {
  const r = adaptarFicha(quadroCom({ anuncios: { criativos: [{ numero: '07', gancho: 'Só o texto', ativos: 2 }] } }));
  const c = r.MATERIAL_EXTRA.criativos[0];
  assert.strictEqual(c.midia, null);
  assert.strictEqual(c.transcricao, '');
  assert.strictEqual(c.gancho, 'Só o texto');
  assert.ok(!JSON.stringify(c).includes('undefined'));
  const comImagem = adaptarFicha(quadroCom({ anuncios: { criativos: [{ numero: '08', imagem: 'criativos-anuncios/x.png' }] } })).MATERIAL_EXTRA.criativos[0];
  assert.deepStrictEqual([comImagem.midia.tipo, comImagem.midia.src], ['imagem', 'criativos-anuncios/x.png']);
});

test('dock so com nomes: caso.json "dockSoTexto" (padrao: nao)', () => {
  assert.strictEqual(adaptarFicha(quadroCom({})).ROTEIRO.dockSoTexto, false);
  assert.strictEqual(adaptarFicha(quadroCom({ caso: { dockSoTexto: true } })).ROTEIRO.dockSoTexto, true);
});

test('dock so com nomes: endereco > escolha guardada > caso.json; so a escolha do endereco e guardada', () => {
  assert.deepStrictEqual(escolherOpcao(undefined, null, true), { ligado: true, guardar: false });     // padrao do caso, nao guarda
  assert.deepStrictEqual(escolherOpcao(undefined, null, false), { ligado: false, guardar: false });
  assert.deepStrictEqual(escolherOpcao(undefined, '0', true), { ligado: false, guardar: false });    // escolha guardada vence o caso
  assert.deepStrictEqual(escolherOpcao(undefined, '1', false), { ligado: true, guardar: false });
  assert.deepStrictEqual(escolherOpcao(undefined, '', true), { ligado: true, guardar: false });      // valor antigo (guardado sozinho) nao conta
  assert.deepStrictEqual(escolherOpcao(false, '1', true), { ligado: false, guardar: true });         // endereco vence tudo e e guardado
  assert.deepStrictEqual(escolherOpcao(true, '0', false), { ligado: true, guardar: true });
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  assert.ok(js.includes("escolherOpcao(") && js.includes("'quadro-dock-texto'"));
});

test('atributos com caminho (chave do texto embutido) nao passam pelo esconderijo de numeros', () => {
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  assert.ok(!/data-(transcricao|vsl|mostrar-vsl)="\$\{esc\(/.test(js));
  assert.ok(/data-transcricao="\$\{attr\(/.test(js));
  const css = fs.readFileSync(path.join(MOTOR, 'quadro.css'), 'utf8');
  assert.ok(css.includes('html.dock-so-texto .item-dock wa-icon{display:none}'));
  assert.match(css, /html\.modo-dock \.dock\{[^}]*left:50%/, 'dock centralizado');
  assert.ok(!css.includes('html.modo-dock .dock{left:calc('), 'regra antiga de posicao do dock');
  assert.ok(!css.includes('background:transparent;box-shadow:none;filter:none'), 'bloco de botoes lisos foi cancelado');
  assert.ok(js.includes('function posicionarDock()') && /function ligarDock[\s\S]{0,200}setTimeout\(posicionarDock, 600\)/.test(js));
});

test('o quadro fica invisivel ate a vista inicial ser aplicada (sem pular da escada para o funil)', () => {
  const css = fs.readFileSync(path.join(MOTOR, 'quadro.css'), 'utf8');
  assert.ok(css.includes('html:not([data-pronto="1"]) .mundo, html:not([data-pronto="1"]) .camada-leads{opacity:0}'));
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  const inicio = js.indexOf('async function iniciar');
  assert.ok(js.indexOf("dataset.pronto = '1'", inicio) > js.indexOf('voltarAoInicio(false)', inicio), 'data-pronto so depois da vista inicial');
});

// O conferidor exige trocasDeNome como objetos { de, para, explicacao, modo? }; o motor aplica [de, para, modo].
test('trocasDeNome no formato da ficha (objetos com explicacao) viram [de, para, modo] para o motor', () => {
  const r = adaptarFicha(quadroCom({ funil: { trocasDeNome: [
    { de: 'Protocolo 360', para: 'Tratamento completo', explicacao: 'nome interno do pacote' },
    { de: 'Closer', para: 'Vendedor', modo: 'texto inteiro', explicacao: 'quem fecha a venda' },
    ['a', 'b'],
    { para: 'sem de' },
  ] } }));
  assert.deepStrictEqual(r.ROTEIRO.trocasDeNome, [['Protocolo 360', 'Tratamento completo'], ['Closer', 'Vendedor', 'texto inteiro'], ['a', 'b']]);
});

// Legenda dos prints de uma etapa: com caminho inteiro (a forma do guia) o nome curto e o do arquivo, nao "obj".
test('nomeCurtoDoArquivo: so o nome do arquivo, sem pasta e sem extensao', () => {
  assert.strictEqual(nomeCurtoDoArquivo('objetivo-4-funis/screenshots/05-vsl-celular.png'), '05-vsl-celular');
  assert.strictEqual(nomeCurtoDoArquivo('objetivo-4-funis\\screenshots\\07-checkout.png'), '07-checkout');
  assert.strictEqual(nomeCurtoDoArquivo('05-pagina-vsl'), '05-pagina-vsl');
  assert.strictEqual(nomeCurtoDoArquivo(''), '');
  assert.strictEqual(nomeCurtoDoArquivo(null), '');
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  assert.ok(!js.includes('f.slice(0, 3)'), 'quadro.js ainda corta o caminho em 3 letras');
  assert.ok(js.includes('print ${nomeDoPrint(f)}'), 'quadro.js nao usa nomeDoPrint na legenda dos prints');
});

test('nomeDoPrint: numero de 3 digitos quando a pesquisa numerou o arquivo; senao, o nome curto', () => {
  assert.strictEqual(nomeDoPrint('objetivo-4-funis/screenshots/004-quiz-capa.png'), '004');
  assert.strictEqual(nomeDoPrint('041-empresa-lp-celular'), '041');
  assert.strictEqual(nomeDoPrint('objetivo-4-funis/screenshots/05-vsl-celular.png'), '05-vsl-celular');
  assert.strictEqual(nomeDoPrint('objetivo-4-funis/screenshots/2024-11-capa.png'), '2024-11-capa');
  assert.strictEqual(nomeDoPrint('capa.png'), 'capa');
});

test('rotulos.menu troca o nome completo de um item do dock (balao); sem ele, o nome padrao', () => {
  const padrao = adaptarFicha({ ficha: {} }).ROTEIRO.menu;
  const trocado = adaptarFicha({ ficha: { caso: { rotulos: { menu: { pontas: 'Pontas da Empresa X', vsls: '  ', inexistente: 'x' } } } } }).ROTEIRO.menu;
  assert.strictEqual(trocado.find((i) => i.regiao === 'pontas').nome, 'Pontas da Empresa X');
  assert.strictEqual(trocado.find((i) => i.regiao === 'vsls').nome, padrao.find((i) => i.regiao === 'vsls').nome, 'nome vazio nao troca');
  assert.deepStrictEqual(trocado.map((i) => i.regiao), padrao.map((i) => i.regiao));
  assert.strictEqual(MENU_PADRAO.find((i) => i.regiao === 'pontas').nome, 'Pontas do caso', 'o padrao nao e alterado');
});

test('nota "duas contagens" usa rotulos.escalados.quemNaContagemDupla e fonteDaContagemDupla (com padrao generico)', () => {
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  assert.ok(js.includes("rotuloDoCaso('escalados', 'quemNaContagemDupla', dupla.quem)"));
  assert.ok(js.includes("rotuloDoCaso('escalados', 'fonteDaContagemDupla', `${fonteEscalados} × anúncios do caso`)"));
});

test('criativo diz se a contagem de anuncios foi vista (contagemVista)', () => {
  const r = adaptarFicha(quadroCom({ anuncios: { criativos: [
    { numero: '01', imagem: 'criativos-anuncios/a.png' },
    { numero: '02', imagem: 'criativos-anuncios/b.png', ativos: 0 },
    { numero: '03', imagem: 'criativos-anuncios/c.png', anuncios: 4 },
  ] } }));
  assert.deepStrictEqual(r.MATERIAL_EXTRA.criativos.map((c) => c.contagemVista), [false, true, true]);
});

test('nomeDaPastaDaPonta: so o nome da pasta, sem "../" (inclusive os casos de borda)', () => {
  assert.strictEqual(nomeDaPastaDaPonta({ pasta: '../outra-pasta' }), 'outra-pasta/');
  assert.strictEqual(nomeDaPastaDaPonta({ pasta: '../outra pasta/' }), 'outra pasta/');
  assert.strictEqual(nomeDaPastaDaPonta({ pasta: '..\\outra-pasta\\' }), 'outra-pasta/');
  assert.strictEqual(nomeDaPastaDaPonta({ pasta: 'dentro/do/caso' }), 'caso/');
  assert.strictEqual(nomeDaPastaDaPonta({ pasta: '../outra/..' }), 'outra/');
  assert.strictEqual(nomeDaPastaDaPonta({ pasta: '..' }), '');
  assert.strictEqual(nomeDaPastaDaPonta({ pasta: '../' }), '');
  assert.strictEqual(nomeDaPastaDaPonta({}), '');
  assert.strictEqual(nomeDaPastaDaPonta(null), '');
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  assert.ok(js.includes('nomeDaPastaDaPonta(p) + arquivo'), 'a gaveta da ponta usa nomeDaPastaDaPonta');
});

test('semIdsDeRastreio e unica (adaptador) e cobre GTM, pixel e fbq init; EmTudo so muda valores', () => {
  assert.strictEqual(semIdsDeRastreio('GTM-ABCD1234 e pixel 1234567890123'), 'GTM (nº omitido) e pixel (nº omitido)');
  assert.ok(!/\d{8}/.test(semIdsDeRastreio('fbq("init", "998877665544332")')));
  const o = semIdsDeRastreioEmTudo({ 'chave GTM-ABCD1234': ['pixel 1234567890123', 3, null] });
  assert.deepStrictEqual(o, { 'chave GTM-ABCD1234': ['pixel (nº omitido)', 3, null] });
  const js = fs.readFileSync(path.join(MOTOR, 'quadro.js'), 'utf8');
  assert.ok(!/function semIdsDeRastreio/.test(js), 'o motor nao tem uma segunda copia da regra');
});
