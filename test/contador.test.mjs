import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import worker, { Contador } from "../cloudflare/worker.js";
import { numeros } from "../cloudflare/contador.js";

const novoEnv = () => {
  const db = new DatabaseSync(":memory:");
  const sql = { exec: (q, ...v) => { const linhas = db.prepare(q).all(...v); return { toArray: () => linhas }; } };
  const c = new Contador({ storage: { sql } });
  return { CONTADOR: { idFromName: (n) => n, get: () => ({ fetch: (u, i) => c.fetch(new Request(u, i)) }) } };
};
const SITE = "https://site.exemplo";
const enviar = (env, body, origin = SITE) => worker.fetch(new Request(`${SITE}/api/contar`, { method: "POST", body, headers: { origin } }), env);
const ler = async (env) => (await numeros(new Request(`${SITE}/api/numeros`, { headers: { authorization: "Bearer teste" } }), env, createHash("sha256").update("teste").digest("hex"))).json();

test("soma visitas, pessoas e cliques no dia de Brasília", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-25T02:30:00Z") });
  const env = novoEnv();
  for (const e of ["visita 1", "visita 0", "visita 1", "clique 1", "clique 0", "story 1", "story 0", "rede:facebook 1", "rede:facebook 0", "clique_rede:facebook 1", "insta 1", "clique_insta 1", "google 1"]) assert.equal((await enviar(env, e)).status, 204);
  t.mock.timers.setTime(new Date("2026-12-25T03:00:00Z").getTime());
  await enviar(env, "clique 1");
  const r = await ler(env);
  assert.equal(r.hoje, "2026-12-25");
  assert.deepEqual(r.dias.map((d) => ({ ...d })), [
    { dia: "2026-12-25", visitas: 0, pessoas: 0, cliques: 1, clicaram: 1, stories: 0, dos_stories: 0 },
    { dia: "2026-12-24", visitas: 3, pessoas: 2, cliques: 2, clicaram: 1, stories: 2, dos_stories: 1 },
  ]);
  assert.deepEqual(r.redes.map((d) => ({ ...d })), [
    { dia: "2026-12-24", rede: "facebook", visitas: 2, pessoas: 1, cliques: 1, clicaram: 1 },
    { dia: "2026-12-24", rede: "google", visitas: 1, pessoas: 1, cliques: 0, clicaram: 0 },
    { dia: "2026-12-24", rede: "instagram", visitas: 1, pessoas: 1, cliques: 1, clicaram: 1 },
  ]);
});

test("passos do cadastro têm contagem própria, fora das visitas", async () => {
  const env = novoEnv();
  for (const e of ["passo:gerou 1", "passo:gerou 0", "passo:form 1", "passo:cadastro 1", "passo:avisos 1"]) assert.equal((await enviar(env, e)).status, 204);
  assert.equal((await enviar(env, "passo:outro 1")).status, 400);
  const r = await ler(env);
  assert.deepEqual(r.dias, []);
  assert.deepEqual(r.passos.map((p) => [p.passo, p.vezes, p.pessoas]), [["avisos", 1, 1], ["cadastro", 1, 1], ["form", 1, 1], ["gerou", 2, 1]]);
});

test("recusa pedidos de outros sites e textos desconhecidos", async () => {
  const env = novoEnv();
  assert.equal((await enviar(env, "visita 1", "https://outro.exemplo")).status, 403);
  for (const e of ["", "visita", "visita 2", "visita 1; DROP TABLE dias", "rede:orkut 1", "rede: 1"]) assert.equal((await enviar(env, e)).status, 400, e);
  assert.equal((await worker.fetch(new Request(`${SITE}/api/contar`), env)).status, 405);
  assert.deepEqual((await ler(env)).dias, []);
});

test("os números só saem com a chave", async () => {
  for (const headers of [{}, { authorization: "Bearer errada" }])
    assert.equal((await worker.fetch(new Request(`${SITE}/api/numeros`, { headers }), novoEnv())).status, 401);
});

test("tabela antiga ganha as colunas das origens sem perder os números", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE dias (dia TEXT PRIMARY KEY, visitas INTEGER NOT NULL DEFAULT 0, pessoas INTEGER NOT NULL DEFAULT 0, cliques INTEGER NOT NULL DEFAULT 0, clicaram INTEGER NOT NULL DEFAULT 0)");
  db.exec("INSERT INTO dias VALUES ('2026-12-25', 17, 8, 4, 1)");
  const sql = { exec: (q, ...v) => { const linhas = db.prepare(q).all(...v); return { toArray: () => linhas }; } };
  for (let i = 0; i < 2; i++) new Contador({ storage: { sql } });
  assert.deepEqual({ ...db.prepare("SELECT * FROM dias").get() }, { dia: "2026-12-25", visitas: 17, pessoas: 8, cliques: 4, clicaram: 1, stories: 0, dos_stories: 0, google: 0, do_google: 0, insta: 0, do_insta: 0, insta_cliques: 0, insta_clicaram: 0 });
});

test("o que já estava contado do Google e do Instagram passa para a divisão por rede, uma vez só", () => {
  const db = new DatabaseSync(":memory:");
  const sql = { exec: (q, ...v) => { const linhas = db.prepare(q).all(...v); return { toArray: () => linhas }; } };
  new Contador({ storage: { sql } });
  db.exec("INSERT INTO dias (dia, google, do_google, insta, do_insta, insta_cliques, insta_clicaram) VALUES ('2026-12-27', 3, 2, 5, 4, 2, 1)");
  for (let i = 0; i < 2; i++) new Contador({ storage: { sql } });
  assert.deepEqual(db.prepare("SELECT * FROM redes ORDER BY rede").all().map((d) => ({ ...d })), [
    { dia: "2026-12-27", rede: "google", visitas: 3, pessoas: 2, cliques: 0, clicaram: 0 },
    { dia: "2026-12-27", rede: "instagram", visitas: 5, pessoas: 4, cliques: 2, clicaram: 1 },
  ]);
});
