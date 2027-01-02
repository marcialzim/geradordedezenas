// E-mail semanal com serviços do Google simulados e dados inventados. Nada é enviado.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { carregarEmail, pessoa } from "./email-simulado.mjs";

const pagina = ({ mega = "Sorteio ter, 05/01" } = {}) => `const CONFIG={
  cnpj:"00.000.000/0001-00",            // nota
  virada:{concurso:3100,apostas:"x"},
  prizesUpdated:"atualizado em 01/01/2027",
  prizes:[["mega","R$ 3,5 Milhões","${mega}"],["mais","R$ 133 Milhões","Sorteio qua, 06/01"]],
  resultsUpdated:"x",
  results:[
    {lot:"mega",conc:"3100 · 01/01/2027",n:[5,15,35,49,54,59],msg:"7 ganhadores com 6 acertos"},
    {lot:"mais",conc:"420 · 30/12/2026",n:[15,19,22,24,29,30],extra:"Trevos: 1 e 5",msg:"Acumulou!"}],
  // comentário
  units:[["Matriz","Rua Teste, 1 · Centro · CEP 00000-000","Seg a sex"]],
  // fim
};`;
const site = (boloes = [], op) => ({ "/": pagina(op), "/data/boloes.json": JSON.stringify({ boloes }) });
const abrir = (o = {}) => carregarEmail({ site: site(), ...o });
const LOTERICA = "loterias@loteriaszimmermann.com.br";
const para = (p) => p.enviados.map((m) => m.to).filter((e) => e !== LOTERICA);

test("o teste vai só para a lotérica, que também recebe as respostas", () => {
  const p = abrir({ pessoas: [pessoa(1)] });
  p.ctx.enviarTeste();
  assert.deepEqual(p.enviados.map((m) => m.to), [LOTERICA]);
  p.ctx.enviarAosClientes();
  assert.deepEqual(p.enviados.map((m) => m.replyTo), [LOTERICA, LOTERICA]);
  assert.match(p.enviados[0].subject, /^\[TESTE\] R\$ 133 milhões na quarta/);
});

test("sem teste no dia, ou sem o sim, nenhum cliente recebe", () => {
  const p = abrir({ pessoas: [pessoa(1)] });
  p.ctx.enviarAosClientes();
  assert.equal(p.enviados.length, 0);
  p.ctx.enviarTeste(); p.estado.hoje = "2027-01-05"; p.ctx.enviarAosClientes();
  assert.deepEqual(para(p), []);
  const nao = abrir({ pessoas: [pessoa(1)], resposta: "NO" });
  nao.ctx.enviarTeste(); nao.ctx.enviarAosClientes();
  assert.deepEqual(para(nao), []);
});

test("só recebe quem autorizou, é maior de 18 e não cancelou", () => {
  const p = abrir({ pessoas: [
    pessoa(1), pessoa(2, { "Aceita mensagens": "Não" }), pessoa(3, { "Maior de 18": "" }), pessoa(4, { "Cancelou em": "02/01/2027" }),
    pessoa(5, { "E-mail": "C4@example.com " }),          // mesmo e-mail de quem cancelou
    pessoa(6, { WhatsApp: "+55 (47) 90000-0004" }),      // mesmo WhatsApp de quem cancelou
    pessoa(7, { "E-mail": "C1@example.com" }),           // repetido
    pessoa(8, { "E-mail": "a@example.com,b@example.com" }), pessoa(9, { "E-mail": "" }),
  ] });
  p.ctx.enviarTeste(); p.ctx.enviarAosClientes();
  assert.deepEqual(para(p), ["c1@example.com"]);
});

test("segundo clique na mesma semana não repete; na semana seguinte envia de novo", () => {
  const p = abrir({ pessoas: [pessoa(1), pessoa(2)] });
  p.ctx.enviarTeste(); p.ctx.enviarAosClientes(); p.ctx.enviarAosClientes();
  assert.deepEqual(para(p), ["c1@example.com", "c2@example.com"]);
  assert.ok(!JSON.stringify(p.abas.Envios.linhas).includes("@"), "a aba Envios não guarda e-mail");
  assert.notEqual(p.ctx.edicaoDe("2027-01-10"), p.ctx.edicaoDe("2027-01-11"));
  assert.equal(p.ctx.edicaoDe("2027-01-10"), "Semana de 2027-01-04");
});

