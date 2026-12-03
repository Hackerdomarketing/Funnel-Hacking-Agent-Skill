// Testes de conferir-ficha.js: confere a ficha inteira antes de montar o quadro.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { lerFicha } = require('../../scripts/quadro/ler-ficha.js');
const { conferirFicha } = require('../../scripts/quadro/conferir-ficha.js');

const CASO_MINIMO = path.join(__dirname, 'fixtures', 'caso-minimo');
const SCRIPT = path.join(__dirname, '..', '..', 'scripts', 'quadro', 'conferir-ficha.js');

const pastasTemporarias = [];
function criarPastaTemporaria() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'conferir-teste-'));
  pastasTemporarias.push(pasta);
  return pasta;
}
test.afterEach(() => {
  while (pastasTemporarias.length) fs.rmSync(pastasTemporarias.pop(), { recursive: true, force: true });
});

const juntar = lista => lista.join('\n');

function fichaComFunil(extra = {}) {
  return {
    funil: { etapas: [{ id: 'CK01' }, { id: 'PV01' }], ...(extra.funil || {}) },
    ...Object.fromEntries(Object.entries(extra).filter(([chave]) => chave !== 'funil')),
  };
}

test('o caso-minimo completo passa sem nenhum erro', () => {
  const { ficha } = lerFicha(CASO_MINIMO);
  const { erros, avisos } = conferirFicha(ficha, CASO_MINIMO);
  assert.deepStrictEqual(erros, []);
  assert.ok(Array.isArray(avisos));
});

test('etapa citada que nao existe no funil gera erro com o codigo CK99', () => {
  const ficha = fichaComFunil({
    escada: { escadas: [{ degraus: [[{ etapas: ['CK01', 'CK99'] }]] }] },
  });
  const { erros } = conferirFicha(ficha, CASO_MINIMO);
  assert.match(juntar(erros), /escada\.json.*CK99.*funil\.json/);
});

test('os outros lugares onde ha id de etapa tambem sao conferidos', () => {
  const ficha = fichaComFunil({
    funil: {
      etapas: [{ id: 'CK01' }],
      funis: [{ etapas: ['X1'] }],
      caminhosDoLead: [{ etapas: ['X2'] }],
      ligacoes: [{ de: 'X3', para: 'X4' }],
      quebrasTecnicas: { X5: {} },
    },
    produtos: { lista: [{ etapas: ['X6'], respostas: {} }] },
    vsls: { videoDaEtapa: { X7: 'a.mp4' } },
  });
  const texto = juntar(conferirFicha(ficha, CASO_MINIMO).erros);
  for (const id of ['X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7']) assert.match(texto, new RegExp(id));
});

test('sem funil.etapas a conferencia de ids nao reclama de nada', () => {
  const ficha = { escada: { escadas: [{ degraus: [[{ etapas: ['CK99'] }]] }] } };
  assert.deepStrictEqual(conferirFicha(ficha, CASO_MINIMO).erros, []);
});

test('midia que nao existe gera erro com o nome do arquivo', () => {
  const pasta = criarPastaTemporaria();
  const ficha = { anuncios: { criativos: [{ imagem: 'objetivo-4-funis/screenshots/sumiu.png' }] } };
  const { erros } = conferirFicha(ficha, pasta);
  assert.match(juntar(erros), /anuncios\.json/);
  assert.match(juntar(erros), /sumiu\.png/);
});

test('midia que existe nao gera erro, mesmo com caminho no estilo Windows ja normalizado', () => {
  const ficha = { anuncios: { criativos: [{ imagem: 'objetivo-4-funis/screenshots/print-01.png' }] } };
  assert.deepStrictEqual(conferirFicha(ficha, CASO_MINIMO).erros, []);
});

