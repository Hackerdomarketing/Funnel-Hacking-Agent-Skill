#!/usr/bin/env node
// Varredura da abertura da skill: olha os casos da pasta fixa "Funnel Hacking" e diz quais ja tem painel, quais precisam
// que o painel seja montado (tem ficha, falta o HTML ou ele esta velho) e quais foram pesquisados mas ainda
// nao tem ficha (a IA preenche a ficha a partir do que a pesquisa ja salvou; casos antigos sem _estado.md tambem).
// Uso:  node scripts/quadro/casos-sem-quadro.js [--raiz <pasta>] [--montar]
//   sem --raiz: usa a pasta fixa Documentos/Funnel Hacking (criada se faltar), de qualquer pasta onde for rodado.
//   --montar : roda o montador em cada caso da lista "montar", um por vez.
// So le as pastas. O unico que grava e o montador (quadro/miniaturas, o HTML do caso e a lista de casos).
const fs = require('node:fs');
const path = require('node:path');
const {
  descobrirCasos, acharQuadroNovo, listar, montarListaDeCasos, E_QUADRO_NOVO, E_QUADRO_ANTIGO, PASTAS_BRUTAS,
} = require('./montar-lista-de-casos');
const { pastaDoFunnelHacking } = require('./caminhos');

const ARQUIVOS_DE_CONTROLE = new Set(['_estado.md', '_prompt-retomada.md']);
// lixo do sistema que aparece sozinho nas pastas (nao e pesquisa)
const E_LIXO_DO_SISTEMA = /^(thumbs\.db|desktop\.ini)$/i;

function modificadoEm(arquivo) {
  try { return fs.statSync(arquivo).mtimeMs; } catch { return 0; }
}

// Fichas do caso: quadro/*.json. Devolve o mtime do mais novo, ou null se nao ha nenhuma.
function ficha(pastaDoCaso) {
  const jsons = listar(path.join(pastaDoCaso, 'quadro')).filter((i) => i.isFile() && /\.json$/i.test(i.name));
  if (!jsons.length) return null;
  return Math.max(...jsons.map((i) => modificadoEm(path.join(pastaDoCaso, 'quadro', i.name))));
}

// Tem algum material de pesquisa salvo? Nao contam: o controle da pesquisa, o que o painel gera (quadro/, HTML do
// quadro novo e paineis antigos gerados, fora das pastas de codigo bruto) e o lixo do sistema (.DS_Store, Thumbs.db...).
function temMaterial(pasta, nivel = 0) {
  for (const item of listar(pasta)) {
    if (item.name.startsWith('.') || item.name === 'node_modules' || E_LIXO_DO_SISTEMA.test(item.name)) continue;
    if (item.isDirectory()) {
      if (nivel === 0 && item.name === 'quadro') continue;
      if (temMaterial(path.join(pasta, item.name), nivel + 1)) return true;
    } else if (item.isFile()) {
      if (nivel === 0 && ARQUIVOS_DE_CONTROLE.has(item.name)) continue;
      if (E_QUADRO_NOVO.test(item.name)) continue;
      if (E_QUADRO_ANTIGO.test(item.name) && !PASTAS_BRUTAS.has(path.basename(pasta))) continue;
      return true;
    }
  }
  return false;
}

function casosSemQuadro(raiz) {
  const raizAbsoluta = path.resolve(raiz);
  const { visiveis } = descobrirCasos(raizAbsoluta);
  const resultado = { montar: [], preencher: [], ok: [], semMaterial: [] };
  for (const id of [...visiveis].sort()) {
    const pasta = path.join(raizAbsoluta, ...id.split('/'));
    const dataDaFicha = ficha(pasta);
    if (dataDaFicha !== null) {
      const html = acharQuadroNovo(pasta);
      const velho = !html || modificadoEm(path.join(pasta, html)) < dataDaFicha;
      resultado[velho ? 'montar' : 'ok'].push(id);
      continue;
    }
    if (temMaterial(pasta)) resultado.preencher.push(id);
    else resultado.semMaterial.push(id);
  }
  return resultado;
}

