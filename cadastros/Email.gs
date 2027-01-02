/**
 * E-mail semanal da Loterias Zimmermann, enviado pela própria planilha de cadastros.
 * Fica no mesmo projeto do Codigo.gs. Instalação e uso: EMAIL.md.
 * Nada sai sozinho: só o menu "E-mail semanal" envia, e o envio aos clientes pede antes um teste no mesmo dia.
 */
const SITE = "https://loteriaszimmermann.com.br";
const ABA_ENVIOS = "Envios";
const REMETENTE = "Loterias Zimmermann";
const RESPOSTAS = "loterias@loteriaszimmermann.com.br"; // recebe o teste e as respostas dos clientes, como PARAR
const TEMPO_MAXIMO = 4.5 * 60 * 1000; // o Google corta a execução aos 6 minutos
const link = (ancora) => `${SITE}/?de=email#${ancora}`;

function onOpen() {
  SpreadsheetApp.getUi().createMenu("E-mail semanal")
    .addItem("1. Enviar teste para a lotérica", "enviarTeste")
    .addItem("2. Enviar aos clientes", "enviarAosClientes")
    .addToUi();
}

function enviarTeste() {
  const ui = SpreadsheetApp.getUi();
  try {
    const hoje = dataDeHoje(), email = prepararEmail(hoje);
    mandar(RESPOSTAS, "", { ...email, assunto: "[TESTE] " + email.assunto });
    PropertiesService.getDocumentProperties().setProperty("teste", hoje);
    ui.alert("Teste enviado", `Veja o e-mail em ${RESPOSTAS}. Clientes que receberiam hoje: ${destinatarios(edicaoDe(hoje)).length}.`, ui.ButtonSet.OK);
  } catch (erro) {
    ui.alert("Nada foi enviado", erro.message, ui.ButtonSet.OK);
  }
}

function enviarAosClientes() {
  const ui = SpreadsheetApp.getUi(), aviso = (t, m) => ui.alert(t, m, ui.ButtonSet.OK);
  const trava = LockService.getDocumentLock();
  if (!trava.tryLock(1000)) { aviso("Já há um envio em andamento", "Espere ele terminar."); return; }
  try {
    const inicio = Date.now(), hoje = dataDeHoje(), edicao = edicaoDe(hoje);
    if (PropertiesService.getDocumentProperties().getProperty("teste") !== hoje) { aviso("Faça o teste antes", "Use a opção 1, confira o e-mail que chegou à lotérica e volte aqui."); return; }
    const email = prepararEmail(hoje), lista = destinatarios(edicao), cota = MailApp.getRemainingDailyQuota();
    if (!lista.length) { aviso("Ninguém para receber", "Não há cliente autorizado que ainda não tenha recebido o e-mail desta semana."); return; }
    if (cota < 1) { aviso("Limite do Google atingido", "Tente de novo amanhã."); return; }
    const vez = lista.slice(0, cota);
    const ok = ui.alert("Enviar agora?", `Assunto: ${email.assunto}\n\nVai para ${vez.length} de ${lista.length} cliente(s). Não dá para desfazer.`, ui.ButtonSet.YES_NO);
    if (ok !== ui.Button.YES) return;

    const aba = abaEnvios();
    let enviados = 0, falhas = 0, seguidas = 0;
    for (const c of vez) {
      if (Date.now() - inicio > TEMPO_MAXIMO || seguidas >= 3) break;
      // Anota antes de enviar: se a execução cair no meio, ninguém recebe duas vezes.
      aba.appendRow([edicao, c.codigo, "Enviando", new Date()]);
      const linha = aba.getLastRow();
      SpreadsheetApp.flush();
      try {
        mandar(c.email, c.nome, email);
        aba.getRange(linha, 3).setValue("Enviado");
        enviados++; seguidas = 0;
      } catch (erro) {
        aba.getRange(linha, 3).setValue("Falhou");
        console.error("Falha no envio da linha " + linha + ": " + erro.message);
        falhas++; seguidas++;
      }
    }
    const faltam = lista.length - enviados;
    aviso("Envio terminado", `Enviados: ${enviados}. Falhas: ${falhas}.` + (faltam ? ` Faltam ${faltam}: use a opção 2 de novo, hoje ou amanhã, depois do teste do dia. Quem já recebeu não recebe outra vez.` : ""));
  } catch (erro) {
    aviso("O envio parou", erro.message);
  } finally {
    trava.releaseLock();
  }
}

