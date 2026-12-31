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

/* Caminho da compra, escolhido em data/compra.json (docs/vigia-da-compra.md):
   "direto" = o botão abre a página da unidade; "geral" = o link da unidade falhou, o cliente busca a lotérica na página geral;
   "fora" = nem a página geral mostra bolões (vale até "ate"; depois volta a "geral", para um aviso esquecido não travar a venda).
   Quem volta para cá depois de tentar comprar responde se os bolões apareceram: é o sinal que não depende da internet da lotérica. */
(() => {
  // "/bolao-caixa" sem código só abre para quem já entrou na conta; sem login, cai na página inicial (visto em 31/12/2026).
  const GERAL = "https://www.loteriasonline.caixa.gov.br/silce-web/#/inicio-bolao", UNIDADE = /\/bolao-caixa\/0(\d{5})$/;
  const B = "display:block;width:100%;box-sizing:border-box;border:0;border-radius:12px;padding:15px;margin-top:12px;font-family:inherit;font-weight:800;font-size:17px;line-height:1.2;text-align:center;text-decoration:none;cursor:pointer;";
  const LARANJA = B + "background:#f39200;color:#1d1200", CINZA = B + "background:#e6eaf0;color:#1b2533", VERDE = B + "background:#25d366;color:#06331a";
  const AJUDA = "https://wa.me/5547992893695?text=" + encodeURIComponent("Olá! Tentei comprar um bolão pelo site e os bolões não apareceram. Podem me ajudar?");
  let modo = "direto", ultimo = "013115";

  const ler = (d) => {
    if (d?.modo === "fora") return Date.parse(d.ate) > Date.now() ? "fora" : "geral";
    return d?.modo === "geral" ? "geral" : "direto";
  };
  const aplicar = (m) => {
    modo = m;
    const aviso = document.getElementById("semLista");
    if (aviso) aviso.hidden = m === "direto";
  };
  /** Pronto quando o caminho foi lido, ou depois de 1,5 s, para nunca segurar a compra. */
  globalThis.caminhoLido = Promise.race([
    fetch(new URL("data/compra.json", document.currentScript.src), { cache: "no-cache" }).then((r) => r.json()).then((d) => aplicar(ler(d))).catch(() => {}),
    new Promise((ok) => setTimeout(ok, 1500)),
  ]);

  const janela = (html) => {
    document.getElementById("caminhoCompra")?.remove();
    const d = document.createElement("dialog");
    d.id = "caminhoCompra";
    d.style.cssText = "border:0;border-radius:18px;padding:22px;max-width:min(440px,calc(100vw - 32px));box-sizing:border-box;background:#fff;color:#1b2533;font-size:17px;line-height:1.5";
    d.innerHTML = html + `<button type="button" data-fechar style="${CINZA}">Fechar</button>`;
    d.querySelector("[data-fechar]").onclick = () => d.close();
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
    return d;
  };
  const TITULO = 'style="font-size:21px;line-height:1.25;display:block;margin-bottom:8px"';

  const comoAchar = (codigo) => {
    ultimo = codigo;
    const d = janela(`<b ${TITULO}>Nossos bolões estão em outro caminho</b>O link direto do site oficial está com falha. Pela página geral, você acha assim:
<ol style="margin:12px 0 0;padding-left:22px"><li>Toque em <b>Compre seu bolão</b>. Se o site pedir, entre na sua conta e toque de novo.</li><li>No campo <b>Lotéricas</b>, digite ou cole <b style="font-size:20px;letter-spacing:1px;white-space:nowrap">${codigo}</b>.</li><li>Escolha <b>Loterias Zimmermann</b>.</li><li>Toque em <b>Aplicar</b>.</li></ol>
<p style="margin:12px 0 0;padding:10px 12px;border-radius:10px;background:#fff4dc">O site oficial está com muita procura hoje. Se aparecer uma <b>fila de espera</b>, deixe a página aberta. Se ele pedir para tentar de novo, volte em alguns minutos.</p>
<a href="${GERAL}" style="${LARANJA}">Copiar o código e abrir</a>`);
    d.querySelector("a").addEventListener("click", () => { navigator.clipboard?.writeText(codigo).catch(() => {}); });
  };
  const foraDoAr = () => janela(`<b ${TITULO}>O site oficial está instável</b>Os bolões não estão abrindo no site oficial das loterias agora. Tente de novo mais tarde. Em Gaspar/SC, você também pode comprar no balcão.
<a href="${GERAL}" style="${LARANJA}">Tentar mesmo assim</a><a href="${AJUDA}" style="${VERDE}">Tirar dúvidas no WhatsApp</a>`);

  /** Mostra o outro caminho quando o link da unidade está com falha. Devolve true se mostrou. */
  globalThis.desviarCompra = (url) => {
    const m = UNIDADE.exec(url);
    if (!m || modo === "direto") return false;
    if (modo === "fora") foraDoAr(); else comoAchar("0" + m[1]);
    return true;
  };

  // ----- Pergunta na volta -----
  const IDA = "lz_ida", FEITA = "lz_perguntou";
  const dia = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const guardar = (url) => {
    const m = UNIDADE.exec(url), codigo = m ? "0" + m[1] : ultimo;
    try { sessionStorage.setItem(IDA, JSON.stringify({ em: Date.now(), rota: m ? "direto" : "geral", codigo })); } catch {}
  };
  globalThis.anotarIda = guardar;
  const perguntar = () => {
    let ida;
    try {
      ida = JSON.parse(sessionStorage.getItem(IDA));
      if (!ida || Date.now() - ida.em < 4000) return;
      sessionStorage.removeItem(IDA);
      if (Date.now() - ida.em > 15 * 6e4 || localStorage.getItem(FEITA) === dia()) return;
      localStorage.setItem(FEITA, dia());
    } catch { return; }
    if (document.getElementById("avisoApp") || document.getElementById("perguntaCompra")) return;
    const p = document.createElement("div"), b = "border:0;border-radius:10px;padding:12px 18px;min-height:44px;font:inherit;font-weight:800;cursor:pointer;";
    p.id = "perguntaCompra";
    p.setAttribute("role", "region");
    p.setAttribute("aria-label", "Pergunta sobre a compra");
    p.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:9000;max-width:520px;margin:0 auto;box-sizing:border-box;background:#fff;color:#1b2533;border:1px solid #c9d2de;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.28);padding:16px;font-size:17px;line-height:1.4";
    p.innerHTML = `<b>Os bolões apareceram para você?</b><div style="display:flex;gap:10px;margin-top:12px"><button type="button" data-r="sim" style="${b}flex:1;background:#e6eaf0;color:#1b2533">Sim</button><button type="button" data-r="nao" style="${b}flex:1;background:#f39200;color:#1d1200">Não</button><button type="button" aria-label="Fechar" style="${b}background:none;color:#566275">✕</button></div>`;
    p.onclick = (e) => {
      const q = e.target.closest("button");
      if (!q) return;
      p.remove();
      if (q.dataset.r) globalThis.contarLista?.(ida.rota, q.dataset.r);
      if (q.dataset.r === "nao") { if (ida.rota === "direto") comoAchar(ida.codigo); else foraDoAr(); }
    };
    document.body.append(p);
  };
  addEventListener("pageshow", () => setTimeout(perguntar, 300));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(perguntar, 300); });

  addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href*="/bolao-caixa"],a[href*="/inicio-bolao"]');
    if (!a) return;
    if (desviarCompra(a.href)) e.preventDefault();
    else guardar(a.href);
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

  const seguir = (url) => {
    clearTimeout(espera);
    if (ativo && PAUSA) espera = setTimeout(ir, PAUSA, url);
    else ir(url);
  };
  /** Abre a página de compra pelo endereço #comprar (bio, stories e anúncios), já pelo caminho que está funcionando. */
  globalThis.abrirCompra = async (url) => {
    await caminhoLido;
    if (desviarCompra(url)) return;
    anotarIda(url);
    seguir(url);
  };
  if (!ativo) return;

  addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href*="/bolao-caixa"],a[href*="/inicio-bolao"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (!PAUSA) { abriuEm = Date.now(); destino = a.href; return; }
    e.preventDefault();
    desfazer();
    const html = a.innerHTML;
    a.textContent = "Abrindo…";
    desfazer = () => { a.innerHTML = html; desfazer = () => {}; };
    seguir(a.href);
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
