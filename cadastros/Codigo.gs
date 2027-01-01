/**
 * Recebe os cadastros do site da Loterias Zimmermann e grava nesta planilha.
 * Instalação: veja LEIA-ME.md. Depois de colar, execute "configurar" uma vez.
 */
const ABA = "Cadastros";
const COLUNAS = [
  "Recebido em", "Nome", "WhatsApp", "E-mail", "Cidade", "Maior de 18", "Aceitou os termos",
  "Aceita mensagens", "Data da autorização", "Versão da política", "Cancelou em", "Código",
];
const COL_CODIGO = COLUNAS.indexOf("Código") + 1;
const TAMANHO_MAXIMO = 4000;
// O site não pede mais e-mail e manda isto no lugar, para funcionar também com a versão antiga deste script
const SEM_EMAIL = "nao-informado@cadastro.invalid";

/** Cria a aba com o cabeçalho. Pode ser executada de novo sem apagar nada. */
function configurar() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const aba = planilha.getSheetByName(ABA) || planilha.insertSheet(ABA);
  if (aba.getLastRow() === 0) {
    aba.appendRow(COLUNAS);
    aba.setFrozenRows(1);
  }
  return aba;
}

/** Abrir o endereço no navegador mostra se o serviço está no ar. */
function doGet() {
  return responder({ ok: true, servico: "cadastros" });
}

/** O site só considera o cadastro entregue quando recebe { ok: true }. */
function doPost(e) {
  const corpo = (e && e.postData && e.postData.contents) || "";
  const cadastro = validar(corpo);
  if (!cadastro) return responder({ ok: false, recusado: true });

  const trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) return responder({ ok: false });
  try {
    const aba = configurar();
    // O site reenvia quando fica sem resposta: o código evita linhas repetidas.
    if (!jaExiste(aba, cadastro.id)) {
      aba.appendRow([
        new Date(), texto(cadastro.nome), texto(cadastro.whatsapp), texto(cadastro.email), texto(cadastro.cidade),
        "Sim", "Sim", "Sim", new Date(cadastro.autorizadoEm), texto(cadastro.versaoPolitica), "", texto(cadastro.id),
      ]);
      SpreadsheetApp.flush();
    }
    return responder({ ok: true });
  } catch (erro) {
    console.error("Falha ao gravar cadastro: " + erro.message);
    return responder({ ok: false });
  } finally {
    trava.releaseLock();
  }
}

/** Devolve só os campos esperados, ou null se algo obrigatório faltar. */
function validar(corpo) {
  if (!corpo || corpo.length > TAMANHO_MAXIMO) return null;
  let d;
  try { d = JSON.parse(corpo); } catch (erro) { return null; }
  if (!d || typeof d !== "object") return null;
  const campo = (nome, max) => (typeof d[nome] === "string" ? d[nome].trim().slice(0, max) : "");
  const c = {
    id: campo("id", 60), nome: campo("nome", 120), whatsapp: campo("whatsapp", 20), email: campo("email", 160),
    cidade: campo("cidade", 80), autorizadoEm: campo("autorizadoEm", 40), versaoPolitica: campo("versaoPolitica", 40),
  };
  if (c.email === SEM_EMAIL) c.email = "";
  const valido = /^[\w-]{16,60}$/.test(c.id) && c.nome && /^\d{10,}$/.test(c.whatsapp) &&
    (!c.email || /^\S+@\S+\.\S+$/.test(c.email)) && !isNaN(Date.parse(c.autorizadoEm)) &&
    d.maiorDe18 === true && d.aceitouTermos === true && d.recebeMensagens === true;
  return valido ? c : null;
}

function jaExiste(aba, id) {
  const linhas = aba.getLastRow() - 1;
  if (linhas < 1) return false;
  return aba.getRange(2, COL_CODIGO, linhas, 1).getValues().some((l) => String(l[0]) === id);
}

/** O apóstrofo faz a planilha guardar como texto, sem executar fórmulas digitadas no formulário. */
function texto(v) {
  return v ? "'" + v : "";
}

function responder(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
