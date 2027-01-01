# Cadastros do site em uma planilha do Google

Quem marca "Quero que me avisem dos resultados e dos bolões novos pelo WhatsApp" no cadastro aparece como uma linha na planilha. Quem não marca continua com o cadastro só no próprio navegador.

> **O site precisa estar fora do claude.ai** (por exemplo, na Cloudflare). As páginas do claude.ai não conseguem enviar dados para outros serviços.

## O que só você pode fazer (uns 10 minutos)

Use a conta Google da lotérica, com verificação em duas etapas.

1. Crie uma planilha em <https://sheets.new> e dê o nome "Cadastros do site". Não a compartilhe por link.
2. Abra **Extensões > Apps Script**, apague o que estiver lá, cole todo o conteúdo de [`Codigo.gs`](Codigo.gs) e salve.
3. Escolha a função **configurar**, clique em **Executar** e autorize. A aba "Cadastros" aparece na planilha.
4. Clique em **Implantar > Nova implantação**, tipo **App da Web**. Em "Executar como", escolha **Eu**; em "Quem pode acessar", escolha **Qualquer pessoa**. Clique em **Implantar**.
5. Copie o endereço que termina em `/exec` e abra-o numa janela anônima. Deve aparecer `{"ok":true,"servico":"cadastros"}`.
6. Coloque o endereço em `CONFIG.leadEndpoint`, no `site/index.html`, e publique o site.
7. Faça um cadastro inventado no site, veja a linha chegar e apague-a.

"Qualquer pessoa" permite apenas enviar cadastros. Ninguém lê a planilha por esse endereço.

Não use aqui o endereço da página "Dezenas da Sorte". O script dela é outro: sem a confirmação que este site espera, o mesmo cadastro seria reenviado várias vezes.

Se mudar o código depois, use **Implantar > Gerenciar implantações > Editar > Nova versão**, para manter o mesmo endereço.

O cadastro pede só nome e WhatsApp. Com a versão do script anterior a 01/01/2027, a coluna "E-mail" mostra `nao-informado@cadastro.invalid`; com a atual, fica vazia. Trocar o script é opcional.

## No dia a dia

- **Pediu para não receber mais mensagens:** preencha "Cancelou em" e não envie mais nada a essa pessoa.
- **Pediu para apagar os dados:** exclua a linha.
- A mesma pessoa pode se cadastrar mais de uma vez. Antes de enviar mensagens, veja se alguma linha dela tem "Cancelou em".

## Se algo falhar

O site só considera o cadastro entregue quando a planilha confirma. Sem confirmação, ele fica guardado no aparelho da pessoa e é reenviado a cada minuto com o site aberto, quando a internet volta ou na próxima visita. O código de cada cadastro evita linhas repetidas. Se a pessoa nunca mais abrir o site, esse cadastro não chega.

As falhas de gravação aparecem no Apps Script, em **Execuções**.

## Testes

Os testes usam só dados inventados e não acessam o Google.

```
npm test                                               # script da planilha, junto com os outros testes
node --test cadastros/testes/formulario-navegador.mjs  # formulário no navegador; precisa do Playwright
```