test('so pontas.lista[].pasta pode comecar com ../ ; qualquer outro .. e erro', () => {
  const pasta = criarPastaTemporaria();
  const irma = path.join(path.dirname(pasta), path.basename(pasta) + '-irma');
  fs.mkdirSync(irma);
  pastasTemporarias.push(irma);

  const comPonta = { pontas: { lista: [{ pasta: '../' + path.basename(irma) }] } };
  assert.deepStrictEqual(conferirFicha(comPonta, pasta).erros, []);

  const comAnuncio = { anuncios: { criativos: [{ arquivo: '../x.png' }] } };
  const { erros } = conferirFicha(comAnuncio, pasta);
  assert.match(juntar(erros), /anuncios\.json/);
  assert.match(juntar(erros), /\.\./);
});

test('produtos.json: a prova pode estar numa pasta irma ("../outra/..."), desde que exista; outras pecas continuam sem ".."', () => {
  const pasta = criarPastaTemporaria();
  const irma = path.join(path.dirname(pasta), path.basename(pasta) + '-empresa');
  fs.mkdirSync(path.join(irma, 'vsls-capturados'), { recursive: true });
  fs.writeFileSync(path.join(irma, 'vsls-capturados', 'depo.mp4'), 'x');
  pastasTemporarias.push(irma);
  const daIrma = '../' + path.basename(irma) + '/vsls-capturados/depo.mp4';
  const prova = (imagens) => ({ produtos: { lista: [{ produto: 'P', respostas: { comoDemonstraMetodo: { valor: { texto: 't', imagens }, fonte: 'f' } } }] } });
  assert.deepStrictEqual(conferirFicha(prova([daIrma]), pasta).erros, []);
  const sumiu = conferirFicha(prova(['../' + path.basename(irma) + '/vsls-capturados/sumiu.mp4']), pasta).erros;
  assert.match(juntar(sumiu), /produtos\.json.*sumiu\.mp4.*não existe/);
  const noPrint = conferirFicha({ prints: { porGrupo: { quiz: [{ arquivo: daIrma }] } } }, pasta).erros;
  assert.match(juntar(noPrint), /prints\.json.*\.\./);
});

test('pasta irma: so UM ".." no comeco e dentro da pasta-mae; "../../x", "a/../../x" e "..\\\\..\\\\x" sao recusados', () => {
  const pasta = criarPastaTemporaria();
  const irma = path.join(path.dirname(pasta), path.basename(pasta) + '-irmao');
  fs.mkdirSync(irma);
  fs.writeFileSync(path.join(irma, 'x.png'), 'x');
  pastasTemporarias.push(irma);
  const nomeDaIrma = path.basename(irma);
  const prova = (imagens) => ({ produtos: { lista: [{ produto: 'P', respostas: { comoDemonstraMetodo: { valor: { texto: 't', imagens }, fonte: 'f' } } }] } });
  assert.deepStrictEqual(conferirFicha(prova([`../${nomeDaIrma}/x.png`]), pasta).erros, []);
  assert.deepStrictEqual(conferirFicha({ pontas: { lista: [{ pasta: `../${nomeDaIrma}` }] } }, pasta).erros, []);
  // caminhos que sobem demais ou voltam no meio (mesmo que o arquivo exista de fato)
  const ruins = ['../../x.png', `a/../../${nomeDaIrma}/x.png`, '..\\..\\x.png', `../${nomeDaIrma}/../${nomeDaIrma}/x.png`];
  for (const ruim of ruins) {
    assert.match(juntar(conferirFicha(prova([ruim]), pasta).erros), /produtos\.json.*(sobe demais|não existe)/, ruim);
  }
  for (const ruim of ['../..', `a/../../${nomeDaIrma}`, '..\\..\\' + nomeDaIrma, `../${nomeDaIrma}/../${nomeDaIrma}`]) {
    assert.match(juntar(conferirFicha({ pontas: { lista: [{ pasta: ruim }] } }, pasta).erros), /pontas\.json.*sobe demais/, ruim);
  }
});

