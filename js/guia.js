// O passo a passo do app Atalhos: o lembrete diário e as compras do Apple Pay.
// Um app da Tela de Início não consegue marcar um aviso sozinho nem ler a Carteira. Quem faz isso é o Atalhos, do iPhone.
// Aqui ficam só os textos e as regras. o = { novo: iOS 27 ou mais novo, en: iPhone em inglês }.
export const PAGINA = 'https://pmezadrimachado-ux.github.io/saldo/guia/';
export const TEXTO = 'Gastou algo hoje? Abra o Saldo e lance.';
export const HORA = '21:00';
export const ehHora = h => typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
// O lembrete que veio num backup: só o horário, no formato que o app grava. Senão, null.
export const lembreteDe = l => (l && typeof l === 'object' && ehHora(l.h) ? { h: l.h } : null);

const NOMES = {
  app: ['Atalhos', 'Shortcuts'], lib: ['Biblioteca', 'Library'], auto: ['Automação', 'Automation'], editar: ['Editar', 'Edit'],
  hora: ['Hora do Dia', 'Time of Day'], diario: ['Diariamente', 'Daily'], carteira: ['Carteira', 'Wallet'],
  ja: ['Executar Imediatamente', 'Run Immediately'], confirma: ['Confirmar Antes de Executar', 'Confirm Before Run'], avisa: ['Notificar ao Executar', 'Notify When Run'],
  seguinte: ['Seguinte', 'Next'], criar: ['Criar Novo Atalho', 'Create New Shortcut'], ok: ['OK', 'Done'],
  notif: ['Mostrar Notificação', 'Show Notification'], url: ['Obter Conteúdo do URL', 'Get Contents of URL'],
  metodo: ['Método', 'Method'], corpo: ['Pedir Corpo', 'Request Body'], campo: ['Adicionar novo campo', 'Add new field'], texto: ['Texto', 'Text'],
  entrada: ['Entrada do Atalho', 'Shortcut Input'], transacao: ['Transação', 'Transaction'],
  valor: ['Valor', 'Amount'], loja: ['Comerciante', 'Merchant'], cartao: ['Cartão ou Tíquete', 'Card or Pass'],
  permitir: ['Permitir', 'Allow'], priv: ['Privacidade', 'Privacy'], bloq: ['Permitir Execução com Tela Bloqueada', 'Allow Running When Locked'],
  ajustes: ['Ajustes', 'Settings'], notifs: ['Notificações', 'Notifications'], geral: ['Geral', 'General'], sobre: ['Sobre', 'About'],
};
export const nome = (k, en) => NOMES[k][en ? 1 : 0];
const nb = o => k => `<b>${nome(k, o.en)}</b>`;
const tocar = '<b>▶</b>';

// Começo e fim de uma automação. O iOS 27 trocou a aba Automação por um item da Biblioteca e pôs o gatilho dentro do atalho.
const abrir = (o, n) => (o.novo
  ? [`Abra o app ${n('app')}, que já vem no iPhone. Toque em ${n('lib')}, depois em ${n('auto')} e no <b>+</b>.`, `Se aparecer uma tela pedindo para descrever o atalho, toque em ${n('editar')}. Depois toque em ${n('auto')}, em cima da lista de ações.`]
  : [`Abra o app ${n('app')}, que já vem no iPhone. Toque em ${n('auto')}, embaixo, e depois no <b>+</b>.`]);
const semPerguntar = (o, n) => (o.novo
  ? [`Toque na setinha ao lado do que você acabou de escolher. Deixe ${n('auto')} <b>ligada</b> e ${n('confirma')} <b>desligado</b>.`]
  : [`Marque ${n('ja')} e deixe ${n('avisa')} desligado. Toque em ${n('seguinte')} e em ${n('criar')}.`]);
const bloqueado = (o, n) => (o.novo ? [`Toque no <b>ⓘ</b>, depois em ${n('priv')}, e ligue ${n('bloq')}. Assim funciona com o iPhone bloqueado.`] : []);
const salvar = (o, n) => (o.novo ? 'Volte pela seta do alto da tela para salvar.' : `Toque em ${n('ok')} (ou no ✓) para salvar.`);

export function passosLembrete(o) {
  const n = nb(o);
  return [
    ...abrir(o, n),
    `Escolha ${n('hora')}. Coloque <b>${ehHora(o.h) ? o.h : HORA}</b> e ${n('diario')}.`,
    ...semPerguntar(o, n),
    `Procure a ação ${n('notif')} e toque nela. Apague o texto que vier e cole a mensagem do Saldo.`,
    ...bloqueado(o, n),
    `Toque em ${tocar} para testar. O aviso aparece no alto da tela. Se o iPhone perguntar, toque em ${n('permitir')}.`,
    salvar(o, n),
  ];
}
const tabela = o => `<table class="campos"><thead><tr><th>Digite à esquerda</th><th>Escolha à direita</th></tr></thead><tbody>${camposPay(o).map(([k, v]) => `<tr><td><b>${k}</b></td><td>${v}</td></tr>`).join('')}</tbody></table>`;
export function passosPay(o) {
  const n = nb(o), var1 = o.novo ? `${n('transacao')} ou ${n('entrada')}` : n('entrada');
  return [
    ...abrir(o, n),
    `Escolha ${n('carteira')} (em alguns iPhones, ${n('transacao')}) e marque os cartões que você usa para pagar.`,
    ...semPerguntar(o, n),
    `Procure a ação ${n('url')} e toque nela. No espaço do endereço, cole o endereço da planilha.`,
    `Toque na setinha da ação para abrir as opções. Em ${n('metodo')}, escolha <b>POST</b>. Em ${n('corpo')}, escolha <b>JSON</b>.`,
    `Toque em ${n('campo')} e escolha ${n('texto')}. Faça isso 3 vezes e preencha assim:${tabela(o)}À esquerda, digite em minúsculas e sem acento. À direita, não digite: toque no espaço, escolha ${var1} acima do teclado, toque de novo nessa palavra colorida e escolha o nome da tabela.`,
    ...bloqueado(o, n),
    `Toque em ${tocar} para testar. Quando o iPhone pedir para acessar script.google.com, toque em ${n('permitir')}. O certo é aparecer <b>"ok":true</b>. Esse teste não lança nenhuma compra.`,
    salvar(o, n),
  ];
}
// Os três campos do atalho: à esquerda se digita, à direita se escolhe.
export const camposPay = o => [['valor', 'valor'], ['loja', 'loja'], ['cartao', 'cartao']].map(([k, v]) => [k, nome(v, o.en)]);
