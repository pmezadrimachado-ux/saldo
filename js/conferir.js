// Conferir com o banco: compara o que o banco mostra com o que o Saldo tem e
// procura os lançamentos que explicam a diferença. Funções puras, sem tela.
//
// Alvo: 'corrente' ou o mês de uma fatura ('AAAA-MM').
// Tudo é medido pelo dinheiro que SAIU: falta > 0 quer dizer que, no banco,
// saiu mais do que está no Saldo (conta com menos, ou fatura maior).
import * as R from './regras.js';
import * as M from './mes.js';
import * as E from './entradas.js';
import * as A from './analise.js';

const JANELA = 45, PERTO = 5;
const ehFat = alvo => alvo !== 'corrente';

// Quanto um lançamento tira da conta (ou soma na fatura). null = não é desse alvo.
export function peso(x, alvo) {
  if (x.pre) return null;
  if (ehFat(alvo)) {
    if (x.comp !== alvo) return null;
    if (x.t === 't') return x.para === 'cartao' ? -x.v : null;
    return x.ac !== 'cartao' ? null : x.t === 'r' ? -x.v : x.v;
  }
  if (x.t === 't') return x.de === 'corrente' ? x.v : x.para === 'corrente' ? -x.v : null;
  return x.ac !== 'corrente' ? null : x.t === 'd' ? x.v : -x.v;
}
// O que o Saldo tem: até hoje e, na fatura, também com o que já está marcado para os próximos dias.
export function noSaldo(st, alvo, hoje) {
  if (!ehFat(alvo)) { const v = R.saldos(st, hoje).corrente; return { v, tudo: v }; }
  return { v: R.faturas(st, hoje)[alvo] || 0, tudo: R.faturas(st)[alvo] || 0 };
}
// As faturas que dá para conferir: as fechadas sem pagamento e a aberta.
export function faturasPara(st, hoje) {
  if (!st.cfg.cartao) return [];
  const s = R.situacaoCartao(st, hoje);
  return [...s.pagar.map(p => p.key), s.aberta];
}
// O banco pode já somar as parcelas do mês; o Saldo só as conta no dia. Vale a comparação mais próxima.
export function comparar(st, alvo, banco, hoje) {
  const s = noSaldo(st, alvo, hoje), ref = Math.abs(banco - s.tudo) < Math.abs(banco - s.v) ? s.tudo : s.v;
  return { ref, comAgendado: ref !== s.v, falta: ehFat(alvo) ? banco - ref : ref - banco };
}

// ---------- registro ----------
const antesDe = (st, alvo, d) => noSaldo(st, alvo, R.somaDias(d, -1)).v;
export const registro = (st, alvo) => (ehFat(alvo) ? st.cfg.conf?.fat?.[alvo] : st.cfg.conf?.corrente) || null;
// Guarda o dia, o valor do banco e quanto havia até a véspera: se isso mudar depois, a conferência não vale mais.
export function marcar(st, alvo, banco, hoje) {
  const r = { d: hoje, v: banco, a: antesDe(st, alvo, hoje) }, c = { ...(st.cfg.conf || {}) };
  if (ehFat(alvo)) c.fat = Object.fromEntries(Object.entries({ ...c.fat, [alvo]: r }).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 4));
  else c.corrente = r;
  return c;
}
export function situacao(st, alvo) {
  const r = registro(st, alvo); return r ? { ...r, vale: antesDe(st, alvo, r.d) === r.a } : null;
}
const obj = o => !!o && typeof o === 'object' && !Array.isArray(o), dia = /^\d{4}-\d{2}-\d{2}$/;
const regOk = r => obj(r) && dia.test(r.d) && Number.isInteger(r.v) && Number.isInteger(r.a);
export const valida = c => obj(c) && (c.corrente === undefined || regOk(c.corrente))
  && (c.fat === undefined || (obj(c.fat) && Object.entries(c.fat).every(([k, r]) => /^\d{4}-\d{2}$/.test(k) && regOk(r))));

