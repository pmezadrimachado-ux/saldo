# Saldo v4 — Requisitos (entrevista de 17/12/2026)

Baseado na entrevista com o Pedro, no [diagnóstico da RC18](diagnostico/DIAGNOSTICO.md) e na [pesquisa de inspirações](inspiracao/INSPIRACAO.md).

## 1. Quem usa e como

| Tema | Decisão |
|---|---|
| Usuário | O Pedro. Depois, outras pessoas, como **portfólio**: um link público em que cada um usa com os próprios dados, sem login |
| Aparelho | **iPhone**, com o app instalado na tela inicial (PWA) |
| Quando lança | **Na hora do gasto**, em segundos, ainda no balcão |
| Como paga | **Apple Pay** (aproximação) e **Pix** |
| Dados | **Só no aparelho**: sem servidor nem login. A troca de celular é feita por backup |
| Por que o Saldo atual falhou | Dava trabalho lançar, não dizia nada útil, tinha bugs que geraram desconfiança e nunca virou hábito |
| **Sucesso em 1 mês** | **Lancei tudo sem esquecer** e **confio nos números**, que batem com o banco |

## 2. Como o dinheiro do Pedro funciona → regras do app

| Situação real | Regra no app |
|---|---|
| Salário em 2 partes | O **dia de início do mês financeiro é configurável** (o padrão é o dia 1) e vale para orçamento, relatórios e o resumo do mês |
| 1 conta corrente, 1 cartão de crédito (ele sabe o fechamento), reserva e vale | Os tipos de conta são **corrente, cartão, reserva e vale** |
| Paga a fatura inteira | Uma compra no cartão **pesa no mês em que a fatura é paga**. Cada compra cai na fatura certa pelo **dia de fechamento** |
| Pagar a fatura | No vencimento, o app **sugere "Pagar fatura R$ X da corrente?"** e confirma com um toque. Isso é uma transferência, não um gasto |
| Manda dinheiro para a reserva | É uma **transferência, não um gasto** |
| Vale (VR/VA) | Tem **saldo separado** e não entra no saldo principal |
| Contas fixas e assinaturas | O app **lembra e você confirma** com um toque |

## 3. Telas

### Tela inicial (resumo + botão +)
1. **Número principal: saldo = conta corrente − fatura aberta**, ou seja, o dinheiro que é "realmente seu".
2. **Fatura do cartão**: valor aberto, fechamento e vencimento.
3. **Gasto do mês por categoria** em relação ao limite (anéis ou barras compactas).
4. **Últimos lançamentos** (3 a 5).
5. **Botão +** sempre visível, que abre o lançamento rápido.

### Lançamento rápido
- O mínimo é **valor + categoria**. A conta vem da última usada e a data é hoje. O resto é opcional.
- O app **sugere categoria e conta** pela descrição ou loja ("iFood" → Delivery + cartão), e você confirma.
- Para o Pix, o lançamento é manual e rápido (cerca de 3 toques).

### Outras telas (a detalhar no protótipo)
Transações (busca, filtro e seletor de mês), Orçamentos, Relatórios, Contas fixas, Contas e cartão, Categorias e Ajustes/Backup.

## 4. Funcionalidades: primeira versão (MVP)

**Entram:**
- **Apple Pay + Atalhos**: ao pagar por aproximação, uma automação registra a compra sozinha, sem toque. Decisão de 21/12: as compras passam por uma planilha no Google Drive do dono, a única exceção ao "só no aparelho".
- **Lembrete diário via Atalhos**, sem servidor. O Saldo ensina a configurar junto com o Apple Pay.
- **Contas fixas e assinaturas**: cadastro, aviso dentro do app e confirmação com um toque.
- **Fatura pelo fechamento**: base do saldo e do orçamento. Isso foi decidido depois de apontado o conflito com o saldo do topo.
- **Orçamentos**: um **teto total** mais **limites por categoria**, com alerta visual a partir de 80%.
- **Relatórios** que respondem quatro perguntas:
  1. Onde gastei mais? (categorias e lojas)
  2. Estou melhor que antes? (comparação com o mês passado e evolução de 6 meses)
  3. Quanto guardei? (receita − despesa e transferências para a reserva)
  4. Quanto já está comprometido? (parcelas e fixas dos próximos meses)
- **Categorias** em uma lista simples com emoji, editável.
- **Backup** em JSON, para exportar e importar.

**Ficam para depois:**
- Importar extrato (OFX/CSV)
- Parcelado direto no lançamento
- Metas ligadas à reserva, com progresso automático pelas transferências
- Notificação por push, que exigiria servidor

## 5. Visual e tom

| Tema | Decisão |
|---|---|
| Tema | **Claro e escuro automáticos**, seguindo o iPhone |
| Cor | **Pinho** (decisão de 17/12). No claro, destaque #1E6B45 sobre fundo #F4F6F2, texto #14201A. No escuro, destaque #5FC48E sobre fundo #0E1310, texto #E4EFE8. A receita usa a cor de destaque. O alerta de orçamento é um vermelho à parte (#C2452F no claro, #F0997B no escuro) |
| Personalidade | **Amigável e leve**: emojis nas categorias e frases curtas e humanas |
| Nome | **Saldo, por enquanto** (decisão do Pedro em 17/12). Candidatos considerados: **Sobra** (o que fica no fim do mês), **Trocado** (leve, do dia a dia), **Pila** (gíria, informal), **Tostão** (clássico e simpático) e **Ritmo** (manter o ritmo dos gastos). Busca feita em 17/12: **Sobra** colide com o app "Quanto Sobra", que tem o mesmo conceito (offline, "vai sobrar no fim do mês?"); **Pila** lembra o "Pila Pix", um app que paga por tarefas; **Trocado** só tem o pequeno "Meu Trocado"; **Tostão**, **Ritmo**, **Folga** e **Fôlego** não aparecem como apps de finanças. "Saldo" fica até decidirmos |
| Paletas propostas | 1ª rodada: **Coral** #E5573F, **Anil** #4F46E5, **Mel** #D98E04 e **Mar** #0E7C74. O Pedro preferiu a linha do Mar, puxando para o verde. 2ª rodada: **Mar** #0E7C74, **Jade** #0B8457, **Pinho** #1E6B45 e **Sálvia** #4E7D5B, cada uma com versão clara e escura. A decidir |
| Lições do diagnóstico | Nada transborda para o lado, nada de card dentro de card, números no formato brasileiro, nenhum popup nativo, o botão nunca fica escondido atrás do menu e não há telas técnicas (PWA/Testes) para o usuário |

## 6. Restrições técnicas (aceitas pelo Pedro)

- No iPhone, um app web **não lê notificações nem SMS**.
- O **Open Finance** exige uma instituição autorizada pelo Banco Central, por isso não dá para usar.
- **Notificações** dentro do app exigiriam servidor de push. A solução escolhida é usar o app **Atalhos** do iOS.

## 7. Processo

- **Protótipo clicável antes** do app real. O Pedro aprova as telas e só depois vem o código.
- LinkedIn: ainda não decidido se haverá construção em público. Vale guardar material (diagnóstico, antes/depois) para essa opção.