test('pasta de ponta que nao existe gera erro', () => {
  const pasta = criarPastaTemporaria();
  const { erros } = conferirFicha({ pontas: { lista: [{ pasta: '../nao-existe-mesmo' }] } }, pasta);
  assert.match(juntar(erros), /pontas\.json/);
  assert.match(juntar(erros), /nao-existe-mesmo/);
});

function fichaComNotas(lista) {
  return { anotacoes: { lista } };
}
const detalhe = (extra = {}) => ({
  id: 'd1', tipo: 'nota', regiao: 'escada', papel: 'detalhe', prova: 'numero',
  fonte: 'medido em 10 amostras', texto: '53% chegam ao checkout', alvo: 'x', ...extra,
});

test('marca tipo elipse e proibida', () => {
  const { erros } = conferirFicha(fichaComNotas([{ tipo: 'elipse', regiao: 'escada', alvo: 'a' }]), CASO_MINIMO);
  assert.match(juntar(erros), /elipse/);
});

test('nota que manda copiar gera erro', () => {
  const { erros } = conferirFicha(fichaComNotas([detalhe({ texto: 'Copie este checkout, 3 passos' })]), CASO_MINIMO);
  assert.match(juntar(erros), /copiar|sugere/i);
});

test('dois circulos na mesma regiao geram erro', () => {
  const lista = [
    { tipo: 'circulo', regiao: 'escada', alvo: 'a' },
    { tipo: 'circulo', regiao: 'escada', alvo: 'b' },
    detalhe({ alvo: 'a' }),
  ];
  const { erros } = conferirFicha(fichaComNotas(lista), CASO_MINIMO);
  assert.match(juntar(erros), /2 círculos/);
});

test('circulo sem nota explicando gera erro', () => {
  const { erros } = conferirFicha(fichaComNotas([{ tipo: 'circulo', regiao: 'escada', alvo: 'preco-x' }]), CASO_MINIMO);
  assert.match(juntar(erros), /sem nota/);
});

test('conclusao com so 1 apoio gera erro', () => {
  const lista = [
    detalhe({ id: 'd1' }),
    { id: 'c1', tipo: 'nota', regiao: 'numeros', papel: 'conclusao', fonte: 'f', texto: 'o dinheiro esta aqui', apoios: ['d1'] },
  ];
  const { erros } = conferirFicha(fichaComNotas(lista), CASO_MINIMO);
  assert.match(juntar(erros), /pelo menos 2 apoios/);
});

test('conclusao com 2 detalhes de apoio passa; duas conclusoes e erro', () => {
  const base = [detalhe({ id: 'd1' }), detalhe({ id: 'd2', texto: '47% abandonam' })];
  const c = (id) => ({ id, tipo: 'nota', regiao: 'numeros', papel: 'conclusao', fonte: 'f', texto: 'o dinheiro esta aqui', apoios: ['d1', 'd2'] });
  assert.deepStrictEqual(conferirFicha(fichaComNotas([...base, c('c1')]), CASO_MINIMO).erros, []);
  assert.match(juntar(conferirFicha(fichaComNotas([...base, c('c1'), c('c2')]), CASO_MINIMO).erros), /Só UMA/);
});

test('nota sem fonte, sem papel, prova numero sem numero e titulo repetido geram erro', () => {
  const erros = (nota) => juntar(conferirFicha(fichaComNotas([nota]), CASO_MINIMO).erros);
  assert.match(erros(detalhe({ fonte: '' })), /sem fonte/);
  assert.match(erros(detalhe({ papel: undefined })), /sem papel/);
  assert.match(erros(detalhe({ texto: 'muita gente chega' })), /não traz número/);
  assert.match(erros(detalhe({ regiao: 'escada', texto: '3 degraus na escada valor' })), /repete o título/);
});

test('texto "promessa quebrada" em qualquer lugar da ficha gera erro', () => {
  const ficha = { diagnostico: { itens: [{ texto: 'Promessa quebrada no checkout' }] } };
  const { erros } = conferirFicha(ficha, CASO_MINIMO);
  assert.match(juntar(erros), /diagnostico\.json/);
  assert.match(juntar(erros), /promessa quebrada/i);
});

