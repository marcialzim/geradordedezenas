// Conta, por dia, as visitas ao site e os cliques em comprar bolão.
// Guarda só totais: nenhum IP, nome ou identificador de quem visita.

// SHA-256 da chave do painel. A chave só existe no link do painel, nunca aqui.
// Para trocar: gere uma chave longa e aleatória e ponha aqui o SHA-256 dela.
export const CHAVE_SHA256 = "85c0800d975f0ce76e3b05c951cf039cb40f7c3987acbdd5be23131f2b118951";

const REDES = "instagram|facebook|whatsapp|google|tiktok|youtube|x|email|outros|direto";
const EVENTO = new RegExp(`^(visita|clique|story|google|insta|clique_insta|(rede|clique_rede):(${REDES})) ([01])$`);
// Quem voltou do site oficial diz se os bolões apareceram (site/comprar.js)
const LISTA = /^lista_(direto|geral):(sim|nao) ([01])$/;
// Caminho do cadastro: usou o gerador, abriu o formulário, concluiu, autorizou avisos
const PASSO = /^passo:(gerou|form|cadastro|avisos) ([01])$/;
const horaBrasilia = (ms) => new Date(ms - 3 * 36e5).toISOString().slice(0, 13); // AAAA-MM-DDTHH
// Avisos da versão anterior de site/contar.js, que ainda pode estar guardada no navegador de alguém
const ANTIGOS = { google: ["rede", "google"], insta: ["rede", "instagram"], clique_insta: ["clique_rede", "instagram"] };
const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD

