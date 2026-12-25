// Organizar o mês: contas fixas e orçamento. Funções puras, sem tela.
import * as R from './regras.js';
import { norm, cat } from './categorias.js';

// ---------- contas fixas ----------
// cfg.fixas: [{ id, nome, cat, ac, v, dia, varia?, desde: 'AAAA-MM', pulos?: ['AAAA-MM'] }]
//   visto: até que mês a diferença de preço já foi respondida
//   fora: meses em que o valor veio diferente só daquela vez
// Um lançamento que paga uma conta fixa leva fix (id) e fixm (o mês dela).
const fixas = st => st.cfg.fixas || [];
const chave = (id, m) => `${id}|${m}`;
const pagas = st => new Map(st.tx.filter(x => x.fix).map(x => [chave(x.fix, x.fixm), x]));
const pulada = (f, m) => !!f.pulos?.includes(m);
export const venceEm = (f, m) => R.diaNoMes(m, f.dia);

// Mesmo nome: todas as palavras do mais curto aparecem no outro
// ("Spotify" e "Spotify Brasil"), mas "Luz" não casa com "Luzia Modas".
export function mesmoNome(a, b) {
  const p = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
  let x = p(a), y = p(b);
  if (x.length > y.length) [x, y] = [y, x];
  return x.length > 0 && x.join('').length >= 2 && x.every(w => y.includes(w));
}

const PERTO = 7; // dias de diferença entre o vencimento e o lançamento
function proximos(st, f, m) {
  const d = venceEm(f, m), ids = new Set(fixas(st).map(y => y.id)), dist = x => Math.abs(R.diasEntre(d, x.d));
  return st.tx.filter(x => x.t === 'd' && !x.par && !ids.has(x.fix) && x.ac === f.ac && dist(x) <= PERTO).sort((a, b) => dist(a) - dist(b));
}

// Lançamentos que já pagam uma conta fixa (extrato, Apple Pay ou à mão).
// Só com o mesmo nome e um valor compatível; na dúvida, o app pergunta.
export function vincular(st, hoje) {
  const put = [], feitas = pagas(st), usados = new Set(), fim = R.mesKey(R.somaDias(hoje, PERTO));
  for (const f of fixas(st)) {
    const atual = R.mesKey(hoje);
    for (let m = f.desde < atual ? f.desde : atual; m <= fim; m = R.somaMeses(m, 1)) {
      if (feitas.has(chave(f.id, m)) || pulada(f, m)) continue;
      const x = proximos(st, f, m).find(y => !usados.has(y.id) && mesmoNome(f.nome, y.desc) && (f.varia || Math.abs(y.v - f.v) <= f.v / 4));
      if (x) { usados.add(x.id); put.push({ ...x, fix: f.id, fixm: m }); }
    }
  }
  return put;
}
// Um lançamento que parece ser essa conta, mas sem certeza.
export const candidata = (st, f, m) => proximos(st, f, m).find(x => x.v === f.v || mesmoNome(f.nome, x.desc)) || null;

// ---------- a conta mudou de preço ----------
// O cadastro é o que a agenda, o orçamento e os próximos meses usam. Se a conta veio com
// outro valor, só a pessoa sabe se é o preço novo ou uma multa: o app mostra e pergunta.
const MUDA = 100; // diferença a partir de R$ 1
const pagos = (st, f) => [...pagas(st).values()].filter(x => x.fix === f.id && !f.fora?.includes(x.fixm)).sort((a, b) => (a.fixm < b.fixm ? -1 : 1));
export function mudou(st, f) {
  const x = pagos(st, f).at(-1);
  return f.varia || !x || (f.visto && x.fixm <= f.visto) || Math.abs(x.v - f.v) < MUDA ? null : { f, x, m: x.fixm, v: x.v, dif: x.v - f.v };
}
export const mudaram = st => fixas(st).map(f => mudou(st, f)).filter(Boolean);
// As respostas. Devolvem a conta como deve ficar no cadastro.
export const usarPreco = (f, d) => ({ ...f, v: d.v, visto: d.m });
export const manterPreco = (f, d) => ({ ...f, visto: d.m, fora: [...(f.fora || []), d.m] });
export const variaSempre = (f, d) => ({ ...f, v: d.v, varia: true, visto: d.m });
// Valor trocado à mão no cadastro: o que já foi lançado não pede resposta de novo.
export function editada(st, f, n) {
  const u = n.v !== f.v && pagos(st, f).at(-1);
  return u ? { ...f, ...n, visto: u.fixm } : { ...f, ...n };
}
// As contas que mudaram de preço nos últimos meses: { f, v, antes, dif, m, falta }. m: desde quando. falta: sem resposta ainda.
export function reajustes(st, hoje, n = 3) {
  const atual = R.mesKey(hoje), out = [];
  for (const f of fixas(st)) {
    if (f.varia || f.ac === 'vale') continue;
    const xs = pagos(st, f), d = mudou(st, f), v = d ? d.v : f.v;
    const i = xs.findLastIndex(x => Math.abs(x.v - v) >= MUDA); if (i < 0) { if (d) out.push({ f, v, antes: f.v, dif: d.dif, m: xs[0].fixm, falta: true }); continue; }
    const m = xs[i + 1]?.fixm || R.somaMeses(xs[i].fixm, 1);
    if (m > R.somaMeses(atual, -n)) out.push({ f, v, antes: xs[i].v, dif: v - xs[i].v, m, falta: !!d });
  }
  return out.sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif));
}

