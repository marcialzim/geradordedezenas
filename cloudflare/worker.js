// Os arquivos de site/ são servidos direto pela Cloudflare. Este código atende a contagem
// de visitas (contador.js) e /api/caixa/LOTERIA e /api/caixa/LOTERIA/CONCURSO, usado pela rotina do GitHub,
// porque a CAIXA recusa (HTTP 403) servidores de fora do Brasil.
import { BASES, LOTERIAS } from "../scripts/api-caixa.mjs";
import { contar, numeros, respostasDaCompra } from "./contador.js";
export { Contador } from "./contador.js";

const ROTA = new RegExp(`^/api/caixa/((?:${Object.values(LOTERIAS).map((l) => l.api).join("|")})(?:/[1-9]\\d{0,4})?)$`);

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (pathname === "/api/contar") return contar(req, env);
    if (pathname === "/api/numeros") return numeros(req, env);
    if (pathname === "/api/compra") return respostasDaCompra(req, env);
    const m = ROTA.exec(pathname);
    if (!m) return new Response("Página não encontrada", { status: 404 });
    if (req.method !== "GET") return new Response(null, { status: 405, headers: { allow: "GET" } });
    const erros = [];
    for (const base of BASES) {
      try {
        const r = await fetch(`${base}/${m[1]}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(10000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return Response.json(await r.json(), { headers: { "cache-control": "public, max-age=300" } });
      } catch (e) {
        erros.push(`${new URL(base).host}: ${e.message}`);
      }
    }
    return Response.json({ erros }, { status: 502 });
  },
};
