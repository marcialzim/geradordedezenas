/* "Pôr na tela do celular": no Android, o próprio navegador pergunta; no iPhone e nos outros, mostra o passo a passo.
   Só aparece no celular e some para quem já abriu pelo ícone.
   O manifesto usa "minimal-ui" de propósito: no Android a janela mantém o endereço e o botão de voltar, úteis na ida ao site oficial. */
(() => {
  const ua = navigator.userAgent;
  const iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const dentroDeApp = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok/i.test(ua);
  const peloIcone = navigator.standalone === true || matchMedia("(display-mode: standalone), (display-mode: minimal-ui)").matches;
  let convite = null;

  const mostrar = (sim) => { const e = document.getElementById("naTela"); if (e) e.hidden = !sim; };
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); convite = e; });
  addEventListener("appinstalled", () => { convite = null; mostrar(false); });
  addEventListener("DOMContentLoaded", () => mostrar(!peloIcone && (iphone || /Android/.test(ua))));

  const passos = () => {
    if (dentroDeApp) return ["Toque nos três pontinhos, no canto da tela.", "Escolha <b>Abrir no navegador</b> (ou no Chrome, ou no Safari).", "No navegador, volte ao gerador e toque de novo em <b>Pôr na tela do celular</b>."];
    if (iphone) return ["Toque em <b>Compartilhar</b>, o quadrado com uma seta para cima. Se ele não aparecer, toque antes nos três pontinhos.", "Role a lista e escolha <b>Adicionar à Tela de Início</b>.", "Toque em <b>Adicionar</b>."];
    return ["Abra o menu do navegador, nos três pontinhos.", "Escolha <b>Adicionar à tela inicial</b> ou <b>Instalar aplicativo</b>.", "Confirme."];
  };

  document.addEventListener("click", async (e) => {
    if (!e.target.closest?.("[data-tela]")) return;
    if (convite) {
      const c = convite;
      convite = null; // o navegador só deixa usar cada convite uma vez
      c.prompt();
      return;
    }
    document.getElementById("docT").textContent = "Pôr na tela do celular";
    document.getElementById("docB").innerHTML = `<ol style="padding-left:22px">${passos().map((p) => `<li>${p}</li>`).join("")}</ol>${iphone ? '<p class="note">No iPhone, os jogos salvos no navegador podem não aparecer ao abrir pelo ícone. Se precisar, copie antes.</p>' : ""}`;
    document.getElementById("dlgDoc").showModal();
  });
})();
