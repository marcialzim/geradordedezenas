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

  // O endereço #comprar (bio e stories) leva direto à compra, sem clique no site.
  if (location.hash === "#comprar") contar("clique");
  addEventListener("click", (e) => {
    const a = e.target.closest?.("a,[data-cx]");
    if (a && (a.hasAttribute("data-cx") || /\/bolao-caixa\/|bolao\.html/.test(a.getAttribute("href") ?? ""))) contar("clique");
  }, true);
})();
