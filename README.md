<p align="center">
  <img src="identidade/logo/saldo-icone-512.png" width="120" alt="Ícone do Saldo: um S creme sobre fundo verde-pinho">
</p>

<h1 align="center">Saldo v4</h1>

<p align="center">Controle de gastos para iPhone, feito para lançar em segundos e confiar no número.</p>

<p align="center"><a href="https://pmezadrimachado-ux.github.io/saldo/prototipo/app/"><b>Abrir o protótipo</b></a></p>

---

O Saldo é um app de finanças pessoais que roda como PWA no iPhone, instalado na tela de início. Os dados ficam **só no aparelho**: não há servidor nem login, e a troca de celular é feita por backup.

A v4 é uma reconstrução do [Saldo v3](https://github.com/pmezadrimachado-ux/saldo-v3). A versão anterior dava trabalho para lançar, dizia pouco e tinha bugs que tiravam a confiança nos números. A v4 começa pelo uso real: requisitos, diagnóstico, protótipo e identidade visual, antes do código.

## Status

**Fase de planejamento e design.** O protótipo navegável e a identidade visual estão prontos; o app em si ainda não foi construído.

| Etapa | Situação |
|---|---|
| Requisitos | ✅ [REQUISITOS.md](REQUISITOS.md) |
| Diagnóstico do v3 | ✅ [diagnostico/DIAGNOSTICO.md](diagnostico/DIAGNOSTICO.md) |
| Pesquisa de inspirações | ✅ [inspiracao/INSPIRACAO.md](inspiracao/INSPIRACAO.md) |
| Direção de UI | ✅ [DIRECAO-UI.md](DIRECAO-UI.md) |
| Protótipo navegável | ✅ [no ar](https://pmezadrimachado-ux.github.io/saldo/prototipo/app/) · [código](prototipo/app/index.html) |
| Identidade visual | ✅ [IDENTIDADE.md](IDENTIDADE.md) · [identidade/logo/](identidade/logo/) |
| App | ⏳ próxima etapa |

## O que o app faz

- **Saldo de verdade no topo:** conta corrente menos a fatura aberta do cartão.
- **Lançamento rápido:** valor e categoria bastam. O app sugere a categoria pela loja ("iFood" vira Delivery).
- **Apple Pay + Atalhos:** ao pagar por aproximação, o Saldo abre com valor e loja preenchidos.
- **Fatura pelo fechamento:** cada compra cai na fatura certa, e o pagamento da fatura é uma transferência, não um gasto.
- **Orçamentos** com teto total e limite por categoria, e **contas fixas** confirmadas com um toque.
- **Relatórios** que respondem: onde gastei mais, estou melhor que antes, quanto guardei e quanto já está comprometido.
- **Mês financeiro configurável**, para quem recebe em outro dia que não o 1º.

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
