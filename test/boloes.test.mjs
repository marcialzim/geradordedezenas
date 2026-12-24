import test from "node:test";
import assert from "node:assert/strict";
import "../site/boloes.js";

const { erros, avisos, abertos, conferido } = globalThis.Boloes;

const FIM = "2026-12-31T22:00:00-03:00";
const ok = (x = {}) => ({ loteria: "mega", concurso: 3100, jogos: [{ quantidade: 10, dezenas: 8 }], cotas: 40, precoCota: 56.7, unidade: "13115", encerra: FIM, ...x });

test("aceita um bolão correto, com jogos simples ou mistos", () => {
  assert.deepEqual(erros(ok()), []);
  assert.deepEqual(erros(ok({ nome: "Mega da Virada", jogos: [{ quantidade: 2, dezenas: 9 }, { quantidade: 5, dezenas: 6 }] })), []);
});

test("recusa valores errados", () => {
  const ruins = [
    { loteria: "xyz" }, { loteria: "toString" }, { concurso: "3100" }, { jogos: [] }, { jogos: "10 jogos" },
    { jogos: [{ quantidade: 0, dezenas: 8 }] }, { jogos: [{ quantidade: 1, dezenas: 5 }] }, { jogos: [null] },
    { cotas: 1 }, { precoCota: "56,70" }, { precoCota: 56.701 }, { precoCota: -1 }, { precoCota: NaN },
    { unidade: 13115 }, { unidade: "99999" }, { nome: "" }, { preco: 10 },
    { encerra: "31/12/2026" }, { encerra: "2026-12-31T22:00:00" }, { encerra: "2026-02-31T22:00:00-03:00" },
  ];
  for (const r of ruins) assert.notEqual(erros(ok(r)).length, 0, JSON.stringify(r));
  for (const r of [null, [], "x"]) assert.notEqual(erros(r).length, 0);
});

test("avisa quando o preço não bate com aposta + 35%", () => {
  assert.deepEqual(avisos(ok()), []);
  assert.deepEqual(avisos(ok({ jogos: [{ quantidade: 6, dezenas: 7 }], cotas: 17, precoCota: 20.19 })), []); // arredondamento do site oficial
  assert.deepEqual(avisos(ok({ jogos: [{ quantidade: 1, dezenas: 9 }], cotas: 22, precoCota: 31.28 })), []);
  assert.equal(avisos(ok({ precoCota: 65.7 })).length, 1);
  assert.equal(avisos(ok({ precoCota: 42 })).length, 1);
});

test("mostra o dia da conferência só quando a data é válida", () => {
  assert.equal(conferido({ conferido: "2026-12-24" }), "24/12/2026");
  for (const d of [null, {}, { conferido: "24/12/2026" }, { conferido: "2026-02-31" }, { conferido: 20261224 }]) assert.equal(conferido(d), "");
});

test("o bolão sai exatamente na hora de encerrar", () => {
  const t = Date.parse(FIM), d = { boloes: [ok()] };
  assert.equal(abertos(d, t - 1).length, 1);
  assert.equal(abertos(d, t).length, 0);
});

test("ignora inválidos, ordena por encerramento e suporta arquivo malformado", () => {
  const cedo = ok({ encerra: "2026-12-30T20:00:00-03:00", concurso: 1 });
  assert.deepEqual(abertos({ boloes: [ok(), ok({ cotas: 0 }), cedo] }, 0).map((b) => b.concurso), [1, 3100]);
  for (const d of [null, {}, [], { boloes: {} }]) assert.deepEqual(abertos(d, 0), []);
});
