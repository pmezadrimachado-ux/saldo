// Dinheiro que entra todo mês: salário, adiantamento, recarga do vale.
// Funções puras, sem tela.
// cfg.entradas: [{ id, nome, cat, ac, v, varia?, regra, dia, desde: 'AAAA-MM', pulos?: ['AAAA-MM'] }]
//   regra = 'dia'    no dia marcado, mesmo em fim de semana
//           'antes'  no dia marcado ou no dia útil anterior
//           'ultimo' último dia útil do mês
//           'quinto' quinto dia útil do mês
// O lançamento que confirma uma entrada leva ent (id) e entm (o mês dela).
import * as R from './regras.js';
import { mesmoNome } from './mes.js';

export const REGRAS = ['dia', 'antes', 'ultimo', 'quinto'];

// ---------- dias úteis ----------
function pascoa(a) { // domingo de Páscoa (cálculo gregoriano)
  const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
  const i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11));
  const j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j, m = 3 + Math.floor((l + 40) / 44);
  return `${a}-${String(m).padStart(2, '0')}-${String(l + 28 - 31 * Math.floor(m / 4)).padStart(2, '0')}`;
}
const FIXOS = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
const guarda = {};
// Feriados nacionais e os dias em que os bancos não funcionam (Carnaval e Corpus Christi).
export function feriados(a) {
  if (guarda[a]) return guarda[a];
  const p = pascoa(a);
  return (guarda[a] = new Set([...FIXOS.map(d => `${a}-${d}`), ...[-48, -47, -2, 60].map(n => R.somaDias(p, n))]));
}
export function ehUtil(d) {
  const s = new Date(d + 'T12:00').getDay();
  return s !== 0 && s !== 6 && !feriados(+d.slice(0, 4)).has(d);
}
const utilAte = d => { while (!ehUtil(d)) d = R.somaDias(d, -1); return d; };

export function caiEm(e, m) {
  if (e.regra === 'ultimo') return utilAte(R.diaNoMes(m, 31));
  if (e.regra === 'quinto') { let d = m + '-01', n = 0; for (;;) { if (ehUtil(d) && ++n === 5) return d; d = R.somaDias(d, 1); } }
  const d = R.diaNoMes(m, e.dia);
  return e.regra === 'antes' ? utilAte(d) : d;
}

// ---------- o que falta receber ----------
const todas = st => st.cfg.entradas || [];
const chave = (id, m) => `${id}|${m}`;
const recebidas = st => new Map(st.tx.filter(x => x.ent).map(x => [chave(x.ent, x.entm), x]));
const pulada = (e, m) => !!e.pulos?.includes(m);

// Primeiro mês de uma entrada nova: se o dia já passou, começa no mês que vem.
export const comecaEm = (e, hoje) => { const m = R.mesKey(hoje); return caiEm(e, m) < hoje ? R.somaMeses(m, 1) : m; };

const PERTO = 7;
function proximas(st, e, m) {
  const d = caiEm(e, m), ids = new Set(todas(st).map(y => y.id)), dist = x => Math.abs(R.diasEntre(d, x.d));
  return st.tx.filter(x => x.t === 'r' && !ids.has(x.ent) && x.ac === e.ac && dist(x) <= PERTO).sort((a, b) => dist(a) - dist(b));
}
const daqui = (e, x) => mesmoNome(e.nome, x.desc) || (x.cat === e.cat && !['extra', 'reembolso', 'pix'].includes(e.cat));
// Lançamentos que já são uma entrada esperada (à mão ou pelo extrato).
export function vincular(st, hoje) {
  const put = [], feitas = recebidas(st), usados = new Set(), atual = R.mesKey(hoje), fim = R.mesKey(R.somaDias(hoje, 31));
  for (const e of todas(st)) for (let m = e.desde < atual ? e.desde : atual; m <= fim; m = R.somaMeses(m, 1)) {
    if (feitas.has(chave(e.id, m)) || pulada(e, m)) continue;
    const x = proximas(st, e, m).find(y => !usados.has(y.id) && daqui(e, y) && (e.varia || Math.abs(y.v - e.v) <= e.v / 4));
    if (x) { usados.add(x.id); put.push({ ...x, ent: e.id, entm: m }); }
  }
  return put;
}
export const candidata = (st, e, m) => proximas(st, e, m).find(x => x.v === e.v || daqui(e, x)) || null;

// Entradas sem confirmação até o dia "ate".
export function esperadas(st, ate) {
  const feitas = recebidas(st), out = [];
  for (const e of todas(st)) for (let m = e.desde; caiEm(e, m) <= ate; m = R.somaMeses(m, 1)) {
    if (!feitas.has(chave(e.id, m)) && !pulada(e, m)) out.push({ e, m, d: caiEm(e, m) });
  }
  return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}
// O que já pede um toque: as atrasadas, a de hoje e a de amanhã.
export const pendentes = (st, hoje, antes = 1) => esperadas(st, R.somaDias(hoje, antes)).map(p => ({ ...p, dias: R.diasEntre(hoje, p.d) }));

export function doMes(st, m) {
  const feitas = recebidas(st);
  return todas(st).map(e => {
    const tx = feitas.get(chave(e.id, m)) || null;
    return { e, m, tx, d: caiEm(e, m), estado: tx ? 'recebida' : pulada(e, m) ? 'pulada' : m < e.desde ? 'depois' : 'pendente' };
  }).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}

// Antes do dia vale hoje; depois, vale o dia em que era para cair.
export function receber(st, e, m, hoje, { v = e.v, d = null } = {}) {
  const c = caiEm(e, m);
  return R.montarTx(st, { d: d || (c < hoje ? c : hoje), t: 'r', v, ac: e.ac, cat: e.cat, desc: e.nome, ent: e.id, entm: m });
}

export const valida = e => !!e && typeof e === 'object' && /^[\w-]{1,40}$/.test(e.id) && typeof e.nome === 'string' && /^[\w-]{1,40}$/.test(e.cat)
  && ['corrente', 'vale'].includes(e.ac) && Number.isInteger(e.v) && e.v > 0 && REGRAS.includes(e.regra) && Number.isInteger(e.dia) && e.dia >= 1 && e.dia <= 31
  && /^\d{4}-\d{2}$/.test(e.desde) && (e.pulos === undefined || (Array.isArray(e.pulos) && e.pulos.every(m => /^\d{4}-\d{2}$/.test(m))));