const dataDeHoje = () => Utilities.formatDate(new Date(), "America/Sao_Paulo", "yyyy-MM-dd");

/** A edição é a segunda-feira da semana: cada cliente recebe no máximo um e-mail por edição. */
function edicaoDe(dia) {
  const d = new Date(dia + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return "Semana de " + d.toISOString().slice(0, 10);
}

function abaEnvios() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const aba = planilha.getSheetByName(ABA_ENVIOS) || planilha.insertSheet(ABA_ENVIOS);
  if (aba.getLastRow() === 0) { aba.appendRow(["Edição", "Código", "Situação", "Quando"]); aba.setFrozenRows(1); }
  return aba;
}

/** Só quem autorizou, é maior de 18 e não cancelou em nenhuma linha, nem por e-mail nem por WhatsApp. Um envio por e-mail. */
function destinatarios(edicao) {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA);
  if (!aba || aba.getLastRow() < 2) return [];
  const [topo, ...linhas] = aba.getDataRange().getValues();
  const col = (nome) => { const i = topo.indexOf(nome); if (i < 0) throw new Error(`Falta a coluna "${nome}" na aba ${ABA}.`); return i; };
  const [cNome, cFone, cEmail, c18, cAceita, cCancelou, cCodigo] = ["Nome", "WhatsApp", "E-mail", "Maior de 18", "Aceita mensagens", "Cancelou em", "Código"].map(col);
  const limpo = (v) => String(v).trim().toLowerCase();
  const fone = (v) => String(v).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");

  const recebeu = new Set(abaEnvios().getDataRange().getValues().filter((l) => l[0] === edicao && l[2] !== "Falhou").map((l) => String(l[1])));
  const fora = new Set();
  for (const l of linhas) {
    const email = limpo(l[cEmail]);
    if (limpo(l[cCancelou]) || limpo(l[cAceita]) !== "sim") { fora.add(email); if (fone(l[cFone])) fora.add(fone(l[cFone])); }
    if (recebeu.has(String(l[cCodigo]))) fora.add(email);
  }
  const lista = new Map();
  for (const l of linhas) {
    const email = limpo(l[cEmail]), codigo = String(l[cCodigo]).trim();
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) || !codigo || limpo(l[c18]) !== "sim") continue;
    if (fora.has(email) || fora.has(fone(l[cFone])) || lista.has(email)) continue;
    lista.set(email, { email, codigo, nome: String(l[cNome]) });
  }
  return [...lista.values()];
}

