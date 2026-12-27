/* Conta visitas e cliques em comprar bolão. Só envia "visita", "clique", "story", "google", "insta" ou "clique_insta" e se é a primeira vez do dia
   neste aparelho; nada que identifique a pessoa. Os números aparecem em /painel. */
(() => {
  if (navigator.webdriver) return; // robôs

  // Aparelhos da equipe e testes ficam fora da contagem: abrir qualquer página com ?contar=nao, ou usar o botão do painel.
  // Fica guardado no aparelho; ?contar=sim volta a contar.
  const url = new URLSearchParams(location.search);
  try {
    if (url.get("contar") === "nao") localStorage.setItem("lz_fora", "1");
    if (url.get("contar") === "sim") localStorage.removeItem("lz_fora");
    if (localStorage.getItem("lz_fora")) return;
  } catch {}
  if (url.get("contar") === "nao") return; // sem armazenamento, vale só para esta página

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
  const de = url.get("de");
  if (de === "story") contar("story");

  // Quem veio da busca do Google ou do perfil no mapa (o link de lá é /loterica-em-gaspar?de=google).
  let origem = "";
  try { origem = new URL(document.referrer).hostname; } catch {}
  if (de === "google" || /^(www\.)?google\.(com|[a-z]{2})(\.[a-z]{2})?$/.test(origem)) contar("google");

  // Quem veio do Instagram: o navegador de dentro do aplicativo se identifica, e nos outros o endereço de origem é do Instagram.
  // Vale para bio, stories, posts e mensagens, sem precisar de link especial.
  const doInsta = /Instagram/.test(navigator.userAgent) || /(^|\.)instagram\.com$/.test(origem);
  if (doInsta && origem !== location.hostname) contar("insta"); // passar de uma página nossa para outra não é nova chegada
  const clicou = () => {
    let veio = doInsta;
    try { veio ||= localStorage.getItem("lz_insta") === dia; } catch {}
    contar("clique");
    if (veio) contar("clique_insta");
  };

  // O endereço #comprar (bio e stories) leva direto à compra, sem clique no site.
  if (location.hash === "#comprar") clicou();
  addEventListener("click", (e) => {
    const a = e.target.closest?.("a,[data-cx]");
    if (a && (a.hasAttribute("data-cx") || /\/bolao-caixa\/|bolao\.html/.test(a.getAttribute("href") ?? ""))) clicou();
  }, true);
})();
