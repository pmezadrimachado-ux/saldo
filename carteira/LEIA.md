# Apple Pay e avisos do banco no Saldo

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

## 3. O atalho (iPhone em inglês)
Em **Shortcuts › Automation › + › Wallet**, escolha os cartões e **Run Immediately**. Ação **Get Contents of URL**, com o endereço, **Method: POST**, **Request Body: JSON** e três campos de texto:

| Key | Valor |
|---|---|
| `valor` | Shortcut Input › Amount |
| `loja` | Shortcut Input › Merchant |
| `cartao` | Shortcut Input › Card or Pass |

## 4. Pix e compras online, pelo aviso do banco (iOS 27)
O banco avisa no iPhone, e um segundo atalho manda o texto do aviso para a mesma planilha. A planilha e o código dela não mudam.

**Antes:** veja se o app do banco avisa quando você faz um Pix e se o aviso traz o valor. Sem isso, não funciona.

1. Em **Shortcuts**, crie um atalho novo. Em **Edit › Automation**, escolha **Notification** e o app do banco.
2. No filtro do texto, escreva `Pix`. Sem filtro, todo aviso do banco iria para a planilha, inclusive códigos de segurança.
3. Adicione **Get Contents of URL**, com o mesmo endereço, **Method: POST**, **Request Body: JSON** e três campos de texto:

| Key | Valor |
|---|---|
| `valor` | `aviso` (escreva essa palavra) |
| `loja` | Notification › Title, um espaço e Notification › Body |
| `cartao` | `Itaú` (o nome do banco) |

4. Desligue **Confirm Before Run**. Em **Privacy**, ligue **Allow Running When Locked**.
5. Para compras online e com cartão físico, faça outro atalho igual, com o filtro `Compra`.

Os nomes dos menus vêm de guias publicados sobre o iOS 27 e podem mudar um pouco.

**O que o Saldo faz com o texto**
- Entendeu: lança. Pix vai para a corrente e para a categoria Pix, até você corrigir.
- Ficou em dúvida (agendado, no crédito, parcelado, estorno, sem valor): mostra em "Para resolver" e você decide.
- Não é pagamento (recusada, oferta, código): ignora.
- A mesma compra pelo Apple Pay e pelo aviso, com até 10 minutos de diferença, entra uma vez.

## Limites
- O atalho do Apple Pay só vê pagamentos por aproximação.
- O iPhone pode pular um aviso quando chegam muitos juntos. A conferência com o banco, em Mais, mostra se faltou algum.
- Se o iPhone não mandar o valor em reais (vazio, zero ou em outra moeda), a compra fica em Início, em "Para resolver", até você pôr o valor ou dispensar.
- Sem internet na hora, a compra não chega à planilha. O extrato da conta cobre as de débito; as de crédito precisam ser lançadas à mão.