/** O cadastro é público: só um primeiro nome de verdade entra no e-mail. */
function saudacao(nome) {
  const n = String(nome).trim().split(/\s+/)[0];
  return /^[\p{L}'-]{2,20}$/u.test(n) ? `Oi, ${n[0].toUpperCase()}${n.slice(1)}!` : "Oi!";
}

function mandar(para, nome, email) {
  const oi = saudacao(nome);
  MailApp.sendEmail({ to: para, subject: email.assunto, name: REMETENTE, replyTo: RESPOSTAS, body: email.txt.replace("{{oi}}", oi), htmlBody: email.html.replace("{{oi}}", esc(oi)) });
}

function prepararEmail(dia) {
  const ler = (a) => UrlFetchApp.fetch(`${SITE}/${a}`).getContentText("UTF-8");
  return montarEmail(lerConfig(ler("")), JSON.parse(ler("data/boloes.json")).boloes, dia);
}

/** Lê os dados do CONFIG do site como texto, sem executar nada do que vem de lá. */
function lerConfig(pagina) {
  const pegar = (re, nome) => { const m = re.exec(pagina); if (!m) throw new Error(`Não achei "${nome}" no site. O e-mail precisa de ajuste.`); return m[1]; };
  // A lista termina no "]" que fecha a linha, antes do próximo item do CONFIG (recuo de dois espaços)
  const lista = (nome) => JSON.parse(pegar(new RegExp(`\\n  ${nome}:(\\[[\\s\\S]*?\\]),?[ \\t]*(?://[^\\n]*)?\\n(?=  \\S|\\};)`), nome).replace(/([{,])(\w+):/g, '$1"$2":'));
  const [, endereco, horario] = lista("units")[0];
  return {
    prizes: lista("prizes"), results: lista("results"), prizesUpdated: pegar(/\n  prizesUpdated:"([^"]+)"/, "prizesUpdated"),
    virada: pegar(/\n  virada:\{concurso:(\d+)/, "virada"), cnpj: pegar(/\n  cnpj:"([^"]+)"/, "cnpj"), endereco: endereco.split(" · CEP")[0], horario,
  };
}

const LOTERIAS = { mega: ["Mega-Sena", "#14744d"], lf: ["Lotofácil", "#930089"], quina: ["Quina", "#260085"], mais: ["+Milionária", "#2e3078"], time: ["Timemania", "#02702f"], dupla: ["Dupla Sena", "#a61324"] };
const DIAS_SEMANA = { seg: "segunda", ter: "terça", qua: "quarta", qui: "quinta", sex: "sexta", "sáb": "sábado", dom: "domingo" };
// Uma dica por semana, em rodízio. São fatos fixos, que não vencem.
const DICAS = [
  ["Dona Dica", "“Estatisticamente falando: na aposta simples, a chance do prêmio máximo é de 1 em 50.063.860 na Mega-Sena e de 1 em 238.360.500 na +Milionária.”"],
  ["Seu Bolão", "“Cadê a turma? No bolão oficial, cada cota tem o próprio recibo. Guarde o seu: é ele que vale na hora de receber.”"],
  ["Raspinha", "“Conferiu? O prêmio vence 90 dias depois do sorteio. Olhe os bilhetes esquecidos na carteira.”"],
  ["Dona Dica", "“Número atrasado não existe para o globo: cada sorteio começa do zero, e toda combinação tem a mesma chance.”"],
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
const dois = (n) => String(n).padStart(2, "0");
const brl = (v) => "R$ " + v.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+,)/g, ".");
const valor = (p) => { const m = /R\$ ([\d.,]+) (Mil|Milh|Bilh)/i.exec(p); return m ? +m[1].replace(/\./g, "").replace(",", ".") * (/bilh/i.test(m[2]) ? 1e9 : /milh/i.test(m[2]) ? 1e6 : 1e3) : 0; };
const minusculo = (p) => p.replace(/Milh|Bilh/, (x) => x.toLowerCase());

