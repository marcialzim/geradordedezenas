import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const html = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
const bloco = html.match(/const APR=(\{[\s\S]*?\});\nconst setApr/);
const APR = new Function("return " + bloco[1])();
const form = html.slice(html.indexOf('id="oForm"'), html.indexOf("</form>", html.indexOf('id="oForm"')));

test("todo jeito de gerar tem um personagem, com imagem e fala", () => {
  const modos = [...form.matchAll(/<button type="button" data-m="(\w+)"/g)].map((m) => m[1]);
  assert.equal(modos.length, 10);
  assert.deepEqual(Object.keys(APR).sort(), modos.sort());
  for (const a of Object.values(APR)) {
    assert.ok(a.q && a.f);
    assert.ok(existsSync(new URL(`../site/img/turma-${a.i}.webp`, import.meta.url)), a.i);
  }
});

test("os exemplos preenchem campos que existem", () => {
  for (const [modo, a] of Object.entries(APR))
    for (const id of Object.keys(a.ex ?? {}))
      assert.ok(form.includes(`id="${id}"`) || /^oF[nd][01]$/.test(id), `${modo}: ${id}`);
});

test("o gerador oferece a +Milionária com 2 trevos por jogo", () => {
  assert.match(html, /\$\("oLot"\)\.innerHTML=.*value="mais"/);
  assert.match(html, /x\.trevos=pick\(.*,6,2\)/);
});

test("o signo sai da data de nascimento, nas duas páginas", () => {
  const avulsa = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const funcao = (h) => new Function(h.match(/const SIGNO_INI=.*;\nconst signoDe=.*;/)[0] + "return signoDe")();
  const site = funcao(html), pagina = funcao(avulsa);
  // primeiro e último dia de cada signo, de Áries a Peixes
  const faixas = ["03-21 04-19", "04-20 05-20", "05-21 06-20", "06-21 07-22", "07-23 08-22", "08-23 09-22",
    "09-23 10-22", "10-23 11-21", "11-22 12-21", "12-22 01-19", "01-20 02-18", "02-19 03-20"];
  faixas.forEach((f, i) => f.split(" ").forEach((d) => {
    assert.equal(site("1990-" + d), i + 1, d);
    assert.equal(pagina("1990-" + d), i, d);
  }));
  assert.equal(site(APR.signo.ex.oSnasc), +APR.signo.ex.oSigno);
});
