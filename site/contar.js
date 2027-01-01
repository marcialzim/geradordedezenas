/* Conta visitas e cliques em comprar bolão. Só envia "visita", "clique", "story" e a rede de onde a pessoa veio ("rede:facebook"),
   os passos do cadastro ("passo:gerou")
   e se é a primeira vez do dia neste aparelho; nada que identifique a pessoa. Os números aparecem em /painel. */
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

  // De onde a pessoa veio. Vale nesta ordem: a marca do link (?de=whatsapp), o navegador de dentro do aplicativo
  // (Instagram, Facebook e TikTok se identificam) e o endereço de origem. O WhatsApp quase nunca diz a origem:
  // só conta como WhatsApp quem usa um link com ?de=whatsapp.
  const REDES = {
    instagram: /(^|\.)instagram\.com$/, facebook: /(^|\.)(facebook|fb|messenger)\.com$/, whatsapp: /(^|\.)whatsapp\.com$/,
    google: /^(www\.)?google\.(com|[a-z]{2})(\.[a-z]{2})?$/, tiktok: /(^|\.)tiktok\.com$/, youtube: /(^|\.)(youtube\.com|youtu\.be)$/, email: /^(mail\.google\.com|outlook\.(live|office)\.com|mail\.yahoo\.com)$/, x: /^(t\.co|(.+\.)?(x|twitter)\.com)$/,
  };
  const ua = navigator.userAgent;
  let origem = "";
  try { origem = new URL(document.referrer).hostname; } catch {}
  const lembrada = () => { try { const [d, r] = (localStorage.getItem("lz_rede") ?? "").split(" "); return d === dia ? r : ""; } catch { return ""; } };
  const achar = () => {
    if (Object.hasOwn(REDES, de ?? "")) return de;
    if (/Instagram/.test(ua)) return "instagram";
    if (/FBAN|FBAV|FB_IAB/.test(ua)) return "facebook";
    if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";
    if (!origem || origem === location.hostname) return "";
    return Object.keys(REDES).find((r) => REDES[r].test(origem)) ?? "outros";
  };
  const achada = achar();
  // Quem volta direto no mesmo dia continua na rede por onde chegou.
  const rede = achada || lembrada() || "direto";
  if (achada) try { localStorage.setItem("lz_rede", dia + " " + achada); } catch {}
  if (origem !== location.hostname) contar("rede:" + rede); // passar de uma página nossa para outra não é nova chegada
  // Resposta de quem voltou do site oficial (comprar.js): os bolões apareceram? rota = "direto" ou "geral", resposta = "sim" ou "nao".
  globalThis.contarLista = (rota, resposta) => contar(`lista_${rota}:${resposta}`);
  // Caminho do cadastro (index.html): "gerou" dezenas, abriu o "form", fez o "cadastro", autorizou "avisos".
  globalThis.contarPasso = (passo) => contar("passo:" + passo);
  const clicou = () => { contar("clique"); contar("clique_rede:" + rede); };

  // O endereço #comprar (bio e stories) leva direto à compra, sem clique no site.
  if (location.hash === "#comprar") clicou();
  addEventListener("click", (e) => {
    const a = e.target.closest?.("a,[data-cx]");
    if (a?.closest("#caminhoCompra")) return; // escolha da lotérica: o clique no botão já contou
    if (a && (a.hasAttribute("data-cx") || /\/bolao-caixa\/|bolao\.html/.test(a.getAttribute("href") ?? ""))) clicou();
  }, true);
})();
