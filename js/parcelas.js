// Compra parcelada no cartão. Cada parcela é um lançamento, na fatura dela:
//   par (id da compra), pn (número da parcela), pt (total de parcelas), ptv (valor da compra)
// A parcela do mês que vem tem data futura, então só mexe no saldo quando chega.
// Funções puras, sem tela.
import * as R from './regras.js';

export const MAX = 24;
// Divide sem perder centavo: a sobra vai na primeira, como fazem os cartões.
export function partes(v, n) {
  const b = Math.floor(v / n);
  return Array.from({ length: n }, (_, i) => (i ? b : v - b * (n - 1)));
}
// Quem já tinha a compra antes do Saldo: se a fatura aberta veio pronta no
// cadastro, a parcela dela já está lá, e a próxima começa na fatura seguinte.
export const pulaAberta = (st, d, pagas) => pagas > 0 && (st.cfg.faturasIni?.[R.faturaDe(d, st.cfg.cartao)] || 0) > 0;

// pagas: quantas parcelas já foram antes de lançar aqui.
export function criar(st, dados, n, pagas = 0) {
  const vs = partes(dados.v, n), comp = R.faturaDe(dados.d, st.cfg.cartao), par = R.novoId(), pula = pulaAberta(st, dados.d, pagas) ? 1 : 0;
  const dia = +dados.d.slice(8), criado = dados.criado || Date.now();
  return vs.slice(pagas).map((v, i) => {
    const k = i + pula, { id, car, loja, av, imp, ext, ...resto } = dados;
    return R.montarTx(st, {
      ...resto, ...(i ? {} : { id, car, loja, av, imp, ext }), criado, v, t: 'd', ac: 'cartao',
      d: k ? R.diaNoMes(R.somaMeses(R.mesKey(dados.d), k), dia) : dados.d, comp: R.somaMeses(comp, k), par, pn: pagas + i + 1, pt: n, ptv: dados.v,
    });
  });
}
export const daCompra = (st, par) => st.tx.filter(x => x.par === par).sort((a, b) => a.pn - b.pn);

// Compras com parcelas ainda por pagar, a que mais falta primeiro.
export function abertas(st, hoje) {
  if (!st.cfg.cartao) return [];
  const g = new Map(), ab = R.faturaDe(hoje, st.cfg.cartao);
  for (const x of st.tx) if (x.par) g.set(x.par, [...(g.get(x.par) || []), x]);
  return [...g.values()].map(xs => {
    xs.sort((a, b) => a.pn - b.pn); const resto = xs.filter(x => x.comp >= ab);
    return { par: xs[0].par, desc: xs[0].desc, cat: xs[0].cat, pt: xs[0].pt, ptv: xs[0].ptv, prox: resto[0] || null, n: resto.length, falta: resto.reduce((a, x) => a + x.v, 0), fim: xs[xs.length - 1].comp };
  }).filter(c => c.n).sort((a, b) => b.falta - a.falta);
}
// Quanto de cada fatura, da aberta em diante, já é parcela: [{ comp, v, n }].
export function porFatura(st, hoje) {
  if (!st.cfg.cartao) return [];
  const ab = R.faturaDe(hoje, st.cfg.cartao), o = {};
  for (const x of st.tx) if (x.par && x.comp >= ab) { const c = o[x.comp] || (o[x.comp] = { comp: x.comp, v: 0, n: 0 }); c.v += x.v; c.n++; }
  return Object.values(o).sort((a, b) => (a.comp < b.comp ? -1 : 1));
}
