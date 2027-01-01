# Vigia da compra

Os botões gerais (`data-unidades`) e o `#comprar` mostram as três lotéricas (13115, 13114 e 13116) para o cliente escolher. A lista fica em `LOTERICAS`, em `site/comprar.js`.

`site/data/compra.json` diz por onde os botões de comprar levam o cliente:

| `modo` | Quando usar | O que o cliente vê |
|---|---|---|
| `direto` | O link de cada unidade abre com bolões | O botão abre a página da lotérica escolhida |
| `geral` | O link da unidade falha, mas a página geral mostra os bolões | Um passo a passo e, em cada lotérica, um botão que copia o código e abre a página geral |
| `fora` | Nem a página geral mostra bolões | Aviso de site oficial instável, com "Tentar mesmo assim" e WhatsApp para dúvidas |

`fora` precisa de `ate` (ex.: `"2026-12-31T12:00:00-03:00"`), no máximo 3 horas à frente. Passada essa hora, o site volta sozinho para `geral`. `conferido` é a hora da última conferência.

Os links que vão direto ao site oficial, fora do nosso site, não mudam com este arquivo.

## De onde vem o sinal

- **Navegador da lotérica:** o único lugar de onde dá para ver a lista. O site oficial recusa servidores de fora, e as consultas dele são cifradas; não tentar contornar.
- **Clientes:** quem volta ao nosso site depois de tentar comprar responde "Os bolões apareceram para você?". `GET /api/compra` mostra as respostas das últimas 6 horas. É um sinal para conferir, porque qualquer pessoa pode responder.
