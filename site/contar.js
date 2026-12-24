/* Conta visitas e cliques em comprar bolão. Só envia "visita" ou "clique" e se é a primeira vez do dia
   neste aparelho; nada que identifique a pessoa. Os números aparecem em /painel. */
(() => {
  if (navigator.webdriver) return; // robôs
  const dia = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const contar = (tipo) => {
    let primeira = 1;
    try {
      if (localStorage.getItem("lz_" + tipo) === dia) primeira = 0;
      else localStorage.setItem("lz_" + tipo, dia);
    } catch {}
    navigator.sendBeacon?.("/api/contar", tipo + " " + primeira);
  };
  contar("visita");

  // Botão que só abre a janela de compra conta uma vez; o clique seguinte, dentro da janela, não conta de novo.
  let jaContou = false;
  addEventListener("click", (e) => {
    const a = e.target.closest?.("a,[data-cx]");
    if (!a) return;
    const vaiAoSite = /\/bolao-caixa\/|bolao\.html/.test(a.getAttribute("href") ?? "");
    if (vaiAoSite && jaContou && a.closest("#dlgCx")) jaContou = false;
    else if (vaiAoSite) contar("clique");
    else if (a.hasAttribute("data-cx")) { jaContou = true; contar("clique"); }
  }, true);
})();
