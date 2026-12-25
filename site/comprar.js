/* Compra no celular sem cair no aplicativo oficial.
   O site oficial liga o aplicativo dele a todas as suas páginas (/.well-known/apple-app-site-association e assetlinks.json,
   lidos em 24/12/2026): no iPhone e no Android, tocar em qualquer link de lá abre o aplicativo, se estiver instalado.
   Aqui o próprio botão espera um instante e abre o link, para a abertura não contar como toque.
   Se mesmo assim o aplicativo abrir, quem volta para cá vê como comprar pelo navegador. */
(() => {
  const PAUSA = 1500; // ms. O navegador trata até cerca de 1 s depois do toque como toque. 0 = link direto, só com o aviso na volta

  const ua = navigator.userAgent, android = /Android/.test(ua);
  const celular = android || /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPad se diz Mac
  // Os navegadores de dentro do Instagram, Facebook etc. já abrem a página web: lá nada muda.
  const ativo = celular && !/Instagram|FBAN|FBAV|FB_IAB/.test(ua);

  let espera = 0, abriuEm = 0, saiu = false, foiAoApp = "", desfazer = () => {}, destino = "";
  const ir = (url) => { abriuEm = Date.now(); destino = url; location.href = url; };

  /** Abre a página de compra; usado também pelo endereço #comprar. */
  globalThis.abrirCompra = (url) => {
    clearTimeout(espera);
    if (ativo && PAUSA) espera = setTimeout(ir, PAUSA, url);
    else ir(url);
  };
  if (!ativo) return;

  addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href*="/bolao-caixa/"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (!PAUSA) { abriuEm = Date.now(); destino = a.href; return; }
    e.preventDefault();
    desfazer();
    const html = a.innerHTML;
    a.textContent = "Abrindo…";
    desfazer = () => { a.innerHTML = html; desfazer = () => {}; };
    abrirCompra(a.href);
  });

  const avisar = (url) => {
    document.getElementById("avisoApp")?.remove();
    const d = document.createElement("dialog"), b = "display:block;width:100%;box-sizing:border-box;border:0;border-radius:12px;padding:15px;margin-top:12px;font-family:inherit;font-weight:800;font-size:17px;line-height:1.2;text-align:center;text-decoration:none;";
    d.id = "avisoApp";
    d.style.cssText = "border:0;border-radius:18px;padding:22px;max-width:min(420px,calc(100vw - 32px));box-sizing:border-box;background:#fff;color:#1b2533;font-size:17px;line-height:1.5";
    d.innerHTML = `<b style="font-size:21px;line-height:1.25;display:block;margin-bottom:8px">O aplicativo abriu com erro?</b>Compre pelo navegador: toque e <b>segure</b> o botão laranja e escolha <b>Abrir em nova ${android ? "guia" : "aba"}</b>.
<a style="${b}background:#f39200;color:#1d1200">Ver os bolões</a><button type="button" style="${b}background:#005ca9;color:#fff">Copiar o link</button><a href="https://wa.me/5547992893695?text=${encodeURIComponent("Olá! Tentei comprar um bolão pelo site e o aplicativo deu erro. Podem me ajudar?")}" style="${b}background:#25d366;color:#06331a">Pedir ajuda no WhatsApp</a><button type="button" style="${b}background:#e6eaf0;color:#1b2533">Fechar</button>`;
    d.querySelector("a").href = url;
    const [copiar, fechar] = d.querySelectorAll("button");
    // Endereço colado na barra do navegador abre a página web, não o aplicativo
    copiar.onclick = async () => {
      try { await navigator.clipboard.writeText(url); copiar.textContent = "Copiado! Cole na barra de endereço"; }
      catch { prompt("Copie o link e cole na barra de endereço:", url); }
    };
    fechar.onclick = () => d.remove();
    document.body.append(d);
    d.showModal();
  };

  // Página escondida logo depois de abrir o link, sem ter saído daqui: foi o aplicativo que abriu.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      desfazer();
      if (!saiu && abriuEm && Date.now() - abriuEm < 5000) foiAoApp = destino;
      abriuEm = 0;
    } else if (foiAoApp) { avisar(foiAoApp); foiAoApp = ""; }
  });
  addEventListener("pagehide", () => { saiu = true; foiAoApp = ""; desfazer(); });
  addEventListener("pageshow", () => { saiu = false; });
})();
