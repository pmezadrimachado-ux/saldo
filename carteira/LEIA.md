# Compras do Apple Pay no Saldo

O passo a passo para quem está começando fica no app, em **Mais › Lançar sozinho pelo Apple Pay**, e a parte do computador em [saldo/guia](https://pmezadrimachado-ux.github.io/saldo/guia/). Aqui fica o resumo.

Você paga por aproximação, o app Atalhos envia a compra para uma planilha sua, e o Saldo lança quando você abre o app.

## 1. A planilha (no computador)
1. Crie uma planilha em [sheets.new](https://sheets.new) e abra **Extensões › Apps Script**.
2. Apague o que estiver lá, cole o conteúdo de [caixa-de-entrada.gs](caixa-de-entrada.gs) e salve.
3. Escolha a função `preparar`, clique em **Executar** e dê a permissão.
4. Vá em **Implantar › Nova implantação › App da Web**. Em "Executar como", escolha **Eu**. Em "Quem pode acessar", escolha **Qualquer pessoa**.
5. Copie o endereço que termina em `/exec`.

O endereço é secreto: quem tiver, consegue ler e escrever na caixa. Não publique. Ele também vai no arquivo de backup do Saldo; ao restaurar num aparelho que ainda não usa essa planilha, o app pergunta antes de ligar. Se vazar, arquive a implantação e crie outra.

## 2. O Saldo
Em **Mais › Lançar sozinho pelo Apple Pay**, cole o endereço e toque em **Conectar**.

## 3. O atalho (iPhone em inglês, iOS 26)
Em **Shortcuts › Automation › + › Wallet**, escolha os cartões e **Run Immediately**. Ação **Get Contents of URL**, com o endereço, **Method: POST**, **Request Body: JSON** e três campos de texto:

| Key | Valor |
|---|---|
| `valor` | Shortcut Input › Amount |
| `loja` | Shortcut Input › Merchant |
| `cartao` | Shortcut Input › Card or Pass |

No iOS 27, o começo muda: **Library › Automation › + › Edit › Automation › Wallet**. Na setinha do gatilho, deixe **Automation** ligado e **Confirm Before Run** desligado.

## Limites
- Só pagamentos por aproximação. Compra online, Pix e cartão físico não disparam a automação.
- Se o iPhone não mandar o valor em reais (vazio, zero ou em outra moeda), a compra fica em Início, em "Para resolver", até você pôr o valor ou dispensar.
- Sem internet na hora, a compra não chega à planilha. O extrato da conta cobre as de débito; as de crédito precisam ser lançadas à mão.
