#!/usr/bin/env node
// Imprime (e cria, se faltar) a pasta fixa onde mora toda a pesquisa e todos os paineis: Documentos/Funnel Hacking.
// A IA roda isto ao iniciar a skill para saber o caminho completo.
// Uso:  node scripts/quadro/pasta-do-funnel-hacking.js
const { pastaDoFunnelHacking } = require('./caminhos');

try {
  console.log(pastaDoFunnelHacking());
} catch (erro) {
  console.error(`Erro: não consegui criar a pasta Funnel Hacking: ${erro.message}`);
  process.exitCode = 1;
}
