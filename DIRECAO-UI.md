# Saldo v4 — Direção de UI (17/12/2026)

Filtro da apostila de UI/UX (anotações pessoais, que ficam fora do repositório) para o Saldo: um PWA de iPhone, com um usuário, dados só no aparelho e uso diário rápido. Aqui estão as decisões da entrevista do dia, o que da apostila vale para o Saldo e o que não vale.

## Decisões do Pedro (17/12)

| Tema | Decisão |
|---|---|
| Formato do protótipo | **App único e vivo**: uma página que se comporta como o app. As telas soltas do canvas ficam como mapa |
| Emojis | **Só nas categorias**. Menus, alertas, contas e ajustes usam ícones de traço |
| Fonte | **Manrope** nos números grandes e títulos, e a fonte do sistema no texto corrido |
| Movimento | **Discreto, com um momento especial**: tudo tem entrada e saída curtas (telas, folhas, avisos, itens que entram e saem), e salvar um lançamento ganha o retorno caprichado. Ajuste do Pedro em 17/12, depois de testar no iPhone: nada pode só aparecer ou sumir |
| Cor e nome | Paleta **Pinho**; o nome continua **Saldo** |

## Revisão da apostila

A apostila é sólida: a maior parte é princípio consagrado (Fitts, Hick, Doherty, progressive disclosure, undo em vez de confirmação, estados completos de tela). Ela tem alguns pontos que **não valem** para o Saldo ou que pedem ajuste:

| Item | Por que não vale ou o que muda |
|---|---|
| 11.1 Magnetic button, velocity tilt, hover | Dependem de mouse. No iPhone não existe hover, então ficam de fora |
| Vibração / haptics (ausente na apostila) | O Safari do iPhone **não vibra** em app web. O retorno tátil é visual: o botão encolhe ao toque |
| 5.6 e cap. 17, "emoji é genérico" | Vale para ícone de interface. Nas categorias, o emoji é **conteúdo editável pelo usuário**, como no Notion e no Cashew. Por isso fica |
| 4.6 e cap. 19, "tema escuro só se o público pede" | O Pedro pediu tema automático. Ele fica, desenhado à parte e não por inversão |
| 6.3 e 12.x, estado na URL, debounce e servidor | Não há servidor. Fica só o essencial: cada tela tem um endereço (#lancamentos) e "voltar" preserva a rolagem e os filtros. A busca é local e instantânea, sem debounce |
| 10.5 Sincronização | Não há nuvem. O equivalente é deixar visível a **data do último backup** |
| Cap. 18, SEO, sitemap e llms | Só quando existir o link público de portfólio. Antes disso, basta favicon, título e imagem de compartilhamento |
| 11.2 Squash, arco e follow-through | Esses princípios são de animação de personagem. Entram no máximo no momento especial, nunca no caminho diário (1.7) |

## Regras adotadas

1. **Uma ação principal, sempre no mesmo lugar**: o **+** no centro da barra de baixo, ao alcance do polegar. No lançamento, o **Salvar** fica sempre no rodapé da folha.
2. **O lançamento é uma folha que sobe de baixo** (bottom sheet), por cima da tela atual, com o fundo escurecido. Fecha ao arrastar para baixo ou tocar fora.
3. **Pedir o mínimo**: valor + categoria. A conta vem da última usada e a data é hoje. A descrição sugere categoria e conta pelo histórico ("if" → iFood → Delivery + Cartão) e tolera erro de digitação.
4. **Desfazer em vez de confirmar**: salvar, excluir e confirmar uma conta fixa mostram um aviso com **Desfazer** por 5 segundos. Nenhum popup.
5. **O momento especial**: ao salvar, o botão vira um ✓, a folha desce, o saldo conta até o novo valor e o lançamento novo entra no topo da lista com um destaque. Tudo isso leva menos de 1 segundo.
6. **Todo número leva aos itens**: tocar numa categoria, na fatura ou numa barra do relatório abre a lista já filtrada (9.6).
7. **Título é a conclusão**: "Casa levou 54% do mês", e não "Gastos por categoria".
8. **Nada só por cor**: alerta de orçamento é vermelho **e** tem ícone e texto ("84% · atenção").
9. **Origem visível**: o gasto do mês diz o que inclui ("fatura paga em 10 dez + débitos de dezembro"). A compra no cartão mostra em qual fatura cai.
10. **Acabamento**: espaçamento em múltiplos de 4, números tabulares, bordas com transparência, botão que encolhe ao toque e estados vazios que ensinam o próximo passo.
11. **Tema escuro com superfícies mais claras** em vez de sombra, e verde mais claro (#5FC48E) para não vibrar.
12. **Movimento reduzido respeitado**: com a opção ligada no iPhone, os deslizes e saltos viram esmaecimentos curtos. Nada some ou aparece seco.
13. **A folha de lançamento nunca corta o valor**: em telas baixas ela ocupa a tela inteira, compacta os rótulos, e o topo com o valor fica fixo.

## Regra de negócio que aparece na interface

Uma compra no cartão **pesa no orçamento do mês em que a fatura é paga** (decisão da entrevista). Na prática:
- O **saldo** muda na hora, porque a fatura aberta cresce.
- O **orçamento de dezembro** inclui as compras da fatura paga em 10/dez e os gastos de corrente, Pix e vale de dezembro.
- Uma compra no cartão feita hoje aparece como "fatura de janeiro" e entra no orçamento de janeiro.