test('chave de resposta fora das 20 permitidas gera erro; as permitidas passam', () => {
  const ruim = { produtos: { lista: [{ respostas: { maiorDiferencaParaOSeu: 'x' } }] } };
  assert.match(juntar(conferirFicha(ruim, CASO_MINIMO).erros), /maiorDiferencaParaOSeu/);
  const boa = { produtos: { lista: [{ respostas: { preco: 'R$ 97', garantia: '7 dias' } }] } };
  assert.deepStrictEqual(conferirFicha(boa, CASO_MINIMO).erros, []);
});

test('troca de nome sem explicacao gera erro', () => {
  const ficha = { funil: { etapas: [], trocasDeNome: [{ de: 'LP', para: 'página', explicacao: '  ' }] } };
  const { erros } = conferirFicha(ficha, CASO_MINIMO);
  assert.match(juntar(erros), /funil\.json.*trocasDeNome/);
  const ok = { funil: { etapas: [], trocasDeNome: [{ de: 'LP', para: 'página', explicacao: 'a página onde chega' }] } };
  assert.deepStrictEqual(conferirFicha(ok, CASO_MINIMO).erros, []);
});

test('caminho absoluto de midia (posix e Windows) e erro e cita anuncios.json', () => {
  for (const absoluto of ['/Users/x/a.png', 'C:\\x\\a.png']) {
    const ficha = { anuncios: { criativos: [{ imagem: absoluto }] } };
    const { erros } = conferirFicha(ficha, CASO_MINIMO);
    assert.match(juntar(erros), /anuncios\.json.*é absoluto; use um caminho relativo à pasta do caso/, absoluto);
  }
});

test('caminho com barra invertida passado direto ao conferidor e achado (sem erro)', () => {
  const ficha = { anuncios: { criativos: [{ imagem: 'objetivo-4-funis\\screenshots\\print-01.png' }] } };
  assert.deepStrictEqual(conferirFicha(ficha, CASO_MINIMO).erros, []);
});

test('extensoes svg, avif e m4v sao conferidas como arquivo nos dois modulos', () => {
  const { EXTENSOES_DE_ARQUIVO } = require('../../scripts/quadro/ler-ficha.js');
  for (const ext of ['svg', 'avif', 'm4v']) assert.ok(EXTENSOES_DE_ARQUIVO.includes(ext), ext);
  const pasta = criarPastaTemporaria();
  const { erros } = conferirFicha({ anuncios: { criativos: [{ imagem: 'a/faltando.avif', arquivo: 'a/faltando.m4v' }] } }, pasta);
  assert.match(juntar(erros), /faltando\.avif/);
  assert.match(juntar(erros), /faltando\.m4v/);
});

test('pasta de ponta que e um arquivo (nao pasta) gera erro', () => {
  const pasta = criarPastaTemporaria();
  fs.writeFileSync(path.join(pasta, 'arquivo-solto'), 'x');
  const { erros } = conferirFicha({ pontas: { lista: [{ pasta: 'arquivo-solto' }] } }, pasta);
  assert.match(juntar(erros), /pontas\.json.*lista\[0\]\.pasta.*não é uma pasta/);
});

test('conferir nao altera os objetos da ficha', () => {
  const ficha = fichaComNotas([detalhe({ id: 'd1' }), { tipo: 'circulo', regiao: 'escada', alvo: 'x' }]);
  const antes = JSON.stringify(ficha);
  conferirFicha(ficha, CASO_MINIMO);
  assert.strictEqual(JSON.stringify(ficha), antes);
  assert.ok(!Object.prototype.hasOwnProperty.call(ficha.anotacoes.lista[0], '__n'));
});