// ---------- suspeitos ----------
// Valores a um erro de digitação de distância: dois dígitos vizinhos trocados, um zero a mais ou a menos.
export function digitacao(v) {
  const s = String(v), out = new Set([v * 10]);
  if (v % 10 === 0) out.add(v / 10);
  for (let i = 0; i < s.length - 1; i++) if (s[i] !== s[i + 1] && !(i === 0 && s[1] === '0')) out.add(+(s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2)));
  return [...out].filter(n => n > 0);
}
// Lançamentos do alvo no período em que o erro pode estar: desde a última conferência que ainda vale.
export function periodo(st, alvo, hoje) {
  const c = situacao(st, alvo), de = c?.vale ? c.d : ehFat(alvo) ? '' : R.somaDias(hoje, -JANELA);
  return { de, desde: c?.vale ? c.d : null, xs: R.ordenar(st.tx.filter(x => peso(x, alvo) !== null && x.d >= de && (ehFat(alvo) || x.d <= hoje))) };
}
// Devolve [{ k, x? | f?, m? | e?, m? | fat?, ... , certo }], do mais provável para o menos.
// certo: corrigir só esse item fecha a conta exata.
export function suspeitos(st, alvo, falta, hoje, max = 4) {
  if (!falta) return [];
  const fat = ehFat(alvo), ac = fat ? 'cartao' : 'corrente', { xs } = periodo(st, alvo, hoje), out = [], usado = new Set();
  const poe = (k, nota, o, certo = true) => { const id = o.x?.id || k + (o.f?.id || o.e?.id || o.fat || '') + (o.m || ''); if (!usado.has(id)) { usado.add(id); out.push({ k, nota, certo, ...o }); } };
  const p = x => peso(x, alvo), aberta = fat ? R.faturaDe(hoje, st.cfg.cartao) : null;

  // Pendências que o app já conhece. As vencidas aparecem mesmo sem fechar a conta sozinhas.
  if (!fat || alvo === aberta) for (const { f, m, dias } of M.pendentes(st, hoje)) {
    if (f.ac !== ac || falta < 0 || (fat && R.faturaDe(M.venceEm(f, m), st.cfg.cartao) !== alvo)) continue;
    const certo = f.v === falta, quase = f.varia && Math.abs(f.v - falta) <= f.v * .3;
    if (certo || quase || (dias <= 0 && f.v <= falta)) poe('fixa', certo ? 100 : quase ? 90 : 40, { f, m, dias }, certo);
  }
  if (!fat) {
    if (falta < 0) for (const { e, m, dias } of E.pendentes(st, hoje)) {
      const certo = e.v === -falta, quase = e.varia && Math.abs(e.v + falta) <= e.v * .3;
      if (certo || quase || (dias <= 0 && e.v <= -falta)) poe('entrada', certo ? 100 : quase ? 90 : 40, { e, m, dias }, certo);
    }
    if (falta > 0 && st.cfg.cartao) for (const f of R.situacaoCartao(st, hoje).pagar) if (f.total === falta) poe('pagar', 98, { fat: f.key, v: f.total });
  }

  // Está no Saldo e, tirando, a conta fecha.
  for (const x of xs) {
    if (p(x) !== -falta) continue;
    const par = x.t === 'd' && xs.find(y => y !== x && y.t === 'd' && y.v === x.v && !y.par && !x.par && Math.abs(R.diasEntre(x.d, y.d)) <= 3 && M.mesmoNome(x.desc, y.desc));
    if (par) { if (!usado.has(par.id)) poe('dobro', 95, { x, par }); continue; }
    if (x.t === 'a') { poe('ajuste', 88, { x }); continue; }
    if (fat && x.t === 'd' && !x.par && alvo === R.faturaDe(x.d, st.cfg.cartao) && R.diasEntre(x.d, R.fechamentoDe(alvo, st.cfg.cartao)) <= PERTO) { poe('virada', 85, { x, para: R.somaMeses(alvo, 1) }); continue; }
    poe(x.t === 'r' ? 'naocaiu' : 'naosaiu', 80 - Math.min(20, Math.abs(R.diasEntre(x.d, hoje))) / 2, { x });
  }

  // Existe no Saldo em outro lugar e, vindo para cá, a conta fecha.
  const lim = R.somaDias(hoje, -JANELA);
  for (const x of st.tx) {
    if (x.pre || x.v !== Math.abs(falta) || x.par) continue;
    if (!fat && x.d > hoje && x.d <= R.somaDias(hoje, 7) && p(x) === falta) { poe('agendado', 92, { x }); continue; }
    if (falta < 0 || x.t !== 'd' || x.d < lim || x.d > hoje) continue;
    if (fat && x.ac === 'cartao' && [1, -1].some(n => x.comp === R.somaMeses(alvo, n))) {
      const f = R.fechamentoDe(x.comp > alvo ? alvo : x.comp, st.cfg.cartao);
      if (Math.abs(R.diasEntre(x.d, f)) <= PERTO) poe('virada', 85, { x, para: alvo });
    } else if (x.ac !== ac) poe('outra', 60, { x });
  }

  // O lançamento é desse alvo, mas com o valor errado.
  for (const x of xs) {
    if (x.t === 'a' || x.par || usado.has(x.id)) continue;
    const s = Math.sign(p(x)), certo = x.v + falta * s; // o valor que fecharia a conta
    if (certo <= 0) continue;
    if (fat && x.t === 'd' && falta < 0) { let n = 0; for (let i = 2; i <= 12; i++) { const q = x.v / i; if (x.v >= 3000 && Math.abs(certo - q) < 1 + i / 100) { n = i; break; } } if (n) { poe('parcela', 75, { x, n, certoV: certo }); continue; } }
    if (digitacao(x.v).includes(certo)) poe('digito', 55, { x, certoV: certo });
  }
  if (falta > 0 && !fat) { const ds = A.esquecidos(st, hoje); if (ds.length) poe('vazios', 50, { ds }, false); }
  out.sort((a, b) => b.nota - a.nota || ((b.x?.d || '') > (a.x?.d || '') ? 1 : -1));
  const conta = {}; // no máximo 2 do mesmo motivo
  return out.filter(o => (conta[o.k] = (conta[o.k] || 0) + 1) <= 2).slice(0, max);
}

// Quanto já está comprometido nas faturas depois da aberta: parcelas e compras agendadas.
export function proximasFaturas(st, hoje) {
  if (!st.cfg.cartao) return [];
  const ab = R.faturaDe(hoje, st.cfg.cartao), fs = R.faturas(st);
  return Object.keys(fs).filter(k => k > ab && fs[k] > 0).sort().map(k => ({ key: k, v: fs[k] }));
}
// Parte de uma fatura que é parcela.
export const parcelasDa = (st, alvo) => st.tx.reduce((a, x) => (x.par && x.comp === alvo ? { v: a.v + x.v, n: a.n + 1 } : a), { v: 0, n: 0 });
