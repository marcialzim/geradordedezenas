// Testa o formulário do site num navegador, com um serviço falso no lugar do Google.
// Precisa do Playwright (npm i playwright && npx playwright install chromium).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { carregar } from "./planilha-simulada.mjs";

const raiz = new URL("../../site/", import.meta.url);
let navegador, site, servico, planilha, modo, chamadas, corpos;
const ouvir = (s) => new Promise((ok) => s.listen(0, "127.0.0.1", () => ok(`http://127.0.0.1:${s.address().port}`)));
let urlSite, urlServico, comEndereco = true;

before(async () => {
  servico = http.createServer((req, res) => {
    // Outra origem, com redirecionamento e sem responder à consulta prévia, como o Apps Script
    if (req.url.startsWith("/eco")) return res.writeHead(200, { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }).end(decodeURIComponent(req.url.split("?")[1]));
    if (req.method !== "POST") return res.writeHead(405).end();
    let corpo = "";
    req.on("data", (d) => (corpo += d)).on("end", () => {
      chamadas++; corpos.push(corpo);
      if (modo === "fora") return res.writeHead(500).end("erro");
      const r = modo === "ocupada" ? { ok: false } : planilha.postCru(corpo);
      if (modo === "grava-e-cai") return req.socket.destroy();
      res.writeHead(302, { Location: "/eco?" + encodeURIComponent(JSON.stringify(r)), "Access-Control-Allow-Origin": "*" }).end();
    });
  });
  urlServico = await ouvir(servico);
  site = http.createServer((req, res) => {
    if (req.url === "/") {
      const html = readFileSync(new URL("index.html", raiz), "utf8");
      return res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(html.replace(/leadEndpoint:"[^"]*"/, `leadEndpoint:"${comEndereco ? urlServico : ""}"`));
    }
    res.writeHead(200, { "Content-Type": "application/json" }).end(req.url === "/megasena.json" ? readFileSync(new URL("megasena.json", raiz)) : "");
  });
  urlSite = await ouvir(site);
  navegador = await chromium.launch();
});
after(async () => { await navegador?.close(); site?.close(); servico?.close(); });

async function abrir({ semArmazenamento = false } = {}) {
  planilha = carregar(); modo = "ok"; chamadas = 0; corpos = [];
  const ctx = await navegador.newContext();
  const pg = await ctx.newPage();
  pg.erros = [];
  pg.on("pageerror", (e) => pg.erros.push(e.message));
  if (semArmazenamento) await pg.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error("bloqueado"); }; });
  await pg.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await pg.goto(urlSite);
  await pg.click("#ageYes");
  return pg;
}
async function cadastrar(pg, mensagens = true) {
  await pg.click("#accBtn");
  await pg.fill("#cNome", "Maria Teste"); await pg.fill("#cWa", "(47) 90000-0000"); await pg.fill("#cMail", "maria@example.com");
  await pg.check("#c18"); await pg.check("#cTermos"); if (mensagens) await pg.check("#cLgpd");
  await pg.click('#cadForm button[type="submit"]');
  await pg.waitForSelector("#dlgCad", { state: "hidden" });
}
const fila = (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem("lz_fila") || "[]").length);
const ate = async (f, oque) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)); } assert.fail("não aconteceu: " + oque); };
const tentarDeNovo = (pg) => pg.evaluate(() => { dispatchEvent(new Event("online")); });

test("com autorização, o cadastro chega à planilha e sai da fila", async () => {
  const pg = await abrir(); await cadastrar(pg);
  await ate(async () => planilha.linhas.length === 2 && (await fila(pg)) === 0, "gravar e esvaziar a fila");
  assert.deepEqual(Object.keys(JSON.parse(corpos[0])).sort(), ["aceitouTermos", "autorizadoEm", "cidade", "email", "id", "maiorDe18", "nome", "recebeMensagens", "versaoPolitica", "whatsapp"]);
  assert.deepEqual(pg.erros, []);
});

test("sem autorização, nada é enviado", async () => {
  const pg = await abrir(); await cadastrar(pg, false); await tentarDeNovo(pg);
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(chamadas, 0); assert.equal(await fila(pg), 0);
  assert.equal(await pg.textContent("#accBtn"), "Olá, Maria");
});

for (const falha of ["fora", "ocupada", "grava-e-cai"]) test(`falha "${falha}": fica na fila, sobrevive ao recarregar e chega uma única vez`, async () => {
  const pg = await abrir(); modo = falha; await cadastrar(pg);
  await ate(() => chamadas > 0, "primeira tentativa"); await new Promise((r) => setTimeout(r, 200));
  assert.equal(await fila(pg), 1);
  modo = "ok"; await pg.reload();
  await ate(async () => (await fila(pg)) === 0, "reenvio");
  assert.equal(planilha.linhas.length, 2);
});

test("navegador que não guarda dados: tenta de novo com a página aberta", async () => {
  const pg = await abrir({ semArmazenamento: true }); modo = "fora"; await cadastrar(pg);
  await ate(() => chamadas > 0, "primeira tentativa"); await new Promise((r) => setTimeout(r, 200));
  modo = "ok"; await tentarDeNovo(pg);
  await ate(() => planilha.linhas.length === 2, "reenvio");
});

test("Apagar meus dados também tira o cadastro da fila", async () => {
  const pg = await abrir(); modo = "fora"; await cadastrar(pg);
  await ate(() => chamadas > 0, "primeira tentativa"); await new Promise((r) => setTimeout(r, 200));
  await pg.click("#accBtn"); await pg.click("#accDel");
  modo = "ok"; await tentarDeNovo(pg); await new Promise((r) => setTimeout(r, 400));
  assert.equal(await fila(pg), 0); assert.equal(planilha.linhas.length, 0);
});

test("a Política de privacidade acompanha o destino configurado", async () => {
  const ler = async () => { const pg = await abrir(); await pg.click('footer [data-doc="priv"]'); return pg.textContent("#docB"); };
  const com = await ler();
  assert.match(com, /planilha do Google/); assert.match(com, /fora do Brasil/); assert.match(com, /26 de dezembro de 2026/);
  comEndereco = false;
  const sem = await ler(); comEndereco = true;
  assert.match(sem, /não são enviados à lotérica/); assert.doesNotMatch(sem, /planilha do Google/);
});