// O que falta confirmar: atrasadas, de hoje e dos próximos dias.
export function pendentes(st, hoje, antes = 3) {
  const feitas = pagas(st), ate = R.somaDias(hoje, antes), out = [];
  for (const f of fixas(st)) for (let m = f.desde; venceEm(f, m) <= ate; m = R.somaMeses(m, 1)) {
    if (!feitas.has(chave(f.id, m)) && !pulada(f, m)) out.push({ f, m, vence: venceEm(f, m), dias: R.diasEntre(hoje, venceEm(f, m)) });
  }
  return out.sort((a, b) => (a.vence < b.vence ? -1 : a.vence > b.vence ? 1 : 0));
}

// Todas as contas num mês do calendário, pela ordem do vencimento.
export function fixasDoMes(st, m) {
  const feitas = pagas(st);
  return fixas(st).map(f => {
    const tx = feitas.get(chave(f.id, m)) || null;
    return { f, m, tx, vence: venceEm(f, m), estado: tx ? 'lancada' : pulada(f, m) ? 'pulada' : m < f.desde ? 'depois' : 'pendente' };
  }).sort((a, b) => a.f.dia - b.f.dia);
}

// Primeiro mês de uma conta nova: se o dia já passou, começa no mês que vem.
export const comecaEm = (dia, hoje) => {
  const m = R.mesKey(hoje);
  return R.diaNoMes(m, dia) < hoje ? R.somaMeses(m, 1) : m;
};

// Lançamento de uma conta fixa. Antes do vencimento vale hoje; depois, vale o vencimento.
export function lancarFixa(st, f, m, hoje, { v = f.v, d = null } = {}) {
  const vence = venceEm(f, m);
  return R.montarTx(st, { d: d || (vence < hoje ? vence : hoje), t: 'd', v, ac: f.ac, cat: f.cat, desc: f.nome, fix: f.id, fixm: m });
}

// Contas que parecem fixas no seu histórico: uma vez por mês, em dia e valor
// parecidos, por 3 meses seguidos ou mais.
export function sugerirFixas(st, hoje) {
  const g = new Map();
  for (const x of st.tx) if (x.t === 'd' && !x.par && x.ac !== 'vale' && !fixas(st).some(f => f.id === x.fix)) { const k = `${x.ac}|${norm(x.desc)}`; g.set(k, [...(g.get(k) || []), x]); }
  const out = [];
  for (const xs of g.values()) {
    xs.sort((a, b) => (a.d < b.d ? 1 : -1));
    const u = xs[0], meses = xs.map(x => R.mesKey(x.d));
    if (xs.length < 3 || new Set(meses).size !== xs.length || R.diasEntre(u.d, hoje) > 40) continue;
    const tres = xs.slice(0, 3);
    if (!tres.every((x, i) => meses[i] === R.somaMeses(meses[0], -i))) continue;
    const dias = tres.map(x => +x.d.slice(8)), vs = tres.map(x => x.v);
    if (Math.max(...dias) - Math.min(...dias) > 5 || Math.max(...vs) > Math.min(...vs) * 2) continue;
    if (fixas(st).some(f => mesmoNome(f.nome, u.desc)) || st.cfg.fixasNao?.includes(norm(u.desc))) continue;
    out.push({ nome: u.desc, cat: u.cat, ac: u.ac, v: u.v, dia: dias[0], varia: Math.max(...vs) !== Math.min(...vs) });
  }
  return out.sort((a, b) => b.v - a.v).slice(0, 5);
}

