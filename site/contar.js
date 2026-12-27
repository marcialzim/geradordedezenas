/* Conta visitas e cliques em comprar bolão. Só envia "visita", "clique", "story" ou "google" e se é a primeira vez do dia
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

  // Link dos stories: /?de=story#comprar. A compra continua igual; a marca só separa a contagem.
  const de = new URLSearchParams(location.search).get("de");
  if (de === "story") contar("story");

  // Quem veio da busca do Google ou do perfil no mapa (o link de lá é /loterica-em-gaspar?de=google).
  let origem = "";
  try { origem = new URL(document.referrer).hostname; } catch {}
  if (de === "google" || /^(www\.)?google\.(com|[a-z]{2})(\.[a-z]{2})?$/.test(origem)) contar("google");

  // O endereço #comprar (bio e stories) leva direto à compra, sem clique no site.
  if (location.hash === "#comprar") contar("clique");
  addEventListener("click", (e) => {
    const a = e.target.closest?.("a,[data-cx]");
    if (a && (a.hasAttribute("data-cx") || /\/bolao-caixa\/|bolao\.html/.test(a.getAttribute("href") ?? ""))) contar("clique");
  }, true);
})();
