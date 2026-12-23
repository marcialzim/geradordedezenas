import vm from "node:vm";
import { readFileSync } from "node:fs";

/** Carrega o Codigo.gs com uma planilha em memória. */
export function carregar({ ocupada = false, comErro = false } = {}) {
  const linhas = [];
  let existe = false;
  const aba = {
    getLastRow: () => linhas.length,
    setFrozenRows() {},
    appendRow(l) { if (comErro) throw new Error("erro simulado"); linhas.push([...l]); },
    // Como na planilha real, o apóstrofo inicial não aparece no valor lido
    getRange: (lin, col, n) => ({ getValues: () => linhas.slice(lin - 1, lin - 1 + n).map((l) => [String(l[col - 1]).replace(/^'/, "")]) }),
  };
  const ctx = vm.createContext({
    Date, console: { error() {} },
    SpreadsheetApp: { flush() {}, getActiveSpreadsheet: () => ({ getSheetByName: () => (existe ? aba : null), insertSheet: () => { existe = true; return aba; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !ocupada, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
  });
  vm.runInContext(readFileSync(new URL("../Codigo.gs", import.meta.url), "utf8"), ctx);
  const postCru = (contents) => JSON.parse(ctx.doPost({ postData: { contents } }).t);
  return { linhas, postCru, post: (o) => postCru(JSON.stringify(o)) };
}

export const cadastro = (mais = {}) => ({
  id: "a".repeat(32), nome: "Maria Teste", whatsapp: "47900000000", email: "maria@example.com", cidade: "Gaspar/SC",
  maiorDe18: true, aceitouTermos: true, recebeMensagens: true, autorizadoEm: "2026-12-23T15:00:00.000Z", versaoPolitica: "23/12/2026", ...mais,
});
