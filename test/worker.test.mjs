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
