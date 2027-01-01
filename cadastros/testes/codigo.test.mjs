// Testa o Codigo.gs com serviços do Google simulados: node --test cadastros/testes/
import test from "node:test";
import assert from "node:assert/strict";
import { carregar, cadastro } from "./planilha-simulada.mjs";

test("grava o cadastro com consentimento, data e versão da política", () => {
  const p = carregar();
  assert.deepEqual(p.post(cadastro()), { ok: true });
  const [cabecalho, linha] = p.linhas;
  const v = Object.fromEntries(cabecalho.map((c, i) => [c, linha[i]]));
  assert.equal(v["Nome"], "'Maria Teste");
  assert.equal(v["WhatsApp"], "'47900000000");
  assert.equal(v["Aceita mensagens"], "Sim");
  assert.equal(v["Data da autorização"].toISOString(), "2026-12-23T15:00:00.000Z");
  assert.equal(v["Versão da política"], "'23/12/2026");
  assert.equal(v["Cancelou em"], "");
});

test("cadastro sem e-mail, como o site manda, fica com a coluna vazia", () => {
  const p = carregar();
  assert.deepEqual(p.post(cadastro({ email: "nao-informado@cadastro.invalid" })), { ok: true });
  assert.equal(p.linhas[1][p.linhas[0].indexOf("E-mail")], "");
});

test("reenvio do mesmo cadastro não repete a linha", () => {
  const p = carregar();
  p.post(cadastro()); p.post(cadastro());
  assert.equal(p.linhas.length, 2);
  p.post(cadastro({ id: "b".repeat(32) }));
  assert.equal(p.linhas.length, 3);
});

test("fórmula digitada no formulário vira texto", () => {
  const p = carregar();
  p.post(cadastro({ nome: "=IMPORTXML(\"http://x\")" }));
  assert.ok(p.linhas[1][1].startsWith("'="));
});

test("recusa dados inválidos, sem autorização ou grandes demais", () => {
  const p = carregar();
  const ruins = [cadastro({ recebeMensagens: false }), cadastro({ maiorDe18: false }), cadastro({ aceitouTermos: false }),
    cadastro({ whatsapp: "123" }), cadastro({ email: "x" }), cadastro({ nome: " " }), cadastro({ id: "1" }),
    cadastro({ autorizadoEm: "ontem" }), cadastro({ extra: "x".repeat(5000) }), null, "texto"];
  for (const r of ruins) assert.deepEqual(p.post(r), { ok: false, recusado: true });
  assert.deepEqual(p.postCru("{quebrado"), { ok: false, recusado: true });
  assert.equal(p.linhas.length, 0);
});

test("planilha ocupada ou com erro pede novo envio, sem recusar", () => {
  assert.deepEqual(carregar({ ocupada: true }).post(cadastro()), { ok: false });
  assert.deepEqual(carregar({ comErro: true }).post(cadastro()), { ok: false });
});
