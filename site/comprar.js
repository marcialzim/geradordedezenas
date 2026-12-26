/* Botões gerais de compra (data-alterna) e o endereço #comprar (bio e stories): um clique abre a 13115, o seguinte a 13114, e assim por diante.
   A primeira vez no aparelho é sorteada, para as duas unidades receberem clientes por igual.
   Links de um bolão ou de uma unidade específica não levam data-alterna: o bolão só existe na unidade dele. */
(() => {
  const UNIDADES = ["13115", "13114"], CHAVE = "lz_unidade";
  let vez = Math.random() < 0.5 ? 0 : 1;
  const ler = () => { try { const i = UNIDADES.indexOf(localStorage.getItem(CHAVE)); if (i >= 0) vez = i; } catch {} };
  const alvo = (e) => e.target.closest?.("a[data-alterna]");
  const trocar = (url) => { ler(); return url.replace(/\d+$/, "0" + UNIDADES[vez]); };
  const passar = () => { vez = 1 - vez; try { localStorage.setItem(CHAVE, UNIDADES[vez]); } catch {} };
  const apontar = (a) => { a.href = trocar(a.href); };

  /** Endereço da unidade da vez, já passando a vez à outra; usado pelo endereço #comprar. */
  globalThis.alternarCompra = (url) => { const u = trocar(url); passar(); return u; };

  // Já ao encostar, para valer também ao segurar o botão e abrir em nova aba.
  addEventListener("pointerdown", (e) => { const a = alvo(e); if (a) apontar(a); }, true);
  addEventListener("click", (e) => {
    const a = alvo(e);
    if (!a) return;
    apontar(a);
    passar();
  }, true);
})();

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
<a style="${b}background:#f39200;color:#1d1200">Ver os bolões</a><a href="https://wa.me/5547992893695?text=${encodeURIComponent("Olá! Tentei comprar um bolão pelo site e o aplicativo deu erro. Podem me ajudar?")}" style="${b}background:#25d366;color:#06331a">Pedir ajuda no WhatsApp</a><button type="button" style="${b}background:#e6eaf0;color:#1b2533">Fechar</button>`;
    d.querySelector("a").href = url;
    d.querySelector("button").onclick = () => d.remove();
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
