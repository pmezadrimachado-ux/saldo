# Inspirações para o Saldo v4

17/12/2026 · Apps pesquisados na web e printados com o Playwright. Os prints são para referência pessoal e ficam fora do repositório: servem para entender padrões, não para copiar telas. A v4 tem que ter cara própria.

## Os 6 apps vistos

| App | Por que entrou | Parecido com o Saldo em | Prints |
|---|---|---|---|
| **Cashew** | O mais parecido no conceito: lançamento manual, funciona offline, sem conectar banco, código aberto | Conceito inteiro | `cashew-*` |
| **Organizze** | Referência brasileira, bem desenhada e em português | Mercado, idioma, cartões e faturas | `organizze-*`, `zoom-organizze-home.png` |
| **Copilot Money** | Citado pelos reviews como o app de finanças mais bem desenhado | Clareza da tela inicial | `copilot-*`, `zoom-copilot-dashboard.png` |
| **Monarch** | Referência em lista de transações, recorrências e metas | Organização das telas | `monarch-*` |
| **Actual Budget** | Os dados ficam no aparelho, código aberto | Filosofia de privacidade | `actual-site-*` |
| **Mobills** | O mais popular no Brasil | O que é padrão no mercado | `mobills-*` |

Observação: o web app do Cashew pede login com Google para entrar. Parei aí e não loguei. A tela de criação de orçamento foi vista no onboarding dele.

## Padrões que resolvem problemas do diagnóstico

### 1. Abrir o app e ver UM número que importa
- **Copilot** abre com "$2,272 left out of $5,400 budgeted" (quanto sobra do orçamento do mês) e uma linha do gasto acumulado contra uma linha pontilhada do ritmo ideal. Quando você passa do ritmo, aparece um marcador "$130 over".
- **Organizze** abre com o **saldo geral** no topo e a lista **Minhas contas**, cada conta com o seu saldo.
- **Resolve no Saldo:** o saldo total enterrado depois de 4 insights e a falta de resposta para "como estou neste mês?".

### 2. Um aviso por vez, que leve a uma ação
- **Copilot** mostra **uma** recomendação por vez, com os botões "Dismiss" e "Approve".
- **Organizze** usa um alerta no topo da tela inicial ("Lançamentos atrasados — você tem 2"), com seta para resolver.
- **Resolve no Saldo:** os 4 a 8 cards de insight empilhados e sem ação, alguns errados ("0% menos").

### 3. Orçamento por categoria em formato compacto
- **Copilot** usa anéis pequenos com o ícone da categoria e "$110 over" ou "$183 left". Cabem 5 numa linha.
- **Monarch** separa o gasto **fixo** do **flexível**, cada um com orçado, gasto e restante.
- **Resolve no Saldo:** o card de orçamento que não diz de qual categoria é, e a barra que ocupa a tela inteira.

### 4. Cartão de crédito como fatura de verdade
- **Organizze** chama isso de "Fatura sem surpresa": cada cartão com a fatura, o limite e o vencimento à vista.
- **Resolve no Saldo:** a fatura que ignora o fechamento e o cartão criado sem limite no onboarding.

### 5. Lista de transações que dá para usar
- **Monarch** tem uma única lista **pesquisável**, agrupada por dia, com marcação de "revisado" e filtros.
- **Actual** tem o seletor de mês como uma linha do tempo (Feb, Mar, … Oct), em que você clica no mês.
- **Resolve no Saldo:** a lista de 24 telas sem busca e a falta de seletor de mês.

### 6. Recorrências e o que vem pela frente
- **Monarch** mostra assinaturas e contas fixas com "every month · in 10 days" e o valor de cada uma.
- **Resolve no Saldo:** a projeção que só enxerga parcelas e o banco que tem espaço para recorrências mas nenhuma funcionalidade.

### 7. Onboarding em uma frase
- **Cashew** pergunta tudo numa linha: "R$ 0 / 1 mês, começo 1 de dez.", com o aviso "Você sempre pode editar isso mais tarde".
- **Resolve no Saldo:** as 3,1 telas de checkboxes do onboarding atual.

### 8. Lançar com um botão sempre à mão
- **Organizze** e **Mobills** têm um botão **+** flutuante, sempre no mesmo lugar, que abre o lançamento.
- **Resolve no Saldo:** os dois jeitos diferentes de lançar e o botão de salvar escondido atrás do menu.

## Direção visual: o que os apps fazem

- **Fundo claro e uma cor de destaque.** Copilot usa azul, Organizze verde em off-white, Monarch creme com laranja e Mobills roxo. O tema escuro com verde-limão do Saldo é diferente de todos. Isso é identidade, mas é uma decisão para a entrevista.
- **Números grandes e pouco texto.** O valor aparece com destaque, a explicação vem pequena embaixo e há muito espaço em branco.
- **Ícone ou emoji por categoria.** Copilot e Monarch usam, e ajuda a reconhecer rápido.
- **Nenhum deles coloca um card dentro de outro card.** São blocos planos, e a hierarquia vem do tamanho da fonte.

## O que **não** copiar

- **Conexão com o banco (Open Finance).** Organizze, Mobills e Monarch dependem disso. O Saldo é offline e manual por escolha, como o Cashew e o Actual. A importação de arquivo pode entrar no futuro.
- **Assistente de IA conversando** (Copilot). Está fora do escopo de um app offline e pessoal.
- **Investimentos e patrimônio.** Organizze e Monarch cresceram para isso, e acrescenta complexidade cedo demais.

## Perguntas para a entrevista que saíram daqui

1. Ao abrir o app, qual número você quer ver primeiro: o saldo das contas ou quanto ainda pode gastar no mês?
2. Você paga contas fixas e assinaturas? Quer que o app lembre de lançar e mostre o que vai vencer?
3. Mantém o tema escuro com verde-limão ou explora o tema claro?
4. Cartão de crédito: quer acompanhar a fatura pelo fechamento, como no Organizze?
