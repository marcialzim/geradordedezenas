// Confere site/data/boloes.json. Uso: npm run boloes
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import "../site/boloes.js";

const { erros, avisos, conferido } = globalThis.Boloes;

const arquivo = process.argv[2] || fileURLToPath(new URL("../site/data/boloes.json", import.meta.url));
let dados;
try { dados = JSON.parse(fs.readFileSync(arquivo, "utf8")); }
catch (e) { console.error(`Não consegui ler ${arquivo}: ${e.message}`); process.exit(1); }
if (!Array.isArray(dados?.boloes)) { console.error('O arquivo precisa ter a lista "boloes".'); process.exit(1); }

let falhas = 0;
if (dados.boloes.length && !conferido(dados)) { falhas++; console.error('ERRO  conferido: informe o dia em que olhou os preços, como "2026-12-24"'); }
dados.boloes.forEach((b, i) => {
  const e = erros(b);
  falhas += e.length;
  e.forEach((m) => console.error(`ERRO  bolão ${i + 1}: ${m}`));
  if (!e.length) {
    avisos(b).forEach((m) => console.warn(`AVISO bolão ${i + 1}: ${m}`));
    if (Date.parse(b.encerra) <= Date.now()) console.warn(`AVISO bolão ${i + 1}: já encerrou e não aparece no site`);
  }
});
console.log(`${dados.boloes.length} bolão(ões), ${falhas} erro(s).`);
process.exit(falhas ? 1 : 0);
