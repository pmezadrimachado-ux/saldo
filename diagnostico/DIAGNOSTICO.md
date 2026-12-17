# Diagnóstico do Saldo RC18 — base para o Saldo v4

17/12/2026 · Testado com o Playwright em tela de celular (390×844), com os dados de exemplo de [seed-dados-exemplo.js](seed-dados-exemplo.js): 4 meses, 5 contas, 115 lançamentos, 1 parcelamento de 10x, 3 orçamentos e 2 metas. Os prints estão em [prints/](prints/). Cada tela tem duas versões: `-topo` mostra a primeira tela visível e `-inteira` mostra a página toda.

## Números das telas

| Tela | Altura (em telas de celular) | Observação |
|---|---|---|
| Onboarding | 3,1 | Lista longa em coluna única, com o menu de baixo aparecendo sem funcionar |
| Lançar | 1,1 | O botão "Salvar despesa" fica atrás do menu de baixo |
| Dashboard | 6,2 | **Transborda para o lado**: os textos dos insights ficam cortados |
| Transações | **24,2** | O histórico inteiro sem filtro nem paginação, com 236 botões na página |
| Análises | 6,8 | **Transborda para o lado** e repete metade do Dashboard |
| Contas | 2,5 | O formulário vem antes da lista |
| Categorias | 2,8 | O formulário vem antes da lista |
| Demais (Orçamentos, Metas, Parcelamentos, Backup, PWA, Testes) | 1 a 2,3 | Todas no mesmo padrão: formulário em cima, lista embaixo |

## Problemas de visual

1. **O que importa não está no topo.** No Dashboard, o Saldo total só aparece depois de 4 insights, fora da primeira tela.
2. **Repetição.** Projeção, faturas, comprometimento futuro e insights aparecem no Dashboard **e** em Análises. Dentro de Análises, a projeção e o comprometimento futuro mostram quase o mesmo dado duas vezes.
3. **Tudo é um card dentro de um card.** A página inteira é um card, e cada bloco é outro card dentro dele. Não há hierarquia, e todo bloco pesa igual.
4. **Gráficos ilegíveis no celular.** Os valores em R$ ficam sobrepostos em cima das barras do gráfico semanal ("R$ 1.920,00 R$ 667,00" se encostam).
5. **Números sem formato brasileiro.** Aparece "57.27%" e "41.33%" com ponto, e "2026-12" e "12/01/02" em vez dos nomes dos meses.
6. **Os orçamentos não dizem de quê.** Aparece "Limite de categoria R$ 700" sem dizer que é Alimentação.
7. **O menu de baixo cobre conteúdo** em todas as telas, inclusive os botões de ação.
8. **Textos de bastidor à mostra:** "Entidades", "Nova entidade", "Schema: 1" e as telas "PWA" e "Testes" no menu de Ajustes.

## Problemas de fluxo

1. **Dois jeitos de lançar** (Lançar e Transações), cada um com um formulário diferente. Lançar só aceita despesa.
2. **Editar = popup nativo do navegador** que só muda a descrição. Não dá para corrigir valor, data, conta nem categoria.
3. **Excluir também usa um popup nativo**, e não há como desfazer.
4. **Não existe seletor de mês.** Tudo é sempre o mês atual e não dá para olhar novembro.
5. **Não dá para buscar nem filtrar lançamentos** em uma lista de 24 telas.
6. **Parcelamento é uma tela separada, escondida em Ajustes.** Não dá para lançar "parcelado em 10x" direto no lançamento.
7. **O onboarding cria o Nubank como cartão sem limite e sem dia de fechamento.** A fatura fica incompleta desde o primeiro dia.

## Funcionalidades: o que testei

| Teste | Resultado |
|---|---|
| Lançamento rápido (valor + categoria + conta) | ✅ salva e a tela atualiza |
| Receita no lançamento completo (filtra as categorias de receita) | ✅ |
| Valor inválido ("abc") | ✅ bloqueia com aviso |
| Editar e excluir lançamento | ✅ funciona, mas só edita a descrição |
| Orçamento por categoria sem escolher categoria | ✅ bloqueia |
| Meta com "40.000,00" | ✅ entende o formato brasileiro |
| Exportar backup | ✅ baixa o JSON |
| Abrir offline | ✅ abre e mostra "Offline" |
| Parcelamento começando em 31/01 | ❌ **gera 31/01, 03/03 e 31/03**: fevereiro fica sem parcela e março fica com duas |
| "Últimos lançamentos" no Dashboard | ❌ **mostra parcelas de 2027** como se fossem recentes |
| "Últimos meses" em Análises | ❌ **mostra fev–jul/2027**, que só têm parcelas, e não os meses que passaram |
| Insight "Você gastou 0% menos que no mês anterior" | ❌ **compara dois meses futuros** |
| "Top despesas do mês" | ❌ **vem ordenado por data**, não por valor (Aluguel de R$ 1.850 aparece em 4º) |
| "Total da semana" | ❌ soma o **mês inteiro** |
| Erros no console | ✅ nenhum |

Funcionalidades que faltam: transferência entre contas (pagar a fatura), fatura pelo dia de fechamento, recorrências (o banco já tem espaço para elas, mas não existe nada), metas ligadas a lançamentos e orçamento por conta (existe no código, mas não na tela).

## O que vale aproveitar na v4

- O lançamento rápido com chips de categoria e conta, que é o melhor fluxo do app.
- As logos dos bancos no seletor de conta.
- Funcionar offline, guardar dados só no aparelho e ter backup em JSON.
- As regras de negócio que já funcionam: arredondar centavos nas parcelas, status do orçamento (80% = atenção, 100% = estourado) e progresso das metas.
- O tema escuro com destaque verde-limão, que é a identidade atual. Ainda falta decidir se fica.
