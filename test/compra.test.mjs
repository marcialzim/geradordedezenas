import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker, { Contador } from "../cloudflare/worker.js";

test("data/compra.json tem um caminho conhecido", () => {
  const d = JSON.parse(readFileSync(new URL("../site/data/compra.json", import.meta.url)));
  assert.ok(["direto", "geral", "fora"].includes(d.modo), `modo: ${d.modo}`);
  assert.ok(!Number.isNaN(Date.parse(d.conferido)), "conferido precisa ser data e hora");
  if (d.modo === "fora") assert.ok(!Number.isNaN(Date.parse(d.ate)), 'modo "fora" precisa de "ate"');
});

test("todo lugar de compra tem os três botões, cada um direto para a sua lotérica", () => {
  const site = new URL("../site/", import.meta.url);
  const paginas = ["index.html", ...readdirSync(new URL("conteudo/", site)).filter((f) => f.endsWith(".html")).map((f) => "conteudo/" + f)];
  let grupos = 0;
  for (const p of paginas) {
    const html = readFileSync(new URL(p, site), "utf8");
    for (const [, , texto] of html.matchAll(/<a\b[^>]*\/bolao-caixa\/0(\d{5})"[^>]*>([^<]*)/g)) assert.match(texto, /^1311[456]( \(matriz\))?$/, `${p}: ${texto}`);
    for (const [, codigo, texto] of html.matchAll(/<a\b[^>]*\/bolao-caixa\/0(\d{5})"[^>]*>(\d{5})</g)) assert.equal(codigo, texto, p);
    for (const [grupo] of html.matchAll(/<div class="tres".*?<\/div>/g)) {
      assert.deepEqual([...grupo.matchAll(/\/bolao-caixa\/0(\d{5})"/g)].map((m) => m[1]), ["13114", "13115", "13116"], p);
      grupos++;
    }
    if (html.includes('href="#lotericas"')) assert.match(html, /id="lotericas"/, p);
    if (html.includes("/bolao-caixa/")) assert.match(html, /src="[^"]*comprar\.js"/, p);
  }
  assert.ok(grupos > 15, `${grupos} grupos`);
});

test("respostas de quem voltou do site oficial: soma por hora e só mostra as últimas 6 horas", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-31T03:10:00Z") });
  const db = new DatabaseSync(":memory:");
  const c = new Contador({ storage: { sql: { exec: (q, ...v) => { const l = db.prepare(q).all(...v); return { toArray: () => l }; } } } });
  const env = { CONTADOR: { idFromName: (n) => n, get: () => ({ fetch: (u, i) => c.fetch(new Request(u, i)) }) } };
  const S = "https://site.exemplo";
  const enviar = async (body, origin = S) => (await worker.fetch(new Request(`${S}/api/contar`, { method: "POST", body, headers: { origin } }), env)).status;
  for (const e of ["lista_direto:nao 1", "lista_direto:nao 1", "lista_direto:nao 0", "lista_geral:sim 1"]) assert.equal(await enviar(e), 204, e);
  assert.equal(await enviar("lista_direto:nao 1", "https://outro.exemplo"), 403);
  for (const e of ["lista_direto:talvez 1", "lista_outra:sim 1", "lista_direto:sim"]) assert.equal(await enviar(e), 400, e);
  const ler = async () => (await worker.fetch(new Request(`${S}/api/compra`), env)).json();
  const r = await ler();
  assert.equal(r.agora, "2026-12-31T00");
  assert.deepEqual(r.respostas, [
    { hora: "2026-12-31T00", rota: "direto", resposta: "nao", pessoas: 2 },
    { hora: "2026-12-31T00", rota: "geral", resposta: "sim", pessoas: 1 },
  ]);
  t.mock.timers.setTime(Date.parse("2026-12-31T10:10:00Z"));
  assert.deepEqual((await ler()).respostas, []);
  assert.equal((await worker.fetch(new Request(`${S}/api/compra`, { method: "POST" }), env)).status, 405);
});
