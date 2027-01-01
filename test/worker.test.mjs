import test from "node:test";
import assert from "node:assert/strict";
import worker from "../cloudflare/worker.js";

const pedir = (caminho, init) => worker.fetch(new Request(`https://site.exemplo${caminho}`, init));

test("repassa só as loterias conhecidas", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async (u) => Response.json({ u }));
  assert.match((await (await pedir("/api/caixa/megasena/3099")).json()).u, /caixa\.gov\.br\/portaldeloterias\/api\/megasena\/3099$/);
  for (const c of ["/api/caixa/", "/api/caixa/outra", "/api/caixa/megasena/../x", "/api/caixa/megasena/0", "/api/caixa/megasenax", "/nada"])
    assert.equal((await pedir(c)).status, 404, c);
  assert.equal((await pedir("/api/caixa/quina", { method: "POST" })).status, 405);
  assert.equal(f.mock.callCount(), 1);
});

test("tenta o segundo servidor e responde 502 quando os dois recusam", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async (u) => (u.includes("servicebus3") ? new Response("<html>", { status: 403 }) : Response.json({ numero: 1 })));
  assert.equal((await pedir("/api/caixa/quina")).status, 200);
  f.mock.mockImplementation(async () => new Response("<html>", { status: 403 }));
  const r = await pedir("/api/caixa/quina");
  assert.equal(r.status, 502);
  assert.equal((await r.json()).erros.length, 2);
});

test("uma resposta da CAIXA serve a todos por alguns minutos; erro não é guardado", async (t) => {
  const guardadas = new Map();
  globalThis.caches = { default: { match: async (k) => guardadas.get(k)?.clone(), put: async (k, r) => void guardadas.set(k, r) } };
  t.after(() => delete globalThis.caches);
  const ctx = { waitUntil() {} };
  const chamar = (c) => worker.fetch(new Request(`https://site.exemplo${c}`), {}, ctx);
  const f = t.mock.method(globalThis, "fetch", async () => new Response("", { status: 403 }));
  assert.equal((await chamar("/api/caixa/quina")).status, 502);
  f.mock.mockImplementation(async () => Response.json({ numero: 7 }));
  assert.equal((await (await chamar("/api/caixa/quina")).json()).numero, 7);
  const antes = f.mock.callCount();
  assert.equal((await (await chamar("/api/caixa/quina?x=1")).json()).numero, 7);
  assert.equal(f.mock.callCount(), antes);
});
