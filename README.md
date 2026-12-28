<p align="center">
  <img src="identidade/logo/saldo-icone-512.png" width="120" alt="Ícone do Saldo: um S creme sobre fundo verde-pinho">
</p>

<h1 align="center">Saldo v4</h1>

<p align="center">Controle de gastos para iPhone, feito para lançar em segundos e confiar no número.</p>

<p align="center"><a href="https://pmezadrimachado-ux.github.io/saldo/"><b>Abrir o app</b></a> · <a href="https://pmezadrimachado-ux.github.io/saldo/prototipo/app/">ver o protótipo</a></p>

---

O Saldo é um app de finanças pessoais que roda como PWA no iPhone, instalado na tela de início. Os dados ficam **só no aparelho**: não há servidor nem login, e a troca de celular é feita por backup. A única exceção é opcional: as compras do Apple Pay, que passam por uma planilha no Google Drive de quem usa.

A v4 é uma reconstrução do [Saldo v3](https://github.com/pmezadrimachado-ux/saldo-v3). A versão anterior dava trabalho para lançar, dizia pouco e tinha bugs que tiravam a confiança nos números. A v4 começa pelo uso real: requisitos, diagnóstico, protótipo e identidade visual, antes do código.

## Status

**Versão 4.26: as fases 1 a 3 do [plano](PLANO.md), a importação do extrato e o lançamento automático pelo Apple Pay.** Já dá para usar no dia a dia: saldo real, fatura pelo fechamento, lançamentos, contas fixas, orçamento, relatórios, extrato do banco e backup.

| Etapa | Situação |
|---|---|
| Requisitos | ✅ [REQUISITOS.md](REQUISITOS.md) |
| Diagnóstico do v3 | ✅ [diagnostico/DIAGNOSTICO.md](diagnostico/DIAGNOSTICO.md) |
| Pesquisa de inspirações | ✅ [inspiracao/INSPIRACAO.md](inspiracao/INSPIRACAO.md) |
| Direção de UI | ✅ [DIRECAO-UI.md](DIRECAO-UI.md) |
| Protótipo navegável | ✅ [no ar](https://pmezadrimachado-ux.github.io/saldo/prototipo/app/) · [código](prototipo/app/index.html) |
| Identidade visual | ✅ [IDENTIDADE.md](IDENTIDADE.md) · [identidade/logo/](identidade/logo/) |
| Plano do app | ✅ [PLANO.md](PLANO.md) |
| App: fase 1, usar no dia a dia | ✅ v4.1 · [no ar](https://pmezadrimachado-ux.github.io/saldo/) |
| Importar extrato do banco | ✅ v4.2 |
| Compras do Apple Pay | ✅ v4.3 · [como ligar](carteira/LEIA.md) |
| App: fase 2, organizar o mês | 🧪 v4.4, em teste no iPhone |
| App: fase 3, entender o dinheiro, com o visual Serra | 🧪 v4.9, em teste no iPhone |
| App: fase 4 | ⏳ lembrete diário |

## O que o app faz

Já no app (v4.9):

- **Saldo de verdade no topo:** conta corrente menos o que você deve no cartão.
- **Lançamento rápido:** valor e categoria bastam. O app sugere a categoria pela loja ("iFood" vira Delivery) e lembra do que você já lançou.
- **Fatura pelo fechamento:** cada compra cai na fatura certa. Quando a fatura fecha, o app sugere pagar com um toque, e o pagamento é uma transferência, não um gasto.
- **Lista por mês** com busca em todos os meses, que também responde perguntas como “delivery em novembro”, edição, exclusão e desfazer.
- **Ajuste de saldo** para bater com o banco, sem virar gasto.
- **Importar o extrato do banco** (PDF da conta corrente do Itaú): lido no próprio celular, sem servidor. Não duplica o que você já lançou à mão: um lançamento com o mesmo valor, na mesma conta e até 3 dias de diferença conta como o mesmo, mesmo com outro nome. Antes de salvar, você revisa o que é novo, confere se os saldos de cada dia batem com os do banco, e pode desfazer depois.
- **Apple Pay (opcional):** o app Atalhos envia cada compra por aproximação para uma planilha sua no Google Drive, e o Saldo lança sozinho quando abre, com desfazer. Se a compra chega sem o valor, ela fica em Início até você dizer quanto foi.
- **Contas fixas** com lembrete 3 dias antes e lançamento com um toque. Reconhece a conta que já chegou por outro caminho, para não duplicar, e avisa quando uma conta muda de preço.
- **Orçamento** com teto do mês e limite por categoria, quanto dá para gastar por dia e alerta a partir de 80%.
- **Mês financeiro configurável**, para quem recebe em outro dia que não o 1º.
- **Relatórios em forma de paisagem:** a montanha da frente é o gasto do mês, a de trás é o seu normal. Mostram o que mudou por categoria, quanto sobra depois das contas que vêm e cada mês comparado com a média e o que já está certo de pagar nos próximos meses. Tocar em uma categoria abre a história dela nos últimos 6 meses.
- **Categorias editáveis**, com nome e emoji.
- **Backup** em arquivo .json, para guardar e trocar de celular. Antes de restaurar, o app confere o arquivo campo a campo.
- **Funciona sem internet** e avisa quando sai uma versão nova.

No plano:


- **Lembrete diário** para não esquecer de lançar.

## Usar o app

**[pmezadrimachado-ux.github.io/saldo](https://pmezadrimachado-ux.github.io/saldo/)**

No iPhone, abra no Safari e toque em Compartilhar › **Adicionar à Tela de Início**. Use sempre pelo ícone: o Safari apaga dados de sites que você não abre por 7 dias, mas um app instalado não sofre esse limite. Cada pessoa usa com os próprios dados, que ficam só no aparelho.

O código é HTML, CSS e JavaScript sem framework e sem etapa de build: [index.html](index.html), [css/](css/) e [js/](js/). As regras de dinheiro ficam em [js/regras.js](js/regras.js), separadas da tela, com testes:

```
npm test
```

Outros testes abrem o app num navegador de verdade e conferem a gravação dos dados e os caminhos principais das telas:

```
npm install
npx playwright install chromium
npm run test:navegador
```

O GitHub roda todos a cada envio, também no motor do Safari ([testes.yml](.github/workflows/testes.yml)).

## Ver o protótipo

**[pmezadrimachado-ux.github.io/saldo/prototipo/app](https://pmezadrimachado-ux.github.io/saldo/prototipo/app/)**

Abra no celular, de preferência no iPhone. No computador, use o modo de celular do navegador (no Chrome: F12 e o ícone de celular). No Safari do iPhone, dá para usar "Adicionar à Tela de Início" para ver o ícone e a abertura.

O protótipo é um arquivo só, com dados de exemplo: [prototipo/app/index.html](prototipo/app/index.html).

Dá para lançar um gasto, desfazer, excluir, filtrar por categoria e trocar o dia em que o mês começa. Tem modo claro e escuro automáticos.

## Identidade visual

<p>
  <img src="identidade/logo/saldo-icone-192.png" width="64" alt="">
  &nbsp;
  <img src="identidade/logo/saldo-simbolo-pinho.svg" width="64" alt="">
</p>

Um S próprio, inspirado na fonte do iPhone, em creme sobre o verde **Pinho**, no estilo dos ícones do iOS 26: duas cores, um degradê leve e um fio de luz na borda. O processo, com as rodadas que ficaram pelo caminho, está em [IDENTIDADE.md](IDENTIDADE.md).

Os arquivos são gerados por código, em [identidade/fonte/](identidade/fonte/):

```
python identidade/fonte/final.py identidade/logo
```

O script exporta os PNG com o Chrome em modo headless e usa o Pillow para conferir os tamanhos.

| Cor | Hex | Uso |
|---|---|---|
| Pinho | `#1E6B45` | Cor da marca, botões e destaques |
| Pinho claro | `#2F8A5A` | Topo do degradê do ícone |
| Pinho escuro | `#14502F` | Base do degradê do ícone |
| Creme | `#EFE6D2` | O S do ícone |
| Verde (modo escuro) | `#5FC48E` | Destaques no modo escuro |
| Texto | `#14201A` | Texto principal |

Fonte: **Manrope** nos números e títulos, e a fonte do sistema no texto corrido.

## Estrutura

```
index.html           o app
css/, js/            estilo e código do app (regras.js: as regras de dinheiro)
testes/              testes das regras de dinheiro
testes/navegador/    testes da gravação dos dados e das telas, num navegador
package.json         só para os testes: o app não usa
sw.js                funcionamento sem internet
icons/               ícones do app
PLANO.md             as fases do app
REQUISITOS.md        o que o app precisa fazer, vindo de uma entrevista
DIRECAO-UI.md        decisões de interface e movimento
IDENTIDADE.md        briefing e processo do logo
diagnostico/         teste do Saldo v3, com prints e dados de exemplo
inspiracao/          anotações sobre apps parecidos
prototipo/app/       protótipo navegável, um arquivo HTML
identidade/logo/     ícones e símbolos finais (SVG e PNG)
identidade/fonte/    código que gera o logo
identidade/esbocos/  esboços das rodadas de logo
identidade/canvas/   pranchas das rodadas, em HTML
```
