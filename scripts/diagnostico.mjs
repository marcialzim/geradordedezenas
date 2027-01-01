// Diagnóstico grátis do site no ar: o que atrapalha o Google e as IAs, do mais grave ao mais leve.
// Uso: npm run diagnostico
const BASE = "https://loteriaszimmermann.com.br";
const ROBOS = ["Googlebot", "OAI-SearchBot", "GPTBot", "PerplexityBot", "ClaudeBot"];
const falhas = [];
const anota = (peso, onde, oque) => falhas.push({ peso, onde, oque });
const abre = (url, ua = "diagnostico-do-site") => fetch(url, { redirect: "manual", headers: { "user-agent": ua }, signal: AbortSignal.timeout(20000) });
const texto = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

const robots = await (await abre(`${BASE}/robots.txt`)).text();
if (/^disallow:\s*\/\s*$/im.test(robots)) anota(1, "robots.txt", "bloqueia o site inteiro");
const mapa = await (await abre(`${BASE}/sitemap.xml`)).text();
const urls = [...mapa.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
if (!urls.length) anota(1, "sitemap.xml", "sem páginas");

const titulos = new Map();
const descricoes = new Map();
const repete = (vistos, valor, onde, nome) => {
  if (valor && vistos.has(valor)) anota(2, onde, `${nome} igual a ${vistos.get(valor)}`);
  vistos.set(valor, onde);
};
const internos = new Set();
await Promise.all(urls.map(async (url) => {
  const onde = url.slice(BASE.length);
  const r = await abre(url);
  if (r.status !== 200) return anota(1, onde, `abre com código ${r.status}`);
  const h = await r.text();
  const pega = (re) => texto(h.match(re)?.[1] ?? "");
  const titulo = pega(/<title>(.*?)<\/title>/s);
  const descricao = pega(/name="description" content="(.*?)"/s);
  if (/noindex/.test(h.match(/<meta name="robots"[^>]*>/)?.[0] ?? "") || /noindex/.test(r.headers.get("x-robots-tag") ?? "")) anota(1, onde, "pede para não aparecer no Google");
  if (!h.includes(`<link rel="canonical" href="${url}">`)) anota(1, onde, "endereço principal (canonical) errado ou ausente");
  if (!titulo) anota(1, onde, "sem título");
  if ((h.match(/<h1\b/g) ?? []).length !== 1) anota(2, onde, "precisa de um título principal (h1), e só um");
  if (!descricao || descricao.length > 165) anota(2, onde, `descrição com ${descricao.length} letras (ideal: até 165)`);
  if (onde !== "/turma" && !h.includes('property="og:image"')) anota(3, onde, "sem imagem ao compartilhar");
  for (const [img] of h.matchAll(/<img\b[^>]*>/g)) if (!/\balt=/.test(img)) anota(3, onde, "imagem sem descrição");
  for (const [, j] of h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) { try { JSON.parse(j); } catch { anota(2, onde, "dados estruturados com erro"); } }
  repete(titulos, titulo, onde, "título");
  repete(descricoes, descricao, onde, "descrição");
  for (const [, l] of h.matchAll(/<a\b[^>]*?href="(\/[^"#?]*)/g)) internos.add(l);
}));
await Promise.all([...internos].map(async (l) => { const s = (await abre(BASE + l)).status; if (s !== 200) anota(2, l, `link interno abre com código ${s}`); }));
await Promise.all(ROBOS.map(async (ua) => { const s = (await abre(`${BASE}/`, `Mozilla/5.0 (compatible; ${ua}/1.0)`)).status; if (s !== 200) anota(1, ua, `robô barrado, código ${s}`); }));

falhas.sort((a, b) => a.peso - b.peso || a.onde.localeCompare(b.onde));
console.log(`${urls.length} páginas e ${internos.size} links internos conferidos. ${falhas.length} ponto(s) a corrigir.`);
for (const f of falhas) console.log(`${["", "GRAVE", "MÉDIO", "LEVE"][f.peso]}  ${f.onde}: ${f.oque}`);
process.exitCode = falhas.some((f) => f.peso === 1) ? 1 : 0;