function errosDeNumeroProibido(texto) {
  const ficha = { funil: { etapas: [{ id: 'CK01' }, { id: 'PV01' }, { id: 'X', descricao: '' }, { id: 'Y', descricao: texto }] } };
  return conferirFicha(ficha, CASO_MINIMO).erros.filter(e => /número do (pixel|GTM)/i.test(e));
}

test('numero de container GTM em qualquer texto e erro e nomeia arquivo e campo', () => {
  const erros = errosDeNumeroProibido('usa o container GTM-ABC1234 na página');
  assert.strictEqual(erros.length, 1);
  assert.match(erros[0], /^funil\.json \(etapas\[3\]\.descricao\): tem o número do GTM — é proibido guardar o número do pixel da Meta ou do GTM; escreva só "tem GTM: sim"/);
});

test('numero do pixel da Meta (um ou varios) e erro', () => {
  assert.strictEqual(errosDeNumeroProibido('pixel Meta 1400595315390784').length, 1);
  assert.strictEqual(errosDeNumeroProibido('pixels 249123456789012 e 346123456789012').length, 1);
  assert.strictEqual(errosDeNumeroProibido("fbq('init', '1400595315390784')").length, 1);
  assert.strictEqual(errosDeNumeroProibido('fbq("init","1400595315390784")').length, 1);
});

test('apenas dizer que tem pixel ou GTM, ou citar id de anuncio, nao e erro', () => {
  assert.strictEqual(errosDeNumeroProibido('tem pixel da Meta: sim').length, 0);
  assert.strictEqual(errosDeNumeroProibido('GTM instalado').length, 0);
  assert.strictEqual(errosDeNumeroProibido('anúncio 1476103957980181').length, 0);
  assert.strictEqual(errosDeNumeroProibido('pixel instalado e funcionando bem na página de vendas inteira; anúncio 1476103957980181 no ar').length, 0);
});

test('numero de pixel escondido em texto de anotacao tambem e pego', () => {
  const ficha = fichaComNotas([detalhe({ texto: '2 pixels: 1400595315390784' })]);
  assert.match(juntar(conferirFicha(ficha, CASO_MINIMO).erros), /anotacoes\.json \(lista\[0\]\.texto\).*número do pixel/);
});

function criarCasoComPontaIrma() {
  const raiz = criarPastaTemporaria();
  const caso = path.join(raiz, 'caso');
  const irma = path.join(raiz, 'empresa-irma');
  fs.mkdirSync(caso);
  fs.mkdirSync(path.join(irma, 'objetivo-4-funis', 'screenshots'), { recursive: true });
  fs.writeFileSync(path.join(irma, 'objetivo-4-funis', 'screenshots', 'F01.png'), 'x');
  fs.writeFileSync(path.join(irma, '_estado.md'), 'x');
  return caso;
}

test('prints, mapa e estado de uma ponta sao conferidos a partir da pasta da ponta', () => {
  const caso = criarCasoComPontaIrma();
  const certa = { pontas: { lista: [{ pasta: '../empresa-irma', prints: ['objetivo-4-funis/screenshots/F01.png'], estado: '_estado.md' }] } };
  assert.deepStrictEqual(conferirFicha(certa, caso).erros, []);

  const faltando = { pontas: { lista: [{ pasta: '../empresa-irma', prints: ['objetivo-4-funis/screenshots/F99.png'], mapa: 'mapa-sumiu.md' }] } };
  const texto = juntar(conferirFicha(faltando, caso).erros);
  assert.match(texto, /pontas\.json.*lista\[0\]\.prints\[0\].*F99\.png/);
  assert.match(texto, /pontas\.json.*lista\[0\]\.mapa.*mapa-sumiu\.md/);
});

test('caminho de ponta e relativo a pasta da ponta, nao a do caso; ".." dentro dele e erro', () => {
  const caso = criarCasoComPontaIrma();
  // o arquivo existe na pasta da ponta, mas nao na do caso: nao pode ser achado pelo caso
  const dentroDoCaso = { pontas: { lista: [{ pasta: '../empresa-irma', prints: ['../empresa-irma/objetivo-4-funis/screenshots/F01.png'] }] } };
  assert.match(juntar(conferirFicha(dentroDoCaso, caso).erros), /pontas\.json.*prints\[0\].*\.\./);
});

