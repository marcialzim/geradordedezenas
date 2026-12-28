import test from "node:test";
import assert from "node:assert/strict";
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

test("continuar um fechamento nunca aumenta os jogos", () => {
  const p = { ...casos[2][1], limiteMs: 200 };
  const a = gerarFechamento(p);
  const b = gerarFechamento({ ...p, inicial: a.jogos });
  assert.ok(b.jogos.length <= a.jogos.length);
  conferir(p, b.jogos);
});