// O mesmo gasto lançado duas vezes: dia, valor e conta iguais, e o nome também
// (ou um dos dois ficou sem nome, só com o da categoria).
export function repetido(st, x) {
  if (x.t !== 'd') return null;
  const semNome = y => norm(y.desc) === norm(cat(y.cat)[1]);
  return st.tx.find(y => y.id !== x.id && y.t === 'd' && !y.pre && y.d === x.d && y.v === x.v && y.ac === x.ac
    && (mesmoNome(y.desc, x.desc) || (y.cat === x.cat && (semNome(y) || semNome(x))))) || null;
}

// ---------- orçamento ----------
// cfg.orc: { teto: centavos | null, cats: { categoria: centavos } }
export const ALERTA = 80; // % do limite
export const pct = (v, lim) => Math.floor(v / lim * 100);

// Contas fixas ainda não lançadas que vão pesar nesse mês.
export function reservado(st, mes) {
  const feitas = pagas(st);
  let s = 0;
  for (const f of fixas(st)) for (let i = -3; i <= 1; i++) {
    const m = R.somaMeses(mes, i);
    if (m < f.desde || feitas.has(chave(f.id, m)) || pulada(f, m)) continue;
    const d = venceEm(f, m), x = { d, ac: f.ac, comp: f.ac === 'cartao' && st.cfg.cartao ? R.faturaDe(d, st.cfg.cartao) : undefined };
    if (R.mesDoGasto(x, st.cfg) === mes) s += f.v;
  }
  return s;
}

// mes: outro mês, para ver o que o cartão já comprometeu dos próximos.
export function orcamento(st, hoje, mes = R.mesFin(hoje, st.cfg)) {
  const { de, ate } = R.periodo(mes, st.cfg), o = st.cfg.orc || {};
  const g = R.gastosPorCategoria(st, mes), gasto = Object.values(g).reduce((a, b) => a + b, 0), teto = o.teto || null;
  const total = R.diasEntre(de, ate) + 1, dia = Math.max(0, Math.min(total, R.diasEntre(de, hoje) + 1)), restam = Math.min(total, total - dia + 1), futuro = de > hoje;
  const res = reservado(st, mes), livre = teto ? teto - gasto - res : null;
  return {
    mes, futuro, de, ate, gasto, teto, reservado: res, livre, dia, restam, marca: dia / total * 100,
    ideal: teto ? Math.round(teto * dia / total) : null, porDia: teto ? Math.floor(Math.max(0, livre) / restam) : null,
    cats: Object.entries(o.cats || {}).map(([k, lim]) => ({ k, lim, v: g[k] || 0, pct: pct(g[k] || 0, lim) })).sort((a, b) => b.v / b.lim - a.v / a.lim),
  };
}

// Limites que os lançamentos novos acabaram de cruzar (80% ou 100%).
// k é a categoria, ou null para o teto do mês. mes só vem quando não é o atual:
// a compra no cartão pesa no mês em que a fatura vence.
export function cruzados(st, novos, hoje) {
  const atual = R.mesFin(hoje, st.cfg), gs = novos.filter(x => x.t === 'd'), out = [];
  for (const mes of [...new Set(gs.map(x => R.mesDoGasto(x, st.cfg)))].filter(m => m >= atual).sort()) {
    for (const c of cruzadosNo(st, gs, hoje, mes)) out.push(mes === atual ? c : { ...c, mes });
  }
  return out;
}
function cruzadosNo(st, novos, hoje, mes) {
  const o = orcamento(st, hoje, mes), out = [];
  const xs = novos.filter(x => R.mesDoGasto(x, st.cfg) === mes);
  const ver = (k, v, lim, add) => {
    if (!add || !lim) return;
    if (v > lim && v - add <= lim) out.push({ k, passou: v - lim });
    else if (v <= lim && pct(v, lim) >= ALERTA && pct(v - add, lim) < ALERTA) out.push({ k, pct: pct(v, lim) });
  };
  const soma = ys => ys.reduce((a, x) => a + x.v, 0);
  for (const c of o.cats) ver(c.k, c.v, c.lim, soma(xs.filter(x => x.cat === c.k)));
  ver(null, o.gasto, o.teto, soma(xs));
  return out;
}

// Média mensal dos últimos 3 meses com gastos, para ajudar a escolher um limite.
export function media(st, mes, k = null) {
  const vs = [1, 2, 3].map(i => R.gastosPorCategoria(st, R.somaMeses(mes, -i))).filter(g => Object.keys(g).length);
  if (!vs.length) return null;
  return Math.round(vs.reduce((a, g) => a + (k ? g[k] || 0 : Object.values(g).reduce((x, y) => x + y, 0)), 0) / vs.length);
}
