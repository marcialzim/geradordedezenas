import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../site/fechamento.js";

const { gerarFechamento } = globalThis.Fechamento;

const combinacoes = (l, r) => (r === 0 ? [[]] : l.flatMap((x, i) => combinacoes(l.slice(i + 1), r - 1).map((c) => [x, ...c])));

// Conferência separada da que o próprio fechamento.js faz
function conferir({ dezenas, k, m, t }, jogos) {
  for (const j of jogos) assert.ok(j.length === k && new Set(j).size === k && j.every((d) => dezenas.includes(d)), j.join(" "));
  for (const s of combinacoes(dezenas, m)) assert.ok(jogos.some((j) => j.filter((d) => s.includes(d)).length >= t), `falha em ${s.join(" ")}`);
}

const casos = [
  ["Mega-Sena, 10 dezenas, quadra se as 6 estiverem no grupo", { dezenas: [4, 9, 13, 17, 22, 28, 35, 41, 50, 60], k: 6, m: 6, t: 4 }, 3],
  ["Mega-Sena, 9 dezenas, quadra se 5 das 6 estiverem no grupo", { dezenas: [1, 8, 15, 22, 29, 36, 43, 50, 57], k: 6, m: 5, t: 4 }, 12],
  ["Lotofácil, 17 dezenas, 14 pontos", { dezenas: Array.from({ length: 17 }, (_, i) => i + 5), k: 15, m: 15, t: 14 }, 9],
  ["Quina, 8 dezenas, terno", { dezenas: [3, 11, 24, 38, 45, 59, 66, 80], k: 5, m: 5, t: 3 }, 6],
];
for (const [nome, p, max] of casos) {
  test(`fechamento cumpre a garantia: ${nome}`, () => {
    const r = gerarFechamento({ ...p, limiteMs: 1000 });
    conferir(p, r.jogos);
    assert.equal(r.verificacao.falhas, 0);
    assert.equal(r.verificacao.casos, combinacoes(p.dezenas, p.m).length);
    assert.ok(r.jogos.length <= max, `${r.jogos.length} jogos`);
  });
}

// Nos grupos máximos do site (fmax), a garantia ainda vale e a conta termina. Confere com os números do próprio fechamento.js.
const faixa = (n) => Array.from({ length: n }, (_, i) => i + 1);
const maximos = [
  ["Mega-Sena e Dupla Sena, 25 dezenas, quina", { dezenas: faixa(25), k: 6, m: 6, t: 5 }, 177100],
  ["Quina, 25 dezenas, quadra", { dezenas: faixa(25), k: 5, m: 5, t: 4 }, 53130],
  ["Lotofácil, 22 dezenas, 14 pontos", { dezenas: faixa(22), k: 15, m: 15, t: 14 }, 170544],
];
for (const [nome, p, total] of maximos) {
  test(`fechamento no limite: ${nome}`, () => {
    const r = gerarFechamento({ ...p, limiteMs: 500 });
    assert.equal(r.verificacao.casos, total);
    assert.equal(r.verificacao.falhas, 0);
    assert.ok(r.jogos.every((j) => new Set(j).size === p.k));
  });
}

test("o site usa limites que o cálculo aguenta e que as loterias aceitam", () => {
  const html = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  const limites = Object.fromEntries([...html.matchAll(/^ (\w+):\{nome:.*?max:(\d+),.*fmax:(\d+)\}/gm)].map((m) => [m[1], [+m[2], +m[3]]]));
  assert.deepEqual(limites, { mega: [20, 25], lf: [20, 22], quina: [15, 25], dupla: [15, 25], mais: [12, 25] });
});

test("continuar um fechamento nunca aumenta os jogos", () => {
  const p = { ...casos[2][1], limiteMs: 200 };
  const a = gerarFechamento(p);
  const b = gerarFechamento({ ...p, inicial: a.jogos });
  assert.ok(b.jogos.length <= a.jogos.length);
  conferir(p, b.jogos);
});
