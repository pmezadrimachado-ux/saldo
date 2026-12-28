# Saldo v4: plano do app (17/12/2026)

Do protótipo aprovado para o app de verdade, em fases que já dá para usar no iPhone.

## Decisões do Pedro (17/12)

| Tema | Decisão |
|---|---|
| Dados do v3 | **Começa do zero**: não há importação do v3 |
| Entregas | **Em fases usáveis**: cada fase vai para o ar e o Pedro testa no iPhone antes da próxima |
| Endereço | **Raiz do repositório**: o app fica em `pmezadrimachado-ux.github.io/saldo/`, e o protótipo continua em `/saldo/prototipo/app/` |

## Como o app é feito

- **Sem framework e sem etapa de build.** É HTML, CSS e JavaScript em módulos, como o protótipo, e o GitHub Pages publica direto. O v3 gastou várias versões em infraestrutura (router, event bus, error boundary) sem nenhuma função financeira. A v4 começa pelas funções.
- **A interface vem do protótipo.** As telas, cores, animações e a folha de lançamento já foram aprovadas: o app reaproveita esse código e troca os dados de exemplo pelos seus.
- **Dados no aparelho, no IndexedDB**, o banco de dados do navegador. O IndexedDB é mais robusto que o localStorage, e o app pede ao iPhone para não apagar os dados.
  - Importante: o Safari apaga dados de sites que você não abre há 7 dias. **Um app instalado na Tela de Início não sofre esse limite**, por isso o Saldo precisa ser usado instalado.
  - O backup em arquivo continua sendo a garantia: o app lembra de fazer backup de tempos em tempos.
- **Dinheiro em centavos inteiros.** Assim não há erro de arredondamento: R$ 0,10 + R$ 0,20 dá exatamente R$ 0,30. Isso atende ao critério de sucesso "confio nos números".
- **Regras de dinheiro testadas automaticamente.** O saldo, a fatura pelo fechamento, o pagamento da fatura, o mês financeiro e os orçamentos ficam em funções separadas da tela, cada uma com testes que rodam antes de cada entrega.
- **Funciona sem internet.** Um service worker guarda o app no iPhone. Quando sai uma versão nova, o app avisa e atualiza com um toque.
- **Versões numeradas.** Cada fase vira uma versão (v4.1, v4.2 e assim por diante) com uma nota do que mudou.

## Fases

### Fase 1: usar no dia a dia · ✅ v4.1 (17/12), em teste no iPhone
A partir daqui, já dá para largar a planilha ou o v3.
- Primeira abertura: cadastra o saldo da conta corrente e o cartão, com dia de fechamento, dia de vencimento e limite. Reserva e vale são opcionais.
- Lançar despesa, receita e transferência pela folha do protótipo, com teclado numérico e sugestão simples de categoria pela descrição ("iFood" vira Delivery).
- Tela inicial: **saldo = corrente − fatura aberta**, a fatura do cartão e os últimos lançamentos.
- Cada compra no cartão cai na fatura certa pelo dia de fechamento. Pagar a fatura é uma transferência da corrente, sugerida no vencimento.
- Lista de lançamentos por mês, com busca, edição, exclusão e desfazer.
- Categorias padrão com emoji.
- Backup: exportar e importar o arquivo .json.
- Instalável na Tela de Início, com o ícone novo, a abertura e funcionamento sem internet.

Também entraram na v4.1: ajuste de saldo para bater com o banco, um relatório simples do mês (entrou, saiu, sobrou e onde gastei mais) e o aviso de backup a cada 14 dias.

**v4.2 (19/12): importar o extrato do banco**, pedido depois de dois dias de uso.
- Lê o PDF da conta corrente do Itaú no próprio celular. O leitor de PDF (pdf.js) só é baixado na primeira importação.
- Confere a leitura com os saldos de cada dia do extrato.
- Não duplica:
  - o que você já lançou (mesmo valor e conta, até 3 dias de diferença, com qualquer nome);
  - o que já veio numa importação anterior.