test('ponta com pasta inexistente da um erro so (os arquivos dela nao repetem o erro)', () => {
  const caso = criarCasoComPontaIrma();
  const { erros } = conferirFicha({ pontas: { lista: [{ pasta: '../nada', prints: ['a/b.png'] }] } }, caso);
  assert.strictEqual(erros.length, 1);
  assert.match(erros[0], /lista\[0\]\.pasta/);
});

test('arquivo sem extensao em anuncios.criativos[] e vsls.lista[] precisa ter o .mp4', () => {
  const pasta = criarPastaTemporaria();
  fs.mkdirSync(path.join(pasta, 'criativos-anuncios'));
  fs.writeFileSync(path.join(pasta, 'criativos-anuncios', 'video-01.mp4'), 'x');
  const ficha = {
    anuncios: { criativos: [{ arquivo: 'criativos-anuncios/video-01' }, { arquivo: 'criativos-anuncios/video-02' }] },
    vsls: { lista: [{ arquivo: 'vsls-capturados/vsl-a' }] },
  };
  const texto = juntar(conferirFicha(ficha, pasta).erros);
  assert.match(texto, /anuncios\.json.*criativos\[1\]\.arquivo.*video-02\.mp4/);
  assert.match(texto, /vsls\.json.*lista\[0\]\.arquivo.*vsl-a\.mp4/);
  assert.doesNotMatch(texto, /video-01/);
});

test('arquivo sem extensao: ".." ou caminho absoluto tambem e erro', () => {
  const pasta = criarPastaTemporaria();
  const ficha = { anuncios: { criativos: [{ arquivo: '../fora/video' }, { arquivo: '/abs/video' }] } };
  const texto = juntar(conferirFicha(ficha, pasta).erros);
  assert.match(texto, /criativos\[0\]\.arquivo.*\.\./);
  assert.match(texto, /criativos\[1\]\.arquivo.*absoluto/);
});

test('nome curto (sem barra) usa a pasta padrao: criativos-anuncios/ e vsls-capturados/', () => {
  const pasta = criarPastaTemporaria();
  fs.mkdirSync(path.join(pasta, 'criativos-anuncios'));
  fs.mkdirSync(path.join(pasta, 'vsls-capturados'));
  fs.writeFileSync(path.join(pasta, 'criativos-anuncios', 'curto.mp4'), 'x');
  fs.writeFileSync(path.join(pasta, 'vsls-capturados', 'vsl-curta.mp4'), 'x');
  const boa = { anuncios: { criativos: [{ arquivo: 'curto' }] }, vsls: { lista: [{ arquivo: 'vsl-curta' }] } };
  assert.deepStrictEqual(conferirFicha(boa, pasta).erros, []);
  const ruim = { anuncios: { criativos: [{ arquivo: 'outro' }] }, vsls: { lista: [{ arquivo: 'vsl-outra' }] } };
  const texto = juntar(conferirFicha(ruim, pasta).erros);
  assert.match(texto, /criativos\[0\]\.arquivo.*criativos-anuncios\/outro\.mp4/);
  assert.match(texto, /lista\[0\]\.arquivo.*vsls-capturados\/vsl-outra\.mp4/);
});

test('arquivo com extensao ja e conferido uma vez so; criativo so com imagem nao exige video', () => {
  const pasta = criarPastaTemporaria();
  const { erros } = conferirFicha({ anuncios: { criativos: [{ arquivo: 'criativos-anuncios/x.mp4' }, { imagem: 'prints/sem-video.png' }] } }, pasta);
  assert.strictEqual(erros.filter(e => /x\.mp4/.test(e)).length, 1);
});

