// Testa o pixel do Meta num navegador, com um Meta falso. Nada sai para a internet.
// Precisa do Playwright (npm i playwright && npx playwright install chromium).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const SITE = "https://site.exemplo/", TIPOS = { html: "text/html; charset=utf-8", js: "text/javascript", json: "application/json", css: "text/css" };
const raiz = new URL("../site/", import.meta.url);
// Imita o fbevents.js: atende a fila, respeita o consentimento e cria o cookie _fbp.
const META = `(()=>{let ok=true;const f=(...a)=>{chamadas.push(a);if(a[0]==="consent")ok=a[1]==="grant";if(a[0]==="init")document.cookie="_fbp=x; path=/";if(a[0]==="track"&&ok)enviados.push(a[1])};
globalThis.chamadas=[];globalThis.enviados=[];const q=fbq.queue;fbq.callMethod=f;q.forEach(a=>f(...a))})()`;

let navegador;
before(async () => { navegador = await chromium.launch(); });
after(() => navegador.close());

async function abrir({ pixel = "123456", aparelho = {}, caminho = "" } = {}) {
  const ctx = await navegador.newContext({ ...aparelho });
  const pedidosMeta = [], erros = [], compras = [];
  await ctx.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (/facebook/.test(u.host)) { pedidosMeta.push(u.href); return r.fulfill({ contentType: "text/javascript", body: META }); }
    if (u.host === "www.loteriasonline.caixa.gov.br") { compras.push(u.href); return r.fulfill({ status: 204 }); }
    if (u.origin + "/" !== SITE) return r.abort();
    if (u.pathname === "/api/contar") return r.fulfill({ status: 204 });
    const nome = u.pathname.slice(1) || "index.html";
    try {
      let corpo = await readFile(new URL(nome, raiz));
      if (nome === "anuncio.js") corpo = String(corpo).replace(/PIXEL_META = "\d*"/, `PIXEL_META = "${pixel}"`);
      return r.fulfill({ contentType: TIPOS[nome.split(".").pop()] ?? "application/octet-stream", body: corpo });
    } catch { return r.fulfill({ status: 404 }); }
  });
  const pg = await ctx.newPage();
  pg.on("pageerror", (e) => erros.push(e.message));
  await pg.goto(SITE + caminho);
  return { pg, ctx, pedidosMeta, erros, compras };
}
const enviados = (pg) => pg.evaluate(() => globalThis.enviados ?? []);
const politica = (pg) => pg.evaluate(() => { document.querySelector('footer [data-doc="priv"]').click(); const t = document.getElementById("docB").textContent; document.getElementById("dlgDoc").close(); return t; });

test("sem número de pixel, o site fica como está", async () => {
  const { pg, pedidosMeta, erros } = await abrir({ pixel: "" });
  assert.match(await pg.textContent("#age"), /não usa cookies de publicidade/);
  await pg.click("#ageYes");
  assert.equal(await pg.locator("#avisoAnuncio, [data-cookies-anuncio]").count(), 0);
  assert.match(await politica(pg), /Não usamos cookies de publicidade/);
  await pg.click("#cxTop");
  assert.deepEqual([pedidosMeta, erros], [[], []]);
});

test("nada vai ao Meta antes dos 18 anos e do aceite, nem depois da recusa", async () => {
  const { pg, ctx, pedidosMeta, erros } = await abrir();
  assert.equal(await pg.locator("#avisoAnuncio").count(), 0);
  await pg.click("#ageYes");
  await pg.click("#avisoAnuncio >> text=Recusar");
  await pg.click("#cxTop");
  await pg.reload();
  assert.equal(await pg.locator("#avisoAnuncio").count(), 0);
  assert.match(await politica(pg), /pixel do Meta recebe/);
  assert.deepEqual([pedidosMeta, erros, await ctx.cookies()], [[], [], []]);
});

test("com o aceite, conta a visita e um toque em Comprar; a compra abre igual", async () => {
  const { pg, erros, compras } = await abrir();
  await pg.click("#ageYes");
  await pg.click("#avisoAnuncio >> text=Aceitar");
  await pg.waitForFunction(() => globalThis.enviados?.length === 1);
  await pg.click("#cxTop"); await pg.click("#cxTop");
  assert.deepEqual(await enviados(pg), ["PageView", "InitiateCheckout"]);
  assert.deepEqual((await pg.evaluate(() => chamadas))[0], ["set", "autoConfig", false, "123456"]);
  assert.ok(compras.length > 0);
  assert.deepEqual(erros, []);
});

test("quem muda de ideia deixa de ser medido e perde o cookie", async () => {
  const { pg, ctx } = await abrir();
  await pg.click("#ageYes");
  await pg.click("#avisoAnuncio >> text=Aceitar");
  await pg.waitForFunction(() => document.cookie.includes("_fbp"));
  await pg.click("footer [data-cookies-anuncio]");
  await pg.click("#avisoAnuncio >> text=Recusar");
  await pg.click("#cxTop");
  assert.deepEqual(await enviados(pg), ["PageView"]);
  assert.deepEqual(await ctx.cookies(), []);
});

test("no iPhone, a espera antes da compra continua", async () => {
  const { pg, compras } = await abrir({ aparelho: devices["iPhone 15"] });
  await pg.click("#ageYes");
  await pg.click("#avisoAnuncio >> text=Aceitar");
  await pg.waitForFunction(() => globalThis.enviados?.length === 1);
  await pg.click("#cxTop");
  assert.equal(await pg.textContent("#cxTop"), "Abrindo…");
  await pg.waitForTimeout(1000);
  assert.equal(compras.length, 0);
  await pg.waitForTimeout(1000);
  assert.equal(compras.length, 1);
  assert.deepEqual(await enviados(pg), ["PageView", "InitiateCheckout"]);
});

test("nos guias, só mede quem já confirmou 18 anos", async () => {
  const { pg, pedidosMeta, erros } = await abrir({ caminho: "conteudo/guia-quina.html" });
  assert.equal(await pg.locator("#avisoAnuncio").count(), 0);
  await pg.evaluate(() => localStorage.setItem("lz_18", "true"));
  await pg.reload();
  await pg.click("#avisoAnuncio >> text=Aceitar");
  await pg.waitForFunction(() => globalThis.enviados?.length === 1);
  assert.deepEqual([pedidosMeta.length, erros], [1, []]);
});
