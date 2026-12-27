import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const BASE = "https://loteriaszimmermann.com.br";
const site = (p) => new URL(`../site/${p}`, import.meta.url);
const arquivo = (c) => (c.endsWith("/") ? `${c.slice(1)}index.html` : `${c.slice(1)}.html`);

test("o mapa do site lista toda página pública, com o endereço canônico certo", async () => {
  const xml = await readFile(site("sitemap.xml"), "utf8");
  const caminhos = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => { assert.ok(m[1].startsWith(BASE + "/")); return m[1].slice(BASE.length); });
  for (const c of caminhos) {
    const html = await readFile(site(arquivo(c)), "utf8");
    assert.ok(html.includes(`<link rel="canonical" href="${BASE}${c}">`), c);
    assert.doesNotMatch(html, /name="robots" content="noindex/, c);
  }
  const nomes = [...(await readdir(site("."))), ...(await readdir(site("conteudo"))).map((n) => `conteudo/${n}`)].filter((n) => n.endsWith(".html"));
  for (const n of nomes) {
    if (/name="robots" content="noindex/.test(await readFile(site(n), "utf8"))) continue;
    assert.ok(caminhos.some((c) => arquivo(c) === n), `${n} fora do sitemap.xml`);
  }
});

test("os links internos apontam para páginas que existem, sem .html", async () => {
  const nomes = ["index.html", "loterica-em-gaspar.html", ...(await readdir(site("conteudo"))).filter((n) => n.endsWith(".html")).map((n) => `conteudo/${n}`)];
  for (const n of nomes) {
    const html = await readFile(site(n), "utf8");
    for (const [, h] of html.matchAll(/<a\b[^>]*?href="(\/[^"#?]*|[^":#?$]+\.html)[^"]*"/g)) {
      assert.ok(h.startsWith("/") && !h.endsWith(".html"), `${n}: ${h}`);
      await readFile(site(arquivo(h)));
    }
    for (const [, j] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) JSON.parse(j);
  }
});
