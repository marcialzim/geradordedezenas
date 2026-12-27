/* Pixel do Meta: mede quem toca em Comprar, para a campanha de vendas.
   Desligado enquanto PIXEL_META estiver vazio: nada é carregado, nenhum aviso aparece e os textos do site não mudam.
   Ligado, só carrega depois de a pessoa confirmar 18 anos (na página principal) e aceitar os cookies de anúncio.
   Antes de ligar, veja "Pixel do Meta" no README. */
globalThis.PIXEL_META = ""; // número do pixel (conjunto de dados) no Gerenciador de Eventos do Meta, só dígitos

(() => {
  const ID = globalThis.PIXEL_META, CHAVE = "lz_anuncios";
  if (!/^\d+$/.test(ID)) return;

  let naMemoria = null, ligado = false, ultimo = -Infinity;
  const ler = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const resposta = () => naMemoria ?? ler(CHAVE);
  const maior = () => ler("lz_18") === "true" || document.getElementById("age")?.hidden === true;

  const ligar = () => {
    if (ligado) return;
    ligado = true;
    if (!globalThis.fbq) {
      const f = globalThis.fbq = function () { f.callMethod ? f.callMethod(...arguments) : f.queue.push(arguments); };
      globalThis._fbq ??= f;
      f.push = f; f.loaded = true; f.version = "2.0"; f.queue = [];
      f.disablePushState = true;
      const s = document.createElement("script");
      s.async = true;
      s.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.append(s);
      // Sem a coleta automática de botões e formulários: só saem os dois avisos escritos aqui.
      fbq("set", "autoConfig", false, ID);
      fbq("init", ID);
    } else fbq("consent", "grant");
    fbq("track", "PageView");
  };
  const desligar = () => {
    if (ligado) fbq("consent", "revoke");
    ligado = false;
    const partes = location.hostname.split(".");
    for (const nome of ["_fbp", "_fbc"]) {
      document.cookie = `${nome}=; max-age=0; path=/`;
      for (let i = 0; i < partes.length - 1; i++) document.cookie = `${nome}=; max-age=0; path=/; domain=.${partes.slice(i).join(".")}`;
    }
  };

  const responder = (r) => {
    naMemoria = r;
    try { localStorage.setItem(CHAVE, r); } catch {}
    document.getElementById("avisoAnuncio")?.remove();
    r === "sim" ? ligar() : desligar();
  };
  const perguntar = () => {
    if (document.getElementById("avisoAnuncio")) return;
    const d = document.createElement("div"), b = "flex:1;min-height:44px;border:2px solid #fff;border-radius:10px;background:#fff;color:#132c52;font-family:inherit;font-weight:700;font-size:16px;cursor:pointer";
    d.id = "avisoAnuncio";
    d.setAttribute("role", "region");
    d.setAttribute("aria-label", "Cookies de anúncio");
    d.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:12px;z-index:45;width:min(560px,calc(100% - 24px));box-sizing:border-box;background:#132c52;color:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 10px 30px #0006;font-size:15px;line-height:1.4";
    d.innerHTML = `<b>Podemos usar cookies de anúncio?</b> Eles avisam ao Meta (Facebook e Instagram) que você visitou o site e tocou em Comprar. O site funciona igual se você recusar.
<div style="display:flex;gap:10px;margin-top:10px"><button type="button" style="${b}">Recusar</button><button type="button" style="${b}">Aceitar</button></div>`;
    const [nao, sim] = d.querySelectorAll("button");
    nao.onclick = () => responder("nao");
    sim.onclick = () => responder("sim");
    document.body.append(d);
  };
  const comecar = () => {
    if (!maior()) return;
    const r = resposta();
    r === "sim" ? ligar() : r === "nao" || perguntar();
  };

  addEventListener("click", (e) => {
    const alvo = e.target.closest?.("#ageYes, [data-cookies-anuncio], a[href*='/bolao-caixa/']");
    if (!alvo) return;
    if (alvo.id === "ageYes") return void setTimeout(comecar);
    if (alvo.hasAttribute("data-cookies-anuncio")) { e.preventDefault(); return perguntar(); }
    // Toque repetido enquanto o site oficial abre conta uma vez só.
    if (!ligado || e.timeStamp - ultimo < 5000) return;
    ultimo = e.timeStamp;
    fbq("track", "InitiateCheckout");
  }, true);

  const pronto = () => {
    const rodape = document.querySelector("footer .w");
    if (rodape) {
      const p = document.createElement("p");
      p.innerHTML = '<a href="#" data-cookies-anuncio>Cookies de anúncio: mudar minha escolha</a>';
      rodape.append(p);
    }
    comecar();
  };
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", pronto) : pronto();
})();
