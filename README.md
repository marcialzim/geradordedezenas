# Loterias Zimmermann

Este repositório guarda duas páginas separadas:

- `index.html`, na raiz: "Dezenas da Sorte", publicada pelo GitHub Pages. O `_config.yml` impede que o resto do repositório seja publicado junto.
- `site/`: o site da lotérica, publicado pela Cloudflare. O restante deste texto trata dele.

## Arquivos

- `site/`: o site (página principal, históricos da Mega-Sena e da Lotofácil e guias).
- `site/fechamento.js`: calcula os fechamentos no aparelho do visitante, por até 8 segundos, e confere a garantia em todos os casos.
- `scripts/atualizar.mjs`: lê a API da CAIXA, valida e atualiza prêmios, resultados, `site/megasena.json` e `site/lotofacil.json`.
- Turma da Sorte no gerador: o bloco `APR` de `site/index.html` diz quem apresenta cada jeito de gerar, a fala e o exemplo. Nos vídeos, `#gerador-sonho`, `#gerador-nome`, `#gerador-fam` etc. abrem direto naquele jeito.
- `site/data/boloes.json`: bolões em destaque. Veja [como editar](docs/boloes.md).
- `site/sorteios.js`: regras das loterias, usadas pela rotina e pela página inicial. Se o próximo sorteio de uma loteria já passou e a rotina ainda não rodou, a página busca o resultado na hora, em `/api/caixa/`.
- `cloudflare/worker.js`: serve o site e repassa à rotina os dados da CAIXA.
- `cadastros/`: recebe os cadastros do site numa planilha do Google ([como configurar](cadastros/LEIA-ME.md)).
- `cadastros/Email.gs`: botão que envia o e-mail semanal pela mesma planilha ([como instalar e usar](cadastros/EMAIL.md)).
- `.github/workflows/atualizar.yml`: roda o script a cada 2 horas (o GitHub pode atrasar) e só grava quando há novidade. Também dá para rodar na aba **Actions**, em **Run workflow**.

Para testar no computador (Node 22 ou mais novo): `npm test` e `npm run atualizar -- --dry-run`, que não grava nada.

## Regras dos dados

- Só entram dezenas distintas dentro da faixa de cada loteria. Os históricos da Mega-Sena e da Lotofácil nunca ficam com lacuna.
- Se uma loteria falhar, o site mantém o último dado dela, as outras são atualizadas e a execução aparece com erro no GitHub.
- Prêmios são arredondados para baixo.
- O script só mexe em `hero`, `prizes`, `prizesUpdated`, `results` e `resultsUpdated`, dentro do `CONFIG`. O calendário (`semana`, `especial`), os prazos da Mega da Virada (`virada`) e os cartões "Mundo das Loterias" são cuidados por uma tarefa semanal do Claude, que confere o cronograma oficial do mês e abre um pull request.

## Contagem de visitas

`site/contar.js` avisa cada visita, cada clique em comprar bolão e de onde a pessoa veio, e `cloudflare/contador.js` soma tudo por dia e por rede, sem guardar nada que identifique a pessoa.

A origem é reconhecida pela marca do link, pelo navegador de dentro do aplicativo (Instagram, Facebook e TikTok) ou pelo endereço de origem. Links com marca:

- WhatsApp: `https://loteriaszimmermann.com.br/?de=whatsapp#comprar` (sem a marca, quem vem do WhatsApp aparece como "Sem origem")
- Perfil no Google: `https://loteriaszimmermann.com.br/loterica-em-gaspar?de=google`
- Stories: `https://loteriaszimmermann.com.br/?de=story#comprar`, contado à parte, além da rede
- Outras: `?de=` com `instagram`, `facebook`, `tiktok`, `youtube`, `x` ou `email`

Testes no site publicado: abra a primeira página com `?contar=nao`, que tira o aparelho da contagem (`?contar=sim` desfaz). O painel tem um botão com o mesmo efeito.

Os números aparecem em `/painel`, que só abre com o link que tem a chave. Para trocar a chave, veja o começo de `cloudflare/contador.js`.

## Busca do Google

- Página pública nova: ponha `canonical` nela e o endereço, sem `.html`, em `site/sitemap.xml`. `npm test` confere os dois.
- A marca `google-site-verification` em `site/index.html` prova ao Search Console que o site é da lotérica. Não retire.
- O endereço e o horário da matriz aparecem em quatro lugares: `CONFIG.units` e os dados estruturados (`"@type": "Store"`) de `site/index.html`, e o texto e os dados estruturados de `site/loterica-em-gaspar.html`. Mude todos juntos, e também o Perfil da Empresa no Google.
- `npm run diagnostico` lê o site no ar e lista o que atrapalha o Google e as IAs, do mais grave ao mais leve: página fora do ar, bloqueio a robôs, título, descrição, links quebrados e dados estruturados.

## Hospedagem na Cloudflare

A CAIXA recusa servidores de fora do Brasil (HTTP 403), então a rotina do GitHub lê os dados por meio do próprio site, em `/api/caixa/`.

1. Em [dash.cloudflare.com](https://dash.cloudflare.com), crie um Worker importando este repositório, com o nome `geradordedezenas`. O arquivo `wrangler.jsonc` já traz a configuração, e cada mudança em `main` publica o site de novo.
2. No GitHub, em **Settings > Secrets and variables > Actions > Variables**, crie `CAIXA_API_BASE` com o valor `https://ENDERECO-DO-SITE/api/caixa`.
3. Em **Actions > Atualizar resultados**, clique em **Run workflow** e confira se terminou sem erro.
