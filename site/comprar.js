/* Leva a compra à página web da 13115, e não ao aplicativo oficial, no iPhone e no Android.
   Um toque direto em link do site oficial abre o aplicativo dele (se estiver instalado), que pode estar fora do ar
   e não mostra só os nossos bolões. Por isso, no celular, o toque passa por bolao.html, que segue sozinha após uma pausa.
   Os links continuam com o endereço real: servem ao computador, a quem toca e segura e à contagem de contar.js. */
(() => {
  const ua = navigator.userAgent;
  const celular = /iPhone|iPad|iPod|Android/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPad se diz Mac
  // Navegadores de dentro do Instagram, Facebook etc. já abrem a página web: lá o link direto continua.
  const embutido = /Instagram|FBAN|FBAV|FB_IAB/.test(ua);
  const ponte = new URL("bolao.html", document.currentScript.src).href;
  const pelaPonte = celular && !embutido;

  /** Endereço para abrir por código (ex.: #comprar): a página intermediária no celular, o próprio link no resto. */
  globalThis.enderecoCompra = (url) => (pelaPonte && url.endsWith("/bolao-caixa/013115") ? ponte : url);

  if (!pelaPonte) return;
  addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href$="/bolao-caixa/013115"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    location.href = ponte;
  });
})();