/** Monta assunto, prévia, HTML e texto. Falha, sem enviar nada, se o site estiver com sorteio vencido. */
function montarEmail(C, boloes, envio) {
  const dia = new Date(envio + "T12:00:00-03:00");
  const premios = C.prizes.map(([k, v, d]) => {
    const m = /(seg|ter|qua|qui|sex|sáb|dom), (\d\d)\/(\d\d)/.exec(d);
    if (!m) throw new Error(`Data de sorteio não entendida em ${k}: ${d}`);
    let ano = +envio.slice(0, 4);
    if (+m[3] === 1 && envio.slice(5, 7) === "12") ano++;
    const iso = `${ano}-${m[3]}-${m[2]}`;
    if (iso < envio) throw new Error(`O próximo sorteio de ${k} (${m[2]}/${m[3]}) já passou em ${envio}. Atualize o site antes.`);
    return { k, v: minusculo(v), n: valor(v), dia: m[1], data: `${m[2]}/${m[3]}`, iso };
  });
  const topo = premios.reduce((a, b) => (b.n > a.n ? b : a));
  const visto = /\d\d\/\d\d\/\d{4}/.exec(C.prizesUpdated)?.[0];
  const abertos = boloes.filter((b) => Date.parse(b.encerra) > Date.parse(envio + "T12:00:00-03:00"));
  const semana = Math.floor((dia - new Date("2027-01-04T12:00:00-03:00")) / 6048e5);
  const [quem, dica] = DICAS[((semana % DICAS.length) + DICAS.length) % DICAS.length];
  const nomeTopo = LOTERIAS[topo.k][0], quando = topo.iso === envio ? "hoje" : `${/sáb|dom/.test(topo.dia) ? "no" : "na"} ${DIAS_SEMANA[topo.dia]}`;

  const assunto = `${topo.v} ${quando}, prêmio estimado da ${nomeTopo}`;
  const previa = abertos.length ? `Os resultados da semana e bolões a partir de ${brl(Math.min(...abertos.map((b) => b.precoCota)))} a cota.` : "Veja também os resultados da semana e confira o seu bilhete.";

  const linhas = premios.map((p) => {
    const r = C.results.find((x) => x.lot === p.k);
    if (!r) throw new Error("Sem resultado de " + p.k);
    const virada = r.conc.startsWith(C.virada + " ");
    return { ...p, nome: virada ? "Mega da Virada" : LOTERIAS[p.k][0], proximo: LOTERIAS[p.k][0], cor: LOTERIAS[p.k][1], conc: r.conc, n: r.n.map(dois).join(" "), n2: r.n2?.map(dois).join(" "), extra: r.extra, msg: r.msg.replace("Acumulou!", "Acumulou"), ac: /Acumul/.test(r.msg) };
  });
  const jogos = (b) => b.jogos.map((j) => `${j.quantidade} ${j.quantidade === 1 ? "jogo" : "jogos"} de ${j.dezenas} dezenas`).join(" + ");
  const fim = (b) => { const f = /^\d{4}-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(b.encerra); return `${f[2]}/${f[1]} às ${+f[3]}h${f[4] === "00" ? "" : f[4]}`; };

  const F = "font-family:Arial,Helvetica,sans-serif;";
  const botao = (t, u, fundo = "#f39200", cor = "#1d1200") => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td align="center" bgcolor="${fundo}" style="border-radius:8px"><a href="${u}" target="_blank" style="${F}display:block;padding:15px 18px;font-size:17px;line-height:1.25;font-weight:bold;color:${cor};text-decoration:none">${t}</a></td></tr></table>`;
  const titulo = (t) => `<h2 style="${F}margin:0 0 6px;font-size:21px;line-height:1.25;color:#0a3d73">${t}</h2>`;
  const bloco = (h, fundo = "#ffffff", pe = 26) => `<tr><td bgcolor="${fundo}" style="padding:26px 22px ${pe}px;${F}font-size:16px;line-height:1.5;color:#1b2533">${h}</td></tr>`;
  const par = (t, e = "") => `<p style="margin:0 0 16px;${e}">${t}</p>`;

  const secBoloes = abertos.length
    ? bloco(titulo("Bolões abertos") + par("Preço final por cota, já com a tarifa de serviço. As cotas podem acabar antes do prazo.", "color:#566275;font-size:15px") +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:18px">${abertos.slice(0, 3).map((b) => `<tr><td style="padding:12px 8px 12px 0;border-top:1px solid #dfe3ea;${F}font-size:15px;line-height:1.4;color:#1b2533"><b style="color:${LOTERIAS[b.loteria][1]}">${esc(b.nome || LOTERIAS[b.loteria][0])}</b><br>${jogos(b)}<br><span style="color:#566275">${b.cotas} cotas · à venda até ${fim(b)}</span></td><td align="right" valign="top" style="padding:12px 0;border-top:1px solid #dfe3ea;${F}font-size:20px;font-weight:bold;white-space:nowrap;color:#1b2533">${brl(b.precoCota)}</td></tr>`).join("")}</table>` +
      botao("Escolher minha cota", link("boloes")), "#fff6e6")
    : bloco(titulo("Quer jogar em grupo?") + par("No bolão, você paga só a sua cota e recebe um recibo próprio. Os bolões mudam durante a semana: veja quais estão abertos agora.") + botao("Ver os bolões abertos", link("comprar")), "#fff6e6");

  const sair = "https://wa.me/5547992893695?text=" + encodeURIComponent("Olá! Não quero mais receber os e-mails da Loterias Zimmermann. Meu e-mail é: ");
  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(assunto)}</title></head>