// ---------------------------------------------------------------- linha de comando
function lerArgumentos(argumentos) {
  const opcoes = { montar: false, raiz: null, erro: null };
  for (let i = 0; i < argumentos.length; i++) {
    const a = argumentos[i];
    if (a === '--montar') opcoes.montar = true;
    else if (a === '--raiz') {
      const valor = argumentos[++i];
      if (!valor || valor.startsWith('--')) { opcoes.erro = 'faltou a pasta depois de --raiz.'; break; }
      opcoes.raiz = valor;
    } else { opcoes.erro = `não entendi "${a}".`; break; }
  }
  return opcoes;
}

function imprimirLista(titulo, lista) {
  console.log(`${titulo} (${lista.length})`);
  for (const caso of lista) console.log(`  ${caso}`);
  if (!lista.length) console.log('  (nenhum)');
}

async function principal(argumentos) {
  const opcoes = lerArgumentos(argumentos);
  if (opcoes.erro) {
    console.error(`Erro: ${opcoes.erro}\nUso: node scripts/quadro/casos-sem-quadro.js [--raiz <pasta>] [--montar]`);
    return 2;
  }
  const raiz = path.resolve(opcoes.raiz || pastaDoFunnelHacking());
  let ehPasta = false;
  try { ehPasta = fs.statSync(raiz).isDirectory(); } catch { /* ehPasta continua false */ }
  if (!ehPasta) {
    console.error(`Erro: não achei a pasta ${raiz}.\nConfira o caminho passado em --raiz (sem --raiz, a varredura usa Documentos/Funnel Hacking).`);
    return 2;
  }

  const r = casosSemQuadro(raiz);
  imprimirLista('Para montar (tem ficha, falta o painel ou ele está mais velho que a ficha)', r.montar);
  imprimirLista('Para preencher (pesquisado, mas ainda sem ficha: a IA preenche a partir do que já foi salvo)', r.preencher);
  imprimirLista('Em dia (o painel está atualizado)', r.ok);
  if (r.semMaterial.length) imprimirLista('Sem material salvo (nada para preencher)', r.semMaterial);

  if (!opcoes.montar) return 0;
  if (!r.montar.length) { console.log('\nNenhum painel para montar.'); return 0; }

  const { montarQuadro } = require('./montar-quadro');
  const montados = [];
  const comProblema = [];
  console.log('');
  for (const caso of r.montar) {
    console.log(`Montando ${caso}…`);
    try {
      const { arquivo, erros, avisos } = await montarQuadro({ caso: path.join(raiz, ...caso.split('/')), raiz, atualizarLista: false });
      (avisos || []).forEach((a) => console.log(`  ⚠️  ${a}`));
      if (erros.length) {
        erros.forEach((e) => console.log(`  ❌ ${e}`));
        console.log('  ❌ (a ficha precisa de correção — veja as mensagens acima)');
        comProblema.push(caso);
      } else {
        console.log(`  ✅ ${arquivo}`);
        montados.push(caso);
      }
    } catch (erro) {
      console.log(`  ❌ ${erro.message}`);
      console.log('  ❌ (a ficha precisa de correção — veja as mensagens acima)');
      comProblema.push(caso);
    }
  }
  // a lista de todos os casos e refeita uma vez so, no fim (nao a cada caso)
  if (montados.length) {
    try {
      const lista = montarListaDeCasos(raiz);
      console.log(`\n✅ Lista de casos: ${lista.arquivo}`);
      lista.avisos.forEach((a) => console.log(`  ⚠️  ${a}`));
    } catch (erro) {
      console.log(`\n⚠️  A lista de casos não foi refeita: ${erro.message}`);
    }
  }
  console.log(`\nResumo: ${montados.length} painel(is) montado(s), ${comProblema.length} com problema.`);
  if (comProblema.length) console.log(`Com problema (corrigir a ficha e rodar de novo): ${comProblema.join(', ')}`);
  if (r.preencher.length) console.log(`Ainda para preencher a ficha: ${r.preencher.join(', ')}`);
  return 0;
}

module.exports = { casosSemQuadro };

if (require.main === module) {
  principal(process.argv.slice(2)).then((codigo) => { process.exitCode = codigo; }, (erro) => {
    console.error(`Erro: ${erro.message}`);
    process.exitCode = 1;
  });
}
