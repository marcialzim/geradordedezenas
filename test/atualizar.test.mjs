import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as S from "../scripts/atualizar.mjs";
import { LOTERIAS } from "../scripts/api-caixa.mjs";

// Usa o site real como base; os sorteios abaixo são fictícios.
const html = await readFile(new URL("../site/index.html", import.meta.url), "utf8");
const ler = async (n) => JSON.parse(await readFile(new URL(`../site/${n}`, import.meta.url), "utf8"));
const historico = await ler("megasena.json");
const historicos = { mega: historico, lf: await ler("lotofacil.json") };
const cfg = S.lerConfig(html);
const ult = Object.fromEntries(cfg.results.map((r) => [r.lot, parseInt(r.conc)]));
const N = historico.length;
const NL = historicos.lf.length;

const seq = (k, i = 1) => Array.from({ length: k }, (_, j) => String(i + j).padStart(2, "0"));
const br = (dias) => new Date(Date.UTC(2030, 0, 1 + dias)).toISOString().slice(0, 10).split("-").reverse().join("/");
const resp = (cod, numero, x = {}) => ({
  numero, dataApuracao: br(numero - ult[cod]), dataProximoConcurso: br(numero - ult[cod] + 1),
  listaDezenas: seq(LOTERIAS[cod].k), listaDezenasSegundoSorteio: seq(6, 3), trevosSorteados: ["6", "1"],
  nomeTimeCoracaoMesSorte: "VOLTA REDONDA\0/RJ\0\0", acumulado: false,
  listaRateioPremio: [{ faixa: 1, numeroDeGanhadores: 2 }], valorEstimadoProximoConcurso: 3500000, ...x,
});
const api = (troca = {}) => async (caminho) => {
  if (caminho in troca) { const v = troca[caminho]; if (v instanceof Error) throw v; return v; }
  const [nome, c] = caminho.split("/");
  const cod = Object.keys(LOTERIAS).find((k) => LOTERIAS[k].api === nome);
  return resp(cod, c ? +c : ult[cod] + 1);
};
const rodar = (troca) => S.atualizar({ html, historicos, buscar: api(troca), hoje: "2030-01-02" });

test("o histórico publicado é válido e cada loteria tem prêmio e resultado", () => {
  for (const c in historicos) S.validarHistorico(historicos[c], c);
  for (const c of Object.keys(LOTERIAS)) assert.ok(cfg.prizes.some((p) => p[0] === c) && ult[c] > 0, c);
});

test("histórico: recusa lacuna, dezena repetida e fora de 1 a 60", () => {
  const ok = [1, "2030-01-01", [1, 2, 3, 4, 5, 6]];
  assert.throws(() => S.validarHistorico([ok, [3, "2030-01-02", [1, 2, 3, 4, 5, 6]]]), /lacuna/);
  for (const d of [[1, 1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 61], [0, 1, 2, 3, 4, 5], [1, 2, 3, 4, 5]])
    assert.throws(() => S.validarHistorico([ok, [2, "2030-01-02", d]]), /6 dezenas/);
});

test("texto do prêmio não passa do valor estimado", () => {
  const casos = [[1e9, "R$ 1 Bilhão"], [1.05e9, "R$ 1,05 Bilhão"], [2e9, "R$ 2 Bilhões"], [19e6, "R$ 19 Milhões"], [3.5e6, "R$ 3,5 Milhões"],
    [1.7e6, "R$ 1,7 Milhão"], [1.99e6, "R$ 1,9 Milhão"], [999999, "R$ 999 Mil"], [6e5, "R$ 600 Mil"]];
  for (const [v, t] of casos) assert.equal(S.textoPremio(v), t);
  for (const v of [0, null, undefined, NaN, 500]) assert.throws(() => S.textoPremio(v));
});

test("datas e períodos", () => {
  assert.equal(S.textoSorteio("2027-01-01"), "Sorteio sex, 01/01");
  assert.equal(S.textoSorteio("2027-01-01", true), "Sorteio sexta-feira, 01/01");
  assert.equal(S.textoPeriodo(["2026-12-21", "2026-12-15"]), "concursos de 15 a 21/12/2026");
  assert.equal(S.textoPeriodo(["2026-11-28", "2026-12-02"]), "concursos de 28/11 a 02/12/2026");
  assert.equal(S.textoPeriodo(["2026-12-30", "2027-01-02"]), "concursos de 30/12/2026 a 02/01/2027");
  assert.throws(() => S.lerData("31/02/2026"));
  assert.equal(S.hojeBrasilia(new Date("2026-12-24T01:17:00Z")), "2026-12-23");
});