export class Contador {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS dias (
      dia TEXT PRIMARY KEY,
      visitas INTEGER NOT NULL DEFAULT 0,
      pessoas INTEGER NOT NULL DEFAULT 0,
      cliques INTEGER NOT NULL DEFAULT 0,
      clicaram INTEGER NOT NULL DEFAULT 0)`);
    // Colunas criadas depois da primeira versão: quem já tem a tabela ganha as que faltam, com zero.
    const tem = this.sql.exec("PRAGMA table_info(dias)").toArray().map((c) => c.name);
    for (const c of ["stories", "dos_stories", "google", "do_google", "insta", "do_insta", "insta_cliques", "insta_clicaram"])
      if (!tem.includes(c)) this.sql.exec(`ALTER TABLE dias ADD COLUMN ${c} INTEGER NOT NULL DEFAULT 0`);
    // Por rede social: uma linha por dia e rede. Começa com o que as colunas google e insta já tinham.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS redes (
      dia TEXT NOT NULL,
      rede TEXT NOT NULL,
      visitas INTEGER NOT NULL DEFAULT 0,
      pessoas INTEGER NOT NULL DEFAULT 0,
      cliques INTEGER NOT NULL DEFAULT 0,
      clicaram INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (dia, rede))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS listas (
      hora TEXT NOT NULL, rota TEXT NOT NULL, resposta TEXT NOT NULL,
      respostas INTEGER NOT NULL DEFAULT 0, pessoas INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (hora, rota, resposta))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS passos (
      dia TEXT NOT NULL, passo TEXT NOT NULL,
      vezes INTEGER NOT NULL DEFAULT 0, pessoas INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (dia, passo))`);
    this.sql.exec("INSERT OR IGNORE INTO redes SELECT dia, 'google', google, do_google, 0, 0 FROM dias WHERE google > 0");
    this.sql.exec("INSERT OR IGNORE INTO redes SELECT dia, 'instagram', insta, do_insta, insta_cliques, insta_clicaram FROM dias WHERE insta > 0 OR insta_cliques > 0");
  }

  /** Respostas das últimas 6 horas, para a vigia da compra (docs/vigia-da-compra.md). */
  respostas() {
    return this.sql.exec("SELECT hora, rota, resposta, pessoas FROM listas WHERE hora >= ? ORDER BY hora DESC, rota, resposta", horaBrasilia(Date.now() - 6 * 36e5)).toArray();
  }

  somar(tabela, chave, [total, unicos], primeira) {
    const nomes = Object.keys(chave).join(", ");
    this.sql.exec(
      `INSERT INTO ${tabela} (${nomes}, ${total}, ${unicos}) VALUES (${Object.keys(chave).map(() => "?").join(", ")}, 1, ?)
       ON CONFLICT (${nomes}) DO UPDATE SET ${total} = ${total} + 1, ${unicos} = ${unicos} + excluded.${unicos}`,
      ...Object.values(chave), primeira);
  }

  async fetch(req) {
    if (req.method === "POST") {
      const texto = await req.text(), lista = LISTA.exec(texto), passo = PASSO.exec(texto);
      if (lista) {
        this.somar("listas", { hora: horaBrasilia(Date.now()), rota: lista[1], resposta: lista[2] }, ["respostas", "pessoas"], Number(lista[3]));
        return new Response(null, { status: 204 });
      }
      if (passo) {
        this.somar("passos", { dia: hoje(), passo: passo[1] }, ["vezes", "pessoas"], Number(passo[2]));
        return new Response(null, { status: 204 });
      }
      const [, evento, tipoRede, nomeRede, n] = EVENTO.exec(texto);
      const dia = hoje(), primeira = Number(n), [tipo, rede] = ANTIGOS[evento] ?? [tipoRede ?? evento, nomeRede];
      const colunas = { visita: ["visitas", "pessoas"], rede: ["visitas", "pessoas"], clique: ["cliques", "clicaram"], clique_rede: ["cliques", "clicaram"], story: ["stories", "dos_stories"] }[tipo];
      if (rede) this.somar("redes", { dia, rede }, colunas, primeira);
      else this.somar("dias", { dia }, colunas, primeira);
      return new Response(null, { status: 204 });
    }
    if (new URL(req.url).pathname === "/listas") return Response.json({ agora: horaBrasilia(Date.now()), respostas: this.respostas() });
    return Response.json({
      hoje: hoje(),
      dias: this.sql.exec("SELECT dia, visitas, pessoas, cliques, clicaram, stories, dos_stories FROM dias ORDER BY dia DESC").toArray(),
      redes: this.sql.exec("SELECT * FROM redes ORDER BY dia DESC, pessoas DESC, rede").toArray(),
      passos: this.sql.exec("SELECT * FROM passos ORDER BY dia DESC, passo").toArray(),
    });
  }
}

const contador = (env) => env.CONTADOR.get(env.CONTADOR.idFromName("site"));

// POST /api/contar: chamado por site/contar.js, com o texto "visita 1", "clique 0", "story 1",
// "rede:facebook 1" (de onde veio) ou "clique_rede:facebook 1" (clique de quem veio de lá hoje; vai junto com "clique").
// (1 = primeira vez deste aparelho no dia).
export async function contar(req, env) {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  if (req.headers.get("origin") !== new URL(req.url).origin) return new Response(null, { status: 403 });
  const texto = await req.text();
  if (!EVENTO.test(texto) && !LISTA.test(texto) && !PASSO.test(texto)) return new Response(null, { status: 400 });
  return contador(env).fetch("https://contador/", { method: "POST", body: texto });
}

// GET /api/compra: quantas pessoas viram ou não viram os bolões nas últimas 6 horas. Aberto: não diz visitas nem vendas.
export async function respostasDaCompra(req, env) {
  if (req.method !== "GET") return new Response(null, { status: 405, headers: { allow: "GET" } });
  const r = await contador(env).fetch("https://contador/listas");
  return new Response(r.body, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

// GET /api/numeros: lido pelo painel, só com a chave certa.
export async function numeros(req, env, sha256 = CHAVE_SHA256) {
  const chave = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const soma = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chave));
  const hex = [...new Uint8Array(soma)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex !== sha256) return new Response(null, { status: 401 });
  const r = await contador(env).fetch("https://contador/");
  return new Response(r.body, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
