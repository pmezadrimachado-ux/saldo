# Saldo v4: briefing da identidade visual (17/12/2026)

Base: a entrevista de hoje, a [direção de UI](DIRECAO-UI.md) e a paleta Pinho do [REQUISITOS.md](REQUISITOS.md), seção 5.

## Decisões da entrevista

| Tema | Decisão |
|---|---|
| Personalidade | **Calma e confiável**: o app tranquiliza ("está sob controle"). Formas arredondadas, ritmo sereno, nada gritado |
| Formato | **Símbolo + nome**. O símbolo sozinho vira o ícone e o favicon; o nome ao lado aparece no portfólio |
| Ideia do símbolo | **Equilíbrio / nível**: saldo é o que fica quando as contas se acertam |
| Cor | **Pinho + creme/areia** como acento |
| Nome escrito | **Manrope ajustada**: a fonte dos números do app, com desenho e espaçamento retocados |
| Onde precisa funcionar | Ícone do iPhone e favicon, tela de abertura, página de portfólio e redes sociais |
| Processo | **3 direções**, testadas no ícone do iPhone. O Pedro escolhe uma, e ela é refinada até o guia final |

## Ponto de partida

- **Ícone atual (v3)**: um "S" quase preto num círculo verde-limão #A3FF12 sobre fundo #080D10. Fica de fora: o limão briga com o Pinho e o "S" sozinho é a saída mais comum.
- **Cores**: Pinho #1E6B45, escuro #0E1310, verde claro do tema escuro #5FC48E, creme perto de #EFE6D2 (valor exato definido no refino, com teste de contraste).
- **Evitar**: roxo (Nubank), cifrão literal, "S" genérico, efeito brilhante ou 3D.

## Restrições técnicas do ícone

- **O iPhone não adapta o ícone de app web.** No iOS 26, os modos escuro, tingido e transparente do Liquid Glass valem para apps nativos, não para atalhos da web. O ícone do Saldo aparece sempre igual, sobre qualquer papel de parede, então ele precisa funcionar sozinho no claro e no escuro.
- **Quadrado e opaco.** O iPhone arredonda os cantos por conta própria. O desenho vai sem cantos e sem transparência, com o símbolo dentro de uma margem segura de cerca de 80% (vale também para o ícone "maskable" do Android).
- **Arquivos previstos**: apple-touch-icon 180×180, ícones do manifest 192 e 512 (normal e maskable), favicon SVG mais 32 e 16 px, tela de abertura, imagem de compartilhamento 1200×630 e avatar quadrado.

## Testes que cada direção precisa passar

1. **16 px**: o símbolo continua reconhecível no tamanho do favicon. Nada de traço fino, recorte pequeno ou detalhe que some.
2. **Olho apertado**: desfocado, ainda se lê a forma principal.
3. **Uma cor só**: funciona em Pinho sobre creme, creme sobre Pinho e preto chapado.
4. **Na tela de início**: ao lado de ícones reais, em papel de parede claro e escuro.
5. **Separado**: o símbolo funciona sem o nome, e o nome funciona sem o símbolo.

## Logo final (17/12): G1 com o S2

