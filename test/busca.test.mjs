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
    // A página da Turma é usada no YouTube: a imagem de compartilhar, que fala em comprar bolão, não entra nela
    if (c !== "/turma") assert.ok(html.includes(`<meta property="og:image" content="${BASE}/img/compartilhar.jpg">`), `${c} sem imagem ao compartilhar`);
    const descricao = html.match(/name="description" content="(.*?)"/)[1];
    assert.ok(descricao.length <= 165, `${c}: descrição com ${descricao.length} letras`);
  }
  const nomes = [...(await readdir(site("."))), ...(await readdir(site("conteudo"))).map((n) => `conteudo/${n}`)].filter((n) => n.endsWith(".html"));
  for (const n of nomes) {
    if (/name="robots" content="noindex/.test(await readFile(site(n), "utf8"))) continue;
    assert.ok(caminhos.some((c) => arquivo(c) === n), `${n} fora do sitemap.xml`);
  }
});

test("os links internos apontam para páginas que existem, sem .html", async () => {
  const nomes = ["index.html", "loterica-em-gaspar.html", "turma.html", ...(await readdir(site("conteudo"))).filter((n) => n.endsWith(".html")).map((n) => `conteudo/${n}`)];
  for (const n of nomes) {
    const html = await readFile(site(n), "utf8");
    for (const [, h] of html.matchAll(/<a\b[^>]*?href="(\/[^"#?]*|[^":#?$]+\.html)[^"]*"/g)) {
      assert.ok(h.startsWith("/") && !h.endsWith(".html"), `${n}: ${h}`);
      await readFile(site(arquivo(h)));
    }
    for (const [, j] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) JSON.parse(j);
  }
});

test("o exemplo de fechamento cumpre a garantia de quadra que a página promete", async () => {
  const html = await readFile(site("conteudo/fechamento-de-loteria.html"), "utf8");
  const dezenas = [...html.matchAll(/<span class="ball">(\d\d)<\/span>/g)].map((m) => m[1]);
  const jogos = [...html.matchAll(/<td>Jogo \d<\/td><td>([\d ]+)<\/td>/g)].map((m) => m[1].split(" "));
  assert.equal(new Set(dezenas).size, 10);
  assert.equal(jogos.length, 3);
  for (const j of jogos) assert.ok(new Set(j).size === 6 && j.every((n) => dezenas.includes(n)));
  let sorteios = 0;
  for (let m = 0; m < 1 << 10; m++) {
    const s = dezenas.filter((_, i) => m & (1 << i));
    if (s.length !== 6) continue;
    sorteios++;
    assert.ok(jogos.some((j) => j.filter((n) => s.includes(n)).length >= 4), s.join(" "));
  }
  assert.equal(sorteios, 210);
});

test("a página da Turma, usada no YouTube, só leva ao canal e ao mapa", async () => {
  const html = await readFile(site("turma.html"), "utf8");
  const destinos = [...html.matchAll(/<a\b[^>]*?href="([^"]+)"/g)].map((m) => new URL(m[1], BASE).hostname);
  assert.deepEqual([...new Set(destinos)].sort(), ["maps.google.com", "www.youtube.com"]);
  assert.doesNotMatch(html, /comprar\.js|loteriasonline|wa\.me|data-alterna/);
});

test("a página dos números da Mega da Virada bate com o histórico dos sorteios", async () => {
  const html = await readFile(site("conteudo/numeros-mega-da-virada.html"), "utf8");
  const historico = JSON.parse(await readFile(site("megasena.json"), "utf8"));
  const pad = (n) => String(n).padStart(2, "0");
  const linhas = [...html.matchAll(/<tr><td><b>20\d\d<\/b><\/td><td>(\d+)<\/td><td>([\d ]+)<\/td>/g)];
  assert.equal(linhas.length, 17);
  const vezes = Array(61).fill(0);
  for (const [, concurso, dezenas] of linhas) {
    const real = historico[concurso - 1][2];
    assert.equal(dezenas, real.map(pad).join(" "), concurso);
    for (const n of real) vezes[n]++;
  }
  const com = (k) => vezes.flatMap((v, n) => (n && v === k ? [pad(n)] : []));
  const nunca = html.match(/<p id="nunca">(.*?)<\/p>/)[1];
  assert.deepEqual([...nunca.matchAll(/>(\d\d)</g)].map((m) => m[1]), com(0));
  for (const k of [1, 2, 3, 4, 5]) assert.ok(html.includes(`<tr><td><b>${k}</b></td><td>${com(k).join(" · ")}</td></tr>`), `${k} vezes`);
  assert.equal(com(1).length + com(2).length + com(3).length + com(4).length + com(5).length + com(0).length, 60);
});

test("cada página de conteúdo mostra autor e data, iguais aos dados para o Google", async () => {
  for (const n of (await readdir(site("conteudo"))).filter((x) => x.endsWith(".html") && x !== "index.html")) {
    const html = await readFile(site(`conteudo/${n}`), "utf8");
    const artigos = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1])).filter((d) => d["@type"] === "Article");
    assert.equal(artigos.length, 1, n);
    const [a] = artigos;
    const linha = html.match(/<p class="by">(.*?)<\/p>/)?.[1] ?? "";
    assert.ok(linha.includes(a.author.name), n);
    const datas = [...linha.matchAll(/<time datetime="([\d-]+)">(\d\d)\/(\d\d)\/(\d{4})<\/time>/g)].map((m) => { assert.equal(m[1], `${m[4]}-${m[3]}-${m[2]}`); return m[1]; });
    assert.equal(datas[0], a.datePublished, n);
    // A página das dezenas se atualiza sozinha a cada sorteio e não informa uma data fixa
    if (a.dateModified) assert.equal(datas[1] ?? datas[0], a.dateModified, n);
    else assert.match(linha, /depois de cada sorteio/, n);
    assert.ok(!a.dateModified || a.dateModified >= a.datePublished, n);
  }
});