test("respeita o limite do Google e continua de onde parou", () => {
  const p = abrir({ pessoas: [pessoa(1), pessoa(2), pessoa(3)], cota: 3 });
  p.ctx.enviarTeste(); p.ctx.enviarAosClientes();
  assert.deepEqual(para(p), ["c1@example.com", "c2@example.com"]);
  assert.match(p.avisos.at(-1), /Faltam 1/);
  p.ctx.MailApp.getRemainingDailyQuota = () => 3; p.ctx.enviarAosClientes();
  assert.deepEqual(para(p), ["c1@example.com", "c2@example.com", "c3@example.com"]);
});

test("falha em um cliente não impede os outros, e ele pode receber depois", () => {
  const falhaPara = ["c1@example.com"], p = abrir({ pessoas: [pessoa(1), pessoa(2)], falhaPara });
  p.ctx.enviarTeste(); p.ctx.enviarAosClientes();
  assert.deepEqual(para(p), ["c2@example.com"]);
  falhaPara.length = 0; p.ctx.enviarAosClientes();
  assert.deepEqual(para(p), ["c2@example.com", "c1@example.com"]);
});

test("site com sorteio vencido ou sem os dados: nada sai", () => {
  for (const s of [site([], { mega: "Sorteio dom, 03/01" }), { "/": "<html>", "/data/boloes.json": "{}" }]) {
    const p = abrir({ pessoas: [pessoa(1)], site: s });
    p.ctx.enviarTeste(); p.ctx.enviarAosClientes();
    assert.equal(p.enviados.length, 0);
    assert.match(p.avisos[0], /Nada foi enviado/);
  }
});

test("nome digitado no cadastro não vira código nem propaganda", () => {
  const { ctx } = abrir();
  assert.equal(ctx.saudacao("joão da Silva"), "Oi, João!");
  for (const n of ["<b>x</b>", "www.golpe.com", "", "$&"]) assert.equal(ctx.saudacao(n), "Oi!");
});

test("bolões abertos entram com preço e prazo; vencidos não", () => {
  const b = { loteria: "mega", jogos: [{ quantidade: 5, dezenas: 7 }], cotas: 20, precoCota: 1014.5, encerra: "2027-01-05T19:30:00-03:00" };
  const { ctx } = abrir(), c = ctx.lerConfig(pagina());
  const com = ctx.montarEmail(c, [b, { ...b, precoCota: 9, encerra: "2027-01-03T19:00:00-03:00" }], "2027-01-04");
  assert.match(com.html, /R\$ 1\.014,50/); assert.match(com.txt, /até 05\/01 às 19h30/); assert.ok(!com.txt.includes("R$ 9,00"));
  assert.match(ctx.montarEmail(c, [], "2027-01-04").txt, /QUER JOGAR EM GRUPO/);
});

test("lê o site de verdade, com aviso de 18 anos, saída e sem a marca CAIXA", () => {
  const { ctx } = abrir(), c = ctx.lerConfig(readFileSync(new URL("../../site/index.html", import.meta.url), "utf8"));
  assert.equal(c.prizes.length, c.results.length);
  // Envio no dia do sorteio mais próximo: este teste roda na rotina de resultados e não pode travá-la quando uma loteria atrasa
  const [, mes, ano] = /\d\d\/(\d\d)\/(\d{4})/.exec(c.prizesUpdated);
  const dia = c.prizes.map(([, , q]) => { const [, d, m] = /(\d\d)\/(\d\d)/.exec(q); return `${+ano + (mes === "12" && m === "01")}-${m}-${d}`; }).sort()[0];
  const e = ctx.montarEmail(c, [], dia);
  for (const t of [e.html, e.txt]) { assert.match(t, /Proibido para menores de 18 anos/); assert.match(t, /PARAR/); assert.ok(!/\bCAIXA\b/.test(t)); }
});