- O que é de antes do início no Saldo entra só nos relatórios, porque já está no saldo inicial.
- Pagamento de fatura vira transferência para o cartão.
- No fim, compara o saldo com o do banco e oferece o ajuste.

**v4.2.1 (19/12): correção da conferência.** Com extratos antigos, a v4.2 comparava o saldo do banco numa data de antes do início e criava um ajuste errado. Agora:
- só confere extratos que chegam depois do início;
- compara com o "saldo total disponível" do resumo, que é o valor que o app do banco mostra;
- remove sozinha o ajuste errado.

Estorno e Pix devolvido viram reembolso, e cofrinho e aplicação viram transferência para a reserva.

**v4.2.2 (19/12):** os estornos que entraram antes disso passam para Reembolso. A correção roda uma vez, ao abrir o app.

### Fase 2: organizar o mês · ✅ v4.4 (21/12), em teste no iPhone
- Contas fixas e assinaturas: o app lembra no dia e você confirma com um toque.
- Orçamentos: teto total e limite por categoria, com alerta a partir de 80%.
- Mês financeiro configurável, para o salário que cai em outro dia.
- Categorias editáveis.

Como ficou:
- **Contas fixas:** o lembrete aparece no Início 3 dias antes do vencimento. Se a conta chegar pelo extrato, pelo Apple Pay ou à mão com o mesmo nome e um valor parecido, já conta como lançada. Na dúvida, o app mostra o lançamento e pergunta. Ele também sugere contas que se repetem há 3 meses no histórico.
- **Orçamento:** o "pode gastar por dia" já separa as contas fixas que faltam no mês. O app avisa quando um lançamento cruza 80% ou o limite.
- **Mês financeiro:** leva o nome do mês em que tem mais dias (de 25 dez a 24 jan é janeiro). Vale para orçamento, lista e relatórios.
- **Categorias:** excluir uma categoria move os lançamentos dela para outra.

### Fase 3: entender o dinheiro · ✅ v4.5 (21/12), em teste no iPhone
Relatórios que respondem às 4 perguntas dos requisitos:
- onde gastei mais;
- estou melhor que antes;
- quanto guardei;
- quanto já está comprometido.

Como ficou:
- **Visual Serra**, escolhido entre três propostas: a paisagem é o próprio gráfico. A montanha da frente é o gasto do mês, a de trás é o seu normal, e a bandeira é hoje. O céu acompanha a hora.
- **Início:** tudo o que pede ação fica numa lista só, "Para resolver". Os últimos 7 dias viram pinheiros, com altura proporcional ao gasto.
- **Dia a dia:** a compra conta no dia em que foi feita, sem as contas fixas. Compara com o seu normal, que é a mediana dos 3 meses anteriores, mostra o que mudou por categoria e quanto sobra depois das contas dos próximos 30 dias.
- **Mês a mês:** a compra no cartão conta no mês em que a fatura vence. Compara cada mês com a média.
- **Faturas de antes do Saldo:** a fatura paga sem a lista de compras agora entra no "Saiu", como "Cartão, antes do Saldo". Os meses antigos ficam maiores, e mais corretos.

**v4.5.1 (21/12): tocar na montanha, depois do primeiro teste no iPhone.** O dia tocado fica marcado, com setas para andar de um em um e um toque para abrir as compras dele. Segurar o dedo não seleciona mais texto. A paisagem se transforma ao trocar de tela, em vez de piscar.

**v4.6: sete correções, depois de usar o app como consumidor.**
- **Agendado:** lançamento com data futura só mexe no saldo quando o dia chega. Até lá aparece em "agendados", no Início, e nas contas a vencer.
- **Orçamento do mês que vem:** a regra continua (o cartão pesa no mês em que a fatura vence), mas agora dá para ver e o aviso de limite fala do mês certo.
- **Limite do cartão:** quanto ainda está livre aparece no Início, em Mais e na fatura. Compra agendada já ocupa.
- **Estorno no cartão:** Receita › Cartão › escolher a compra. Abate a fatura, a categoria e a montanha, sem virar receita.
- **Busca:** acha por valor ("45,30") e mostra nomes parecidos quando nada bate.
- **Gasto repetido:** o aviso de salvar diz quando já havia um igual, com Desfazer.
- **Cadastro do cartão:** fechamento e vencimento precisam ser escolhidos. Antes vinham preenchidos com 1 e 10.

