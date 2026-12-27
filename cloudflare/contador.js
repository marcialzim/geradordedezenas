// Conta, por dia, as visitas ao site e os cliques em comprar bolão.
// Guarda só totais: nenhum IP, nome ou identificador de quem visita.

// SHA-256 da chave do painel. A chave só existe no link do painel, nunca aqui.
// Para trocar: gere uma chave longa e aleatória e ponha aqui o SHA-256 dela.
export const CHAVE_SHA256 = "85c0800d975f0ce76e3b05c951cf039cb40f7c3987acbdd5be23131f2b118951";

const EVENTO = /^(visita|clique|story|google|insta|clique_insta) ([01])$/;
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
  }

  async fetch(req) {
    if (req.method === "POST") {
      const [, tipo, primeira] = EVENTO.exec(await req.text());
      const [total, unicos] = { visita: ["visitas", "pessoas"], clique: ["cliques", "clicaram"], story: ["stories", "dos_stories"], google: ["google", "do_google"], insta: ["insta", "do_insta"], clique_insta: ["insta_cliques", "insta_clicaram"] }[tipo];
      this.sql.exec(
        `INSERT INTO dias (dia, ${total}, ${unicos}) VALUES (?, 1, ?)
         ON CONFLICT (dia) DO UPDATE SET ${total} = ${total} + 1, ${unicos} = ${unicos} + excluded.${unicos}`,
        hoje(), Number(primeira));
      return new Response(null, { status: 204 });
    }
    return Response.json({ hoje: hoje(), dias: this.sql.exec("SELECT * FROM dias ORDER BY dia DESC").toArray() });
  }
}

const contador = (env) => env.CONTADOR.get(env.CONTADOR.idFromName("site"));

// POST /api/contar: chamado por site/contar.js, com o texto "visita 1", "clique 0", "story 1", "google 1",
// "insta 1" ou "clique_insta 1" (clique de quem veio do Instagram hoje; vai junto com "clique").
// (1 = primeira vez deste aparelho no dia).
export async function contar(req, env) {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  if (req.headers.get("origin") !== new URL(req.url).origin) return new Response(null, { status: 403 });
  const texto = await req.text();
  if (!EVENTO.test(texto)) return new Response(null, { status: 400 });
  return contador(env).fetch("https://contador/", { method: "POST", body: texto });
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
