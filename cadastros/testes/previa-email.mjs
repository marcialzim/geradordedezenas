// Mostra como fica o e-mail, sem enviar: node cadastros/testes/previa-email.mjs AAAA-MM-DD saida.html
import { readFileSync, writeFileSync } from "node:fs";
import { carregarEmail } from "./email-simulado.mjs";
const [dia, saida] = process.argv.slice(2), ler = (a) => readFileSync(new URL("../../site/" + a, import.meta.url), "utf8");
const { ctx } = carregarEmail();
const e = ctx.montarEmail(ctx.lerConfig(ler("index.html")), JSON.parse(ler("data/boloes.json")).boloes, dia);
writeFileSync(saida, e.html.replace("{{oi}}", "Oi, Ana!"));
console.log(`${e.assunto}\n${e.previa}\n\n${e.txt}`);