test("regravar o CONFIG atual não altera nenhum byte", () => {
  assert.equal(S.gravarConfig(html, cfg), html);
});

test("atualiza tudo e não toca no resto do CONFIG nem da página", async () => {
  const r = await rodar();
  assert.deepEqual(r.erros, []);
  assert.deepEqual(r.acrescentados.mega, Array.from({ length: ult.mega + 1 - N }, (_, i) => N + 1 + i));
  assert.deepEqual(r.acrescentados.lf, Array.from({ length: ult.lf + 1 - NL }, (_, i) => NL + 1 + i));
  const c = S.lerConfig(r.html);
  assert.deepEqual(c.hero, { lot: "mega", prize: "R$ 3,5 Milhões", date: "Sorteio quinta-feira, 03/01" });
  assert.equal(c.prizesUpdated, "atualizado em 02/01/2030");
  const de = (l) => c.results.find((x) => x.lot === l);
  assert.equal(de("mega").msg, "2 ganhadores com 6 acertos");
  assert.equal(de("mais").extra, "Trevos: 1 e 6");
  assert.equal(de("time").extra, "Time do Coração: VOLTA REDONDA/RJ");
  assert.deepEqual(de("dupla").n2, [3, 4, 5, 6, 7, 8]);
  const campos = ["hero", "prizes", "prizesUpdated", "results", "resultsUpdated"];
  assert.equal(S.gravarConfig(r.html, Object.fromEntries(campos.map((k) => [k, cfg[k]]))), html);
});

test("preenche vários concursos atrasados de cada histórico, em ordem", async () => {
  const r = await S.atualizar({ html, historicos: { mega: historico.slice(0, -2), lf: historicos.lf.slice(0, -2) }, buscar: api(), hoje: "2030-01-02" });
  assert.equal(r.acrescentados.mega[0], N - 1);
  assert.equal(r.acrescentados.lf[0], NL - 1);
  for (const c in historicos) S.validarHistorico(r.historicos[c], c);
});

test("falha no meio do histórico não cria lacuna", async () => {
  const r = await rodar({ megasena: resp("mega", ult.mega + 3), [`megasena/${N + 2}`]: new Error("HTTP 500") });
  assert.deepEqual(r.acrescentados.mega, [N + 1]);
  S.validarHistorico(r.historicos.mega);
  assert.match(r.erros[0], /histórico/);
});

test("loteria com dado inválido ou antigo mantém o que o site já mostra", async () => {
  const r = await rodar({ quina: resp("quina", ult.quina + 1, { listaDezenas: ["01", "01", "02", "03", "04"] }), lotofacil: resp("lf", ult.lf - 1) });
  assert.equal(r.erros.length, 2);
  const c = S.lerConfig(r.html);
  for (const l of ["quina", "lf"]) assert.deepEqual(c.results.find((x) => x.lot === l), cfg.results.find((x) => x.lot === l));
  assert.equal(c.prizesUpdated, cfg.prizesUpdated);
});

test("sem resposta da CAIXA nada muda", async () => {
  const r = await S.atualizar({ html, historicos, buscar: async () => { throw new Error("HTTP 403"); }, hoje: "2030-01-02" });
  assert.equal(r.erros.length, 6);
  assert.equal(r.html, html);
  assert.deepEqual(r.historicos, historicos);
});

test("cliente usa o segundo servidor quando o primeiro recusa", async () => {
  const f = async (u) => (u.startsWith("https://a.") ? new Response("<html>", { status: 403 }) : Response.json({ u }));
  assert.equal((await S.clienteApi(["https://a.x", "https://b.x"], { fetch: f, espera: 0 })("quina")).u, "https://b.x/quina");
  await assert.rejects(S.clienteApi(["https://a.x"], { fetch: f, espera: 0 })("quina"), /a\.x: HTTP 403/);
});
