# Loterias Zimmermann

Este repositório guarda duas páginas separadas:

- `index.html`, na raiz: "Dezenas da Sorte", publicada pelo GitHub Pages. O `_config.yml` impede que o resto do repositório seja publicado junto.
- `site/`: o site da lotérica, publicado pela Cloudflare. O restante deste texto trata dele.

## Arquivos

- `site/`: o site (página principal, histórico da Mega-Sena e guias).
- `scripts/atualizar.mjs`: lê a API da CAIXA, valida e atualiza prêmios, resultados e `site/megasena.json`.
- `site/data/boloes.json`: bolões em destaque. Veja [como editar](docs/boloes.md).
- `site/anuncio.js`: pixel do Meta, desligado até ter um número. Veja [Pixel do Meta](#pixel-do-meta).
- `cloudflare/worker.js`: serve o site e repassa à rotina os dados da CAIXA.
- `cadastros/`: recebe os cadastros do site numa planilha do Google ([como configurar](cadastros/LEIA-ME.md)).
- `.github/workflows/atualizar.yml`: roda o script a cada 2 horas (o GitHub pode atrasar) e só grava quando há novidade. Também dá para rodar na aba **Actions**, em **Run workflow**.

Para testar no computador (Node 22 ou mais novo): `npm test` e `npm run atualizar -- --dry-run`, que não grava nada.

## Regras dos dados

- Só entram dezenas distintas dentro da faixa de cada loteria. O histórico da Mega-Sena nunca fica com lacuna.
- Se uma loteria falhar, o site mantém o último dado dela, as outras são atualizadas e a execução aparece com erro no GitHub.
- Prêmios são arredondados para baixo.
- O script só mexe em `hero`, `prizes`, `prizesUpdated`, `results` e `resultsUpdated`, dentro do `CONFIG`. O calendário (`semana`, `especial`), os prazos da Mega da Virada (`virada`) e os cartões "Mundo das Loterias" continuam manuais.

## Contagem de visitas

`site/contar.js` avisa cada visita, cada clique em comprar bolão e quem chegou pelos stories (link `https://loteriaszimmermann.com.br/?de=story#comprar`), e `cloudflare/contador.js` soma tudo por dia, sem guardar nada que identifique a pessoa. Os números aparecem em `/painel`, que só abre com o link que tem a chave. Para trocar a chave, veja o começo de `cloudflare/contador.js`.

## Pixel do Meta

`site/anuncio.js` avisa o Meta sobre a visita (`PageView`) e o toque em Comprar (`InitiateCheckout`), só para quem aceitar. A compra em si acontece no site oficial e não é medida. Está desligado: com `PIXEL_META` vazio, nada é carregado e o site fica como sempre foi.

Para ligar:

1. Ponha em `PIXEL_META` o número do pixel. O aviso de cookies e os trechos da Política de privacidade aparecem junto.
2. Atualize a data da versão da Política de privacidade em `site/index.html`.
3. No Gerenciador de Eventos do Meta, deixe desligadas a correspondência avançada automática e a detecção automática de eventos.
4. Nos anúncios, use o endereço do site sem `#comprar`: esse atalho sai da página antes de o toque ser medido.

O teste usa o Playwright e um Meta falso: `node --test testes-navegador/anuncio.mjs`.

## Hospedagem na Cloudflare

A CAIXA recusa servidores de fora do Brasil (HTTP 403), então a rotina do GitHub lê os dados por meio do próprio site, em `/api/caixa/`.

1. Em [dash.cloudflare.com](https://dash.cloudflare.com), crie um Worker importando este repositório, com o nome `geradordedezenas`. O arquivo `wrangler.jsonc` já traz a configuração, e cada mudança em `main` publica o site de novo.
2. No GitHub, em **Settings > Secrets and variables > Actions > Variables**, crie `CAIXA_API_BASE` com o valor `https://ENDERECO-DO-SITE/api/caixa`.
3. Em **Actions > Atualizar resultados**, clique em **Run workflow** e confira se terminou sem erro.
