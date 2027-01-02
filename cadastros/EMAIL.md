# E-mail semanal pela planilha de cadastros

Um menu na planilha "Cadastros do site" monta o e-mail com os prêmios, resultados e bolões que estão no site e envia pela conta Google dona da planilha, sem custo. O teste e as respostas dos clientes vão para loterias@loteriaszimmermann.com.br. Esse endereço é um apelido: tudo chega na caixa da conta dona da planilha. O cliente vê o nome "Loterias Zimmermann", mas o endereço de quem envia é o da conta dona da planilha. Nada sai sozinho.

## Instalar (uma vez, uns 5 minutos)

Use a conta Google da lotérica, a dona da planilha.

1. Abra a planilha "Cadastros do site" e vá em **Extensões > Apps Script**.
2. Ao lado de **Arquivos**, clique em **+ > Script** e dê o nome `Email`.
3. Apague o que aparecer, cole todo o conteúdo de [`Email.gs`](Email.gs) e salve. Não mexa no `Codigo.gs` nem em **Implantar**: o cadastro do site continua igual.
4. Volte à planilha e recarregue a página. Depois de alguns segundos aparece o menu **E-mail semanal**.
5. Clique em **E-mail semanal > 1. Enviar teste para a lotérica** e autorize. O Google pede permissão para enviar e-mails, ler o site e usar a planilha. Como o script é seu, pode aparecer "app não verificado": clique em **Avançado** e continue.
6. Abra o Gmail da conta dona da planilha e confira o e-mail no celular. Se não chegou, olhe o spam e confirme que esse endereço recebe mensagens, porque é nele que os clientes vão pedir para sair.

## Toda semana

1. **E-mail semanal > 1. Enviar teste para a lotérica**. Leia o que chegou.
2. **E-mail semanal > 2. Enviar aos clientes**. A planilha mostra o assunto e quantas pessoas vão receber, e só envia depois do **Sim**.

Recebe só quem autorizou, confirmou ter 18 anos e não cancelou. Cada pessoa recebe no máximo um e-mail por semana, mesmo com dois cliques ou cadastro repetido. A aba **Envios** anota o código do cadastro, sem nome nem e-mail.

**Limite do Google:** [100 pessoas por dia na conta comum e 1.500 no Google Workspace pago](https://developers.google.com/apps-script/guides/services/quotas). No período de teste do Workspace, o limite pode ser menor. Se a lista passar disso, repita no dia seguinte: o envio continua de onde parou.

## Quem pediu para parar

Preencha "Cancelou em" na linha da pessoa **antes** do próximo envio. Isso vale para todas as linhas com o mesmo e-mail ou WhatsApp. Olhe as respostas com PARAR e o WhatsApp antes de cada envio.

## Se algo falhar

- **"O próximo sorteio já passou":** o site ainda não atualizou. Espere a atualização e tente de novo. Nada foi enviado.
- **"Não achei ... no site":** o site mudou e o e-mail precisa de ajuste. Nada foi enviado.
- **Situação "Enviando" na aba Envios:** a execução caiu no meio, e a pessoa pode ou não ter recebido. Para tentar de novo, apague essa linha.

Para ver o e-mail sem enviar: `node cadastros/testes/previa-email.mjs AAAA-MM-DD saida.html`
