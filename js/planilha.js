// Planilha com todos os lançamentos, no formato que o Excel, o Numbers e o Google Planilhas abrem em português.
const TIPO = { d: 'Gasto', r: 'Entrada', t: 'Transferência', a: 'Ajuste' };
const NOME = { corrente: 'Corrente', cartao: 'Cartão', reserva: 'Reserva', vale: 'Vale' };
const num = v => (v < 0 ? '-' : '') + (Math.abs(v) / 100).toFixed(2).replace('.', ',');
// Um nome que começa com = + - @ seria lido como fórmula: o apóstrofo mantém como texto.
const txt = s => { const v = String(s ?? '').replace(/[\r\n\t]+/g, ' '), w = /^\s*[=+\-@]/.test(v) ? "'" + v : v; return /[;"]/.test(w) ? `"${w.replace(/"/g, '""')}"` : w; };
const data = d => d.split('-').reverse().join('/');

export function planilha(st, hoje, nomeCat) {
  const lin = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta', 'Valor', 'Transferência', 'Fatura', 'Parcela', 'Situação'].join(';')];
  for (const x of [...st.tx].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.criado || 0) - (b.criado || 0)))) {
    const t = x.t === 't', v = x.t === 'd' || (x.t === 'a' && x.ac === 'cartao') ? -x.v : x.v; // ajuste na fatura aumenta a dívida
    lin.push([data(x.d), x.t === 'r' && x.ac === 'cartao' ? 'Estorno' : TIPO[x.t], txt(x.desc), txt(nomeCat(x.cat)), t ? `${NOME[x.de]} para ${NOME[x.para]}` : NOME[x.ac],
      t ? '' : num(v), t ? num(x.v) : '', x.comp ? x.comp.split('-').reverse().join('/') : '', x.par ? `${x.pn} de ${x.pt}` : '', x.pre ? 'Antes do Saldo' : x.d > hoje ? 'Agendado' : ''].join(';'));
  }
  return '\ufeff' + lin.join('\r\n') + '\r\n';
}