<body style="margin:0;padding:0;background:#e9edf2">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#e9edf2">${esc(previa)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#e9edf2"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff">
<tr><td bgcolor="#005ca9" style="padding:22px 22px 28px;${F}color:#ffffff">
<p style="margin:0 0 24px;font-size:16px;line-height:1.4"><b>Loterias Zimmermann</b><br>Gaspar/SC</p>
<p style="margin:0 0 6px;font-size:17px;line-height:1.4">{{oi}} O maior prêmio da semana é da <b>${nomeTopo}</b>:</p>
<h1 style="margin:0 0 6px;font-size:40px;line-height:1.1;color:#ffffff">${topo.v}</h1>
<p style="margin:0;font-size:17px;line-height:1.4">Prêmio estimado. Sorteio ${topo.iso === envio ? "hoje" : DIAS_SEMANA[topo.dia]}, ${topo.data}.</p>
</td></tr>
${secBoloes}
${bloco(titulo("Resultados e próximos prêmios") + `<p style="margin:0 0 14px;color:#566275;font-size:15px">Em ${visto}, no site oficial das loterias. Prêmios estimados.</p>` +
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${linhas.map((l) => `<tr><td valign="top" style="padding:12px 10px 12px 0;border-top:1px solid #dfe3ea;${F}font-size:15px;line-height:1.45;color:#1b2533"><b style="color:${l.cor};font-size:16px">${l.nome}</b><br><b style="font-size:16px">${l.n}</b>${l.n2 ? `<br>2º sorteio: <b>${l.n2}</b>` : ""}${l.extra ? `<br>${esc(l.extra)}` : ""}<br><span style="color:#566275">Concurso ${esc(l.conc.split(" · ")[0])}, ${esc(l.conc.split(" · ")[1].slice(0, 5))}<br>${esc(l.msg)}</span></td><td width="126" align="right" valign="top" style="padding:12px 0;border-top:1px solid #dfe3ea;${F}font-size:14px;line-height:1.45;color:#566275">Próximo<br><b style="font-size:16px;color:#1b2533;white-space:nowrap">${l.v}</b><br>${l.dia}, ${l.data}</td></tr>`).join("")}</table>` +
  `<p style="margin:14px 0 0"><a href="${link("conferidor")}" target="_blank" style="color:#005ca9;font-weight:bold">Conferir o meu jogo</a></p>`)}
${bloco(titulo(quem + ", da Turma da Sorte") + par(dica) + `<p style="margin:0"><a href="${link("gerador")}" target="_blank" style="color:#005ca9;font-weight:bold">Gerar minhas dezenas da sorte, grátis</a></p>`)}
<tr><td bgcolor="#f2f4f7" style="padding:22px;${F}font-size:14px;line-height:1.55;color:#4a5668">
<p style="margin:0 0 12px"><b>Jogue com responsabilidade · Proibido para menores de 18 anos</b></p>
<p style="margin:0 0 12px">Loterias Zimmermann, casa lotérica credenciada · CNPJ ${C.cnpj}<br>${esc(C.endereco)}<br>${esc(C.horario)}</p>
<p style="margin:0">Você recebe este e-mail porque autorizou os avisos no nosso site. Para parar, responda com a palavra PARAR ou <a href="${sair}" target="_blank" style="color:#005ca9">avise pelo WhatsApp</a>.</p>
</td></tr></table></td></tr></table>
</body></html>
`;
  const txt = `{{oi}}

O maior prêmio da semana é da ${nomeTopo}: ${topo.v} (prêmio estimado). Sorteio ${DIAS_SEMANA[topo.dia]}, ${topo.data}.

${abertos.length ? `BOLÕES ABERTOS (preço final por cota; as cotas podem acabar antes do prazo)\n${abertos.slice(0, 3).map((b) => `${b.nome || LOTERIAS[b.loteria][0]}: ${jogos(b)}, ${b.cotas} cotas, ${brl(b.precoCota)} por cota, até ${fim(b)}`).join("\n")}\nEscolher minha cota: ${link("boloes")}` : `QUER JOGAR EM GRUPO?\nNo bolão, você paga só a sua cota e recebe um recibo próprio. Veja quais estão abertos agora: ${link("comprar")}`}

RESULTADOS E PRÓXIMOS PRÊMIOS
Em ${visto}, no site oficial das loterias. Prêmios estimados.

${linhas.map((l) => `${l.nome} (${l.conc}): ${l.n}${l.n2 ? ` | 2º sorteio: ${l.n2}` : ""}${l.extra ? ` | ${l.extra}` : ""}. ${l.msg}.\nPróximo: ${l.v}, ${l.dia}, ${l.data}`).join("\n\n")}

Conferir o meu jogo: ${link("conferidor")}

${quem.toUpperCase()}, DA TURMA DA SORTE
${dica}
Gerar minhas dezenas da sorte, grátis: ${link("gerador")}

Jogue com responsabilidade · Proibido para menores de 18 anos

Loterias Zimmermann, casa lotérica credenciada · CNPJ ${C.cnpj}
${C.endereco} · ${C.horario}

Você recebe este e-mail porque autorizou os avisos no nosso site. Para parar, responda com a palavra PARAR.
`;
  return { assunto, previa, html, txt };
}
