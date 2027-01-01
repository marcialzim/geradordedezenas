import test from "node:test";
import assert from "node:assert/strict";
import { buscarVencidas, vencidas } from "../site/sorteios.js";

// Sorteios fictícios
const cfg = {
  hero: { lot: "mega", prize: "R$ 3 Milhões", date: "Sorteio sexta-feira, 01/01" },
  horarioEspecial: { "2027-01-01": "11h" },
  prizesUpdated: "atualizado em 30/12/2026",
  prizes: [["mega", "R$ 3 Milhões", "Sorteio sex, 01/01"], ["quina", "R$ 1 Milhão", "Sorteio dom, 03/01"], ["lf", "R$ 2 Milhões", "Sorteio seg, 04/01"]],
  results: [
    { lot: "mega", conc: "10 · 29/12/2026", n: [1, 2, 3, 4, 5, 6], msg: "Acumulou!" },
    { lot: "quina", conc: "20 · 30/12/2026", n: [1, 2, 3, 4, 5], msg: "Acumulou!" },
    { lot: "lf", conc: "30 · 30/12/2026", n: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], msg: "Acumulou!" }],
};
const em = (s) => Date.parse(`${s}:00-03:00`);
const mega = (numero) => ({ numero, dataApuracao: "01/01/2027", dataProximoConcurso: "05/01/2027", listaDezenas: ["05", "15", "35", "49", "54", "59"], acumulado: true, valorEstimadoProximoConcurso: 3500000 });

test("vencida só depois da hora do sorteio: especial, domingo às 11h e dia comum às 21h, com virada de ano", () => {
  assert.deepEqual(vencidas(cfg, em("2027-01-01T10:59")), []);
  assert.deepEqual(vencidas(cfg, em("2027-01-01T11:00")), ["mega"]);
  assert.deepEqual(vencidas(cfg, em("2027-01-03T11:00")), ["mega", "quina"]);
  assert.deepEqual(vencidas(cfg, em("2027-01-04T20:59")), ["mega", "quina"]);
  assert.deepEqual(vencidas(cfg, em("2027-01-04T21:00")), ["mega", "quina", "lf"]);
});

test("busca só a vencida e troca prêmio, data e resultado dela", async () => {
  const pedidos = [];
  const novo = await buscarVencidas(cfg, em("2027-01-01T12:10"), async (l) => (pedidos.push(l), mega(11)));
  assert.deepEqual(pedidos, ["megasena"]);
  assert.equal(novo.results[0].conc, "11 · 01/01/2027");
  assert.deepEqual(novo.prizes[0], ["mega", "R$ 3,5 Milhões", "Sorteio ter, 05/01"]);
  assert.equal(novo.hero.date, "Sorteio terça-feira, 05/01");
  assert.deepEqual(novo.results.slice(1), cfg.results.slice(1));
  assert.deepEqual(vencidas({ ...cfg, ...novo }, em("2027-01-01T12:10")), []);
});

test("serviço oficial atrasado ou fora do ar não muda a página", async (t) => {
  t.mock.method(console, "warn", () => {});
  assert.equal(await buscarVencidas(cfg, em("2027-01-01T12:10"), async () => mega(10)), null);
  assert.equal(await buscarVencidas(cfg, em("2027-01-01T12:10"), async () => { throw new Error("502"); }), null);
});
