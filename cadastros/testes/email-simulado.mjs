import vm from "node:vm";
import { readFileSync } from "node:fs";

const fonte = (a) => readFileSync(new URL("../" + a, import.meta.url), "utf8");
export const COLUNAS = ["Recebido em", "Nome", "WhatsApp", "E-mail", "Cidade", "Maior de 18", "Aceitou os termos", "Aceita mensagens", "Data da autorização", "Versão da política", "Cancelou em", "Código"];
export const pessoa = (n, mais = {}) => COLUNAS.map((c) => ({ Nome: "Ana Teste", WhatsApp: "4790000000" + n, "E-mail": `c${n}@example.com`, "Maior de 18": "Sim", "Aceitou os termos": "Sim", "Aceita mensagens": "Sim", Código: "codigo-" + n, ...mais })[c] ?? "");

/** Codigo.gs e Email.gs juntos, como no Google, com planilha, e-mail e site de mentira. */
export function carregarEmail({ pessoas = [], site = {}, hoje = "2027-01-04", cota = 100, falhaPara = [], resposta = "YES" } = {}) {
  const novaAba = (linhas = []) => ({
    linhas, getLastRow: () => linhas.length, setFrozenRows() {}, appendRow: (l) => linhas.push([...l]),
    getDataRange: () => ({ getValues: () => linhas.map((l) => [...l]) }),
    getRange: (lin, col) => ({ setValue: (v) => { linhas[lin - 1][col - 1] = v; } }),
  });
  const abas = { Cadastros: novaAba([COLUNAS, ...pessoas]) }, enviados = [], avisos = [], props = {};
  const ui = { ButtonSet: { OK: "OK", YES_NO: "YES_NO" }, Button: { YES: "YES" }, alert: (t, m, b) => { avisos.push(`${t}: ${m}`); return b === "YES_NO" ? resposta : "OK"; } };
  const estado = { hoje };
  const ctx = vm.createContext({
    console: { error() {} },
    SpreadsheetApp: { flush() {}, getUi: () => ui, getActiveSpreadsheet: () => ({ getSheetByName: (n) => abas[n] ?? null, insertSheet: (n) => (abas[n] = novaAba()) }) },
    LockService: { getDocumentLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getDocumentProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => "dono@example.com" }) },
    Utilities: { formatDate: () => estado.hoje },
    UrlFetchApp: { fetch: (u) => ({ getContentText: () => site[new URL(u).pathname] }) },
    MailApp: { getRemainingDailyQuota: () => cota - enviados.length, sendEmail: (m) => { if (falhaPara.includes(m.to)) throw new Error("recusado"); enviados.push(m); } },
  });
  vm.runInContext(fonte("Codigo.gs") + "\n" + fonte("Email.gs"), ctx);
  return { ctx, abas, enviados, avisos, estado };
}
