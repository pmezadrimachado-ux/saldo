// Os meses que ainda não chegaram: o que já está certo de pagar e o que deve entrar.
// Funções puras, sem tela. Não estima o dia a dia (mercado, transporte): só soma
//   contas fixas     as lançadas para o mês e as que ainda vão vencer nele
//   parcelas         a parte de cada compra que cai no mês
//   cartão           o que já foi comprado e entra na fatura do mês
//   agendado         o que você marcou na corrente com data futura
// O cartão usa o mês em que a fatura vence, igual a Meses e ao Orçamento, e soma
// o mesmo valor que a fatura mostra. O vale fica de fora: ele não paga conta.
import * as R from './regras.js';
import * as M from './mes.js';
import * as E from './entradas.js';
import * as A from './analise.js';
const soma = xs => xs.reduce((a, x) => a + x.v, 0);
const VIZINHOS = [-3, -2, -1, 0, 1, 2]; // a fatura e o início do mês podem levar uma conta para outro mês

export function frente(st, mes, hoje) {
  const { cfg } = st, noMes = x => R.mesDoGasto(x, cfg) === mes, naFatura = k => noMes({ ac: 'cartao', comp: k });
  const doMes = st.tx.filter(x => !x.pre && (x.ac === 'corrente' ? x.t === 'd' : x.ac === 'cartao' && (x.t === 'd' || x.t === 'r')) && noMes(x));
  const gastos = doMes.filter(x => x.t === 'd'), ehF = x => !x.par && A.ehFixa(st, x);
  const parc = gastos.filter(x => x.par), cartao = doMes.filter(x => x.ac === 'cartao' && !x.par && !(x.t === 'd' && ehF(x))), agenda = gastos.filter(x => x.ac === 'corrente' && !x.par && !ehF(x));
  const contas = gastos.filter(ehF).map(x => ({ nome: x.desc, cat: x.cat, v: x.v }));

  const feitas = new Set(st.tx.filter(x => x.fix).map(x => `${x.fix}|${x.fixm}`));
  for (const f of cfg.fixas || []) if (f.ac !== 'vale') for (const i of VIZINHOS) {
    const m = R.somaMeses(mes, i); if (m < f.desde || feitas.has(`${f.id}|${m}`) || f.pulos?.includes(m)) continue;
    const d = M.venceEm(f, m);
    if (noMes({ d, ac: f.ac, comp: f.ac === 'cartao' && cfg.cartao ? R.faturaDe(d, cfg.cartao) : null })) contas.push({ nome: f.nome, cat: f.cat, v: f.v, varia: !!f.varia });
  }
  contas.sort((a, b) => b.v - a.v);

  const valorCartao = cartao.reduce((a, x) => a + (x.t === 'r' ? -x.v : x.v), 0);
  const antes = Object.entries(cfg.faturasIni || {}).reduce((a, [k, v]) => a + (naFatura(k) ? v : 0), 0);
  const deve = Object.entries(R.faturas(st)).reduce((a, [k, v]) => a + (naFatura(k) ? Math.max(0, v) : 0), 0);
  // O que já foi pago da fatura antes da hora e as correções feitas em Conferir.
  const acerto = deve - (soma(gastos.filter(x => x.ac === 'cartao' && (x.par || ehF(x)))) + valorCartao + antes);

  const recebidas = new Set(st.tx.filter(x => x.ent).map(x => `${x.ent}|${x.entm}`));
  let entra = soma(st.tx.filter(x => x.t === 'r' && x.ac === 'corrente' && R.mesFin(x.d, cfg) === mes));
  for (const e of cfg.entradas || []) if (e.ac === 'corrente') for (const i of VIZINHOS) {
    const m = R.somaMeses(mes, i);
    if (m >= e.desde && !recebidas.has(`${e.id}|${m}`) && !e.pulos?.includes(m) && R.mesFin(E.caiEm(e, m), cfg) === mes) entra += e.v;
  }
  const r = { mes, contas, fixas: soma(contas), parc: soma(parc), cartao: valorCartao, agenda: soma(agenda), antes, acerto, entra, ids: { parc: parc.map(x => x.id), cartao: cartao.map(x => x.id), agenda: agenda.map(x => x.id) } };
  r.total = r.fixas + r.parc + r.cartao + r.agenda + r.antes + r.acerto;
  return r;
}
export const meses = (st, hoje, n = 6) => Array.from({ length: n }, (_, i) => frente(st, R.somaMeses(R.mesFin(hoje, st.cfg), i + 1), hoje));
// Compras que pagaram a última parcela nesse mês: no seguinte, elas não pesam mais.
export const terminam = (st, mes) => st.tx.filter(x => x.t === 'd' && x.par && x.pn === x.pt && R.mesDoGasto(x, st.cfg) === mes);