O Pedro escolheu o formato S2 (estilo Apple) no estilo G1:
- S creme, com partes horizontais mais finas e pontas cortadas quase na horizontal.
- Fundo Pinho com degradê leve (#2F8A5A no topo, #14502F na base).
- Um fio de luz na borda do S e uma sombra macia.

O S é um desenho próprio, inspirado na San Francisco, sem usar a fonte da Apple.

Os arquivos ficam em identidade/logo/:
- saldo-icone.svg e PNG em 1024, 512 e 192;
- apple-touch-icon.png (180);
- saldo-icone-maskable (512), com o S menor para caber na área segura do Android;
- favicon.svg, favicon-32.png e favicon-16.png, na versão simples, sem sombra;
- saldo-icone-simples.svg;
- saldo-simbolo em Pinho, creme e preto.

O código que gera tudo fica em identidade/fonte/ (glass.py, shapes.py, final.py). Para gerar de novo:

    python identidade/fonte/final.py identidade/logo

Os PNG são exportados com o Chrome em modo headless.

A prancha "Logo final" é a primeira página do canvas.

O logo já está no protótipo (17/12):
- favicon e apple-touch-icon embutidos na página, com o título "Saldo" na tela de início;
- abertura de cerca de 1,4 s: o ícone surge com zoom, o nome sobe e tudo some com fade;
- a marca aparece no fim da tela Mais.

Pendências:
- levar o logo para o app de verdade quando ele for construído;
- testar o ícone num iPhone de verdade.

## Rodada 4 (17/12): formatos do S no estilo G1

O Pedro gostou do G1 (S creme sobre Pinho, vidro discreto). Ele comparou com ícones como LinkedIn, Facebook e Discord: duas cores e um degradê leve. Depois pediu opções de formato do S no estilo G1, parecidas com o S da Apple.

Na página "Rodada 4: formatos do S" do canvas há seis formatos. Todos são desenhos próprios; os S2 a S5 se inspiram na San Francisco sem copiar a letra:
- S1: o S atual do G1.
- S2: estilo Apple, com partes horizontais mais finas e pontas cortadas quase na horizontal.
- S3: Apple arredondado, com pontas redondas.
- S4: condensado.
- S5: inclinado.
- S6: caligráfico.

Os desenhos saem de shapes.py e gen_formatos.py, na pasta temporária da sessão.

## Rodada 3 (17/12): o S em Liquid Glass

O que o Pedro pediu depois da rodada 2:
- A rodada 2 era minimalista demais, só duas cores. Ele quer mais criatividade, dentro da paleta Pinho, sempre com o S.
- Nada de primatas.
- O S do Saldo v3 tinha um formato melhor. Ele quer um S parecido, não o mesmo, e centralizado.
- O ícone deve seguir o Liquid Glass do iPhone, para combinar com os outros apps.
- As pontas do S devem ser mais longas, e o efeito de vidro mais discreto.

O que foi feito:
- Um S novo, pesado e largo como o do v3, com pontas longas. Ele é desenhado simétrico em torno do centro do ícone, então fica centralizado por construção.
- O vidro ficou discreto: o S é quase sólido, com um fio de luz na borda de cima, sombra macia e fundo com degradê.
- Página "Rodada 3: Liquid Glass" do canvas:
  - G1 Vidro verde: S creme sobre Pinho.
  - G2 Vidro claro: S verde sobre fundo quase branco.
  - G3 Vidro em camadas: S verde claro atrás, S creme na frente.
  - Uma prancha com as 4 aparências do iOS 26 (padrão, escuro, transparente, tingido). Um app web mostra só a padrão.
- Antes disso, seis S "ricos" (faixas, vidro, mosaico, moedas, folhagem, esmeralda) foram esboçados e ficaram para trás quando ele pediu o Liquid Glass.
- Fonte dos desenhos: os scripts glass.py e gen_glass.py, que ficam na pasta temporária da sessão. Os esboços estão em identidade/esbocos/.

## Rodada 2 (recusada: minimalista demais; primatas descartados)

O Pedro recusou a rodada 1 ("extremamente básicas") e pediu foco num **S**, com a porta aberta para um mascote **macaco ou gorila** (ele gosta de primatas). Do que vimos na pesquisa:
- Um S branco num quadrado colorido é o recurso mais batido em finanças (o Stripe usa exatamente isso). O S do Saldo precisa ter desenho próprio.
- O primata mais conhecido em marca é o chimpanzé de chapéu do Mailchimp, simplificado em 2018 para uma silhueta de uma cor. O do Saldo não pode ter chapéu nem piscadela, e nem ser só uma cabeça de chimpanzé.

Na página "Rodada 2" do canvas:
- **S1 S de cipó**: o S como um cipó, com folha numa ponta e gavinha na outra.
- **S2 S de nível**: um S geométrico cujo traço do meio é uma linha reta em verde claro, a linha do saldo.
- **S3 S de pena**: um S de pena caligráfica, grosso e fino, como uma assinatura.
- **P1 Macaco-S**: um macaquinho cuja cauda forma o S.
- **P2 Gorila guardião**: um gorila sereno, de pálpebras baixas, para ser mascote ao lado de um dos S.

Os esboços ficam em `identidade/esbocos/simbolos.html`.

## Rodada 1 (recusada)

As três direções estão no canvas https://claude.ai/artifact/1YH9ebaPU9xu5fgJQRicRt, com cópia local em `identidade/canvas/project`. Em cada uma: o símbolo grande, em fundo escuro, em creme e numa cor só; o ícone na tela de início clara e escura; os tamanhos 60, 32 e 16 px; a aba do navegador; o nome ao lado.

- **A. Nível de bolha**: uma cápsula com a bolha centrada. A leitura é direta: equilibrado.
- **B. Linha que se acerta**: duas barras de alturas diferentes que se alinham num horizonte, como entrada e saída que fecham.
- **C. Dois pesos iguais**: dois círculos apoiados numa linha, em equilíbrio. Mais abstrato e mais calmo.

## Etapas

1. **Três direções** num canvas: cada uma com o símbolo grande, o ícone numa tela de início de iPhone, o favicon em 16 e 32 px e o nome ao lado.
2. **Escolha**: o Pedro escolhe uma, ou mistura partes.
3. **Refino**: proporções, construção, nome em Manrope ajustada, cores finais com contraste testado.
4. **Guia da marca**: versões (completa, compacta, só símbolo), área de respiro, tamanho mínimo, cores, tipografia, usos errados, tela de abertura, imagem de compartilhamento e avatar.
5. **Arquivos**: SVG e PNG nos tamanhos acima, numa pasta `identidade/`.
6. **Aplicar no protótipo**: tela de abertura, ícone e cabeçalho.

## Fontes da pesquisa

- iOS 26 e ícones de app web: [MacRumors](https://www.macrumors.com/guide/ios-26-home-screen/), [heise](https://heise.de/-10749652), [fórum da Apple sobre Liquid Glass em PWAs](https://developer.apple.com/forums/thread/836502).
- Símbolo vs. nome e legibilidade em tamanho pequeno: [Inkbot Design](https://inkbotdesign.com/wordmark-vs-logomark/), [DEV Community](https://dev.to/alphashark/what-makes-a-logo-work-at-16x16-pixels-c4i), [Apple WWDC17](https://developer.apple.com/videos/play/wwdc2017/822/).
- Marcas de finanças: [Fabrik Brands](https://fabrikbrands.com/insights/strategy/fintech-brand-trends-strategies), [Kota](https://kota.co.uk/blog/5-finance-brands-that-ditched-corporate-design-and-won/), [rebrand do Nubank](https://blog.nubank.com.br/brand-refresh-como-renovamos-a-identidade-visual-do-nubank/).