test('prints.porGrupo com nome curto usa originais do caso.json ou o padrao, e poe .png', () => {
  const pasta = criarPastaTemporaria();
  fs.mkdirSync(path.join(pasta, 'objetivo-4-funis', 'screenshots'), { recursive: true });
  fs.mkdirSync(path.join(pasta, 'meus-prints'));
  fs.writeFileSync(path.join(pasta, 'objetivo-4-funis', 'screenshots', 'p1.png'), 'x');
  fs.writeFileSync(path.join(pasta, 'meus-prints', 'q1.png'), 'x');

  const padrao = { prints: { porGrupo: { quiz: [{ arquivo: 'p1' }, { arquivo: 'p2' }] } } };
  const t1 = juntar(conferirFicha(padrao, pasta).erros);
  assert.match(t1, /prints\.json.*porGrupo\.quiz\[1\]\.arquivo.*objetivo-4-funis\/screenshots\/p2\.png/);
  assert.doesNotMatch(t1, /p1\.png/);

  const comOriginais = { caso: { caminhos: { originais: 'meus-prints/' } }, prints: { porGrupo: { quiz: [{ arquivo: 'q1' }, { arquivo: 'q2' }] } } };
  const t2 = juntar(conferirFicha(comOriginais, pasta).erros);
  assert.match(t2, /meus-prints\/q2\.png/);
  assert.doesNotMatch(t2, /q1\.png/);
});

test('CLI: caso-minimo imprime a confirmacao e sai com 0', () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--caso', CASO_MINIMO], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /✅ Ficha conferida/);
});

test('CLI: ficha com erro imprime ❌ e sai com 1', () => {
  const pasta = criarPastaTemporaria();
  fs.mkdirSync(path.join(pasta, 'quadro'));
  fs.writeFileSync(path.join(pasta, 'quadro', 'anuncios.json'), JSON.stringify({ criativos: [{ imagem: 'a/sumiu.png' }] }));
  const r = spawnSync(process.execPath, [SCRIPT, '--caso', pasta], { encoding: 'utf8' });
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr + r.stdout, /❌.*sumiu\.png/);
});

// "fonte" e citacao (de onde saiu o fato), nao caminho de midia: pode citar varios arquivos, com ";" ou texto livre.
test('campos "fonte..." sao citacoes: arquivo citado que nao existe nao vira erro de midia', () => {
  const ficha = fichaComFunil({
    funil: { etapas: [{ id: 'CK01', promessa: { promete: 'x', fonte: 'objetivo-4-funis/paginas-checkout.md' } }, { id: 'PV01', promessa: { fonte: 'funil-a.md; vsls-capturados/vsl-1.txt' } }] },
    produtos: { lista: [{ produto: 'P', etapas: ['CK01'], respostas: { preco: { valor: 'R$ 1', fonte: 'objetivo-4-funis/nao-existe.md' } } }] },
    anotacoes: { lista: [{ regiao: 'funis', tipo: 'nota', id: 'd1', papel: 'detalhe', prova: 'numero', alvo: 'etapa-CK01', texto: 'Custa 1 real', fonte: 'objetivo-4-funis/screenshots/sumiu.png' }] },
    concorrentes: { fonte: 'objetivo-1-concorrentes/_concorrentes.md', lista: [] },
  });
  const { erros } = conferirFicha(ficha, criarPastaTemporaria());
  assert.deepStrictEqual(erros.filter(e => /não existe/.test(e)), []);
});

test('campo de midia de verdade continua conferido mesmo perto de uma fonte', () => {
  const ficha = fichaComFunil({ funil: { etapas: [{ id: 'CK01', imagens: ['objetivo-4-funis/screenshots/sumiu.png'], promessa: { fonte: 'print sumiu.png' } }] } });
  const { erros } = conferirFicha(ficha, criarPastaTemporaria());
  assert.ok(erros.some(e => /etapas\[0\]\.imagens\[0\].*sumiu\.png.*não existe/.test(e)), juntar(erros));
});