**v4.7: como o mês vai ficar.**
- **Salário e entradas** (em Mais): valor e regra do dia (dia certo, dia certo ou dia útil antes, último dia útil, 5º dia útil), pulando feriados nacionais e bancários. O saldo só sobe com um toque em "Recebi", ou quando a entrada chega pelo extrato.
- **Previsão de 30 dias** no Início e nos Relatórios: o que entra, o que sai e quanto deve ficar na corrente. Avisa se o dinheiro falta antes de o próximo cair. Não conta os gastos do dia a dia.
- **Compra parcelada:** no lançamento do cartão, "À vista" vira 2x a 24x. Cada parcela é um lançamento na fatura dela, com data futura, então só mexe no saldo e na montanha quando chega. O limite fica preso pelo valor inteiro. Compra antiga entra com "Já paguei N".
- **Compras parceladas** (em Mais): quanto cada fatura já tem comprometido e o que falta de cada compra.

**v4.8: previsão de gastos.** O texto antigo ("dezembro fecha perto de R$ X") falava de gasto, mas parecia saldo.
- **Quanto ainda vai sair:** média ponderada do que foi gasto do dia de amanhã ao fim do mês: 50% a média dos últimos 3 meses, 30% o último mês, 20% o mesmo mês do ano passado. Sem o ano passado, os outros dois dividem o peso (62,5% e 37,5%). Gasto já agendado não conta duas vezes.
- **Com quanto o mês termina:** saldo de hoje, menos gastos previstos e contas fixas, mais salário. A conta aparece linha a linha nos Relatórios, e o resultado no Início.
- **Na montanha,** a linha pontilhada é a previsão. O "seu normal" continua sendo o mês do meio dos últimos 3, para comparar.
- Conta sem histórico (cartão recém-cadastrado) fica fora da previsão, e a tela avisa.

**v4.9: categoria Pix.** Padrão nos gastos e nas entradas. Tudo que tem "Pix" no nome entra nela: no extrato, ao digitar e, uma vez só, no que já estava lançado (com Desfazer).
- Ficam onde estão: conta fixa, salário e reembolso, porque o app usa a categoria deles em outras contas.
- Se você mudar a categoria de um Pix, o próximo com o mesmo nome segue a sua escolha.

### Fase 4: lançar sem esforço
- **Apple Pay + Atalhos (adiantado para a v4.3, funcionando no iPhone desde 21/12):** lançamento automático, sem toque.
  - O iPhone abre o app instalado com `webapp://`, mas descarta o resto do endereço, e um atalho não grava dentro de um app web.
  - Por isso, o atalho envia a compra para uma planilha no Google Drive do dono, e o Saldo busca quando abre. Detalhes em [carteira/LEIA.md](carteira/LEIA.md).
- **Lembrete diário via Atalhos (v4.27).** Uma automação de horário mostra uma notificação. O Saldo ensina a criar e guarda o horário, mas não consegue ver se ela continua no iPhone.
  - Um app web na Tela de Início só recebe aviso enviado por um servidor (Web Push), e o Saldo não tem servidor. Por isso, quem avisa é o iPhone.
- **Guia dentro do app para configurar os dois (v4.27).** A parte do computador fica em [guia/](guia/index.html), com o código pronto para copiar. O iOS 27 mudou o lugar das automações, então o guia tem os dois caminhos.
- A sugestão de categoria aprende com o que você já lançou.

## Como cada fase é entregue

1. Eu construo e rodo os testes das regras de dinheiro.
2. Testo no navegador em tamanho de iPhone, no claro e no escuro.
3. Envio para o GitHub e o Pages publica.
4. Você usa no iPhone por alguns dias e me diz o que ajustar.
5. Ajustes feitos, passamos para a próxima fase.
