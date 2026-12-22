// Entender o dinheiro: as contas por trás do Início e dos Relatórios.
// Funções puras, sem tela. Dois jeitos de contar uma compra no cartão:
//   dia a dia   no dia em que você comprou (mostra o hábito)
//   mês a mês   no mês em que a fatura vence (mostra o dinheiro, igual ao orçamento)
import * as R from './regras.js';
import * as M from './mes.js';
import * as E from './entradas.js';
import { norm } from './categorias.js';

// Mediana: o mês do meio. Uma compra rara (passagem, celular) não muda o seu normal.
const mediana = vs => { const s = [...vs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const soma = (xs, f = x => x.v) => xs.reduce((a, x) => a + f(x), 0);
export const contasDeGasto = st => ['corrente', st.cfg.cartao && 'cartao', st.cfg.vale && 'vale'].filter(Boolean);

// Conta fixa: a que foi lançada como fixa ou a que tem o nome de uma cadastrada
// (os meses de antes do cadastro não têm a marca).
export const ehFixa = (st, x) => !!x.fix || (st.cfg.fixas || []).some(f => f.ac === x.ac && M.mesmoNome(f.nome, x.desc));

// Gastos do dia a dia num período, pela data da compra e sem contas fixas.
export function gastosDia(st, de, ate, contas = null) {
  const xs = st.tx.filter(x => x.t === 'd' && x.d >= de && x.d <= ate && (!contas || contas.includes(x.ac)) && !ehFixa(st, x));
  if (!st.tx.some(R.ehEstorno)) return xs;
  const volta = R.estornado(st); // compra estornada deixa de contar no dia em que foi feita
  return xs.map(x => (volta[x.id] ? { ...x, v: x.v - volta[x.id] } : x)).filter(x => x.v > 0);
}

// ---------- o seu normal ----------
// Um mês só serve de comparação se a conta tem registro desde o começo dele.
// O extrato importado só traz a corrente: antes do app, o cartão está vazio.
function completa(st, k, m) {
  const de = R.periodo(m, st.cfg).de;
  if (st.cfg.criado <= R.somaDias(de, 2)) return true;
  const ds = st.tx.filter(x => x.pre && (x.ac === k || (k === 'corrente' && (x.de === k || x.para === k)))).map(x => x.d).sort();
  return !!ds.length && ds[0] <= R.somaDias(de, 5);
}

// Meses e contas que dá para comparar com o mês atual, ou null.
// entra: o mês em que as contas que ficaram de fora passam a contar.
export function base(st, hoje, n = 3) {
  const mes = R.mesFin(hoje, st.cfg), usadas = contasDeGasto(st), ant = Array.from({ length: n }, (_, i) => R.somaMeses(mes, -1 - i));
  const contas = usadas.filter(k => completa(st, k, ant[0]));
  if (!contas.length) return null;
  const meses = [];
  for (const m of ant) { if (!contas.every(k => completa(st, k, m))) break; meses.push(m); }
  const fora = usadas.filter(k => !contas.includes(k));
  const ini = R.mesFin(st.cfg.criado, st.cfg), cheio = st.cfg.criado <= R.somaDias(R.periodo(ini, st.cfg).de, 2) ? ini : R.somaMeses(ini, 1);
  return { mes, meses, contas, fora, entra: fora.length ? R.somaMeses(cheio, 1) : null };
}

// ---------- quanto ainda vou gastar ----------
// Média ponderada do que você gastou, do dia de amanhã até o fim do mês:
// a média dos últimos 3 meses, o último mês de novo (mais recente, pesa mais)
// e o mesmo mês do ano passado. Sem o ano passado, os outros dois dividem o peso.
export const PESOS = { media: .5, ultimo: .3, ano: .2 };
const acum = (xs, ini, len) => { const v = Array(len).fill(0); for (const x of xs) v[R.diasEntre(ini, x.d)] += x.v; for (let i = 1; i < len; i++) v[i] += v[i - 1]; return v; };
const doMes = (st, m, contas) => { const p = R.periodo(m, st.cfg); return acum(gastosDia(st, p.de, p.ate, contas), p.de, R.diasEntre(p.de, p.ate) + 1); };

export function previsao(st, hoje, contas = null) {
  const b = base(st, hoje); if (!b) return null;
  const cs = contas ? b.contas.filter(k => contas.includes(k)) : b.contas, { de, ate } = R.periodo(b.mes, st.cfg);
  const total = R.diasEntre(de, ate) + 1, dia = R.diasEntre(de, hoje) + 1, ano = R.somaMeses(b.mes, -12);
  // do dia de hoje até o dia i, em cada mês; o último dia do mês é sempre o fim, tenha ele 28 ou 31
  const resto = m => { const c = doMes(st, m, cs), at = i => c[i >= total - 1 ? c.length - 1 : Math.min(i, c.length - 1)]; return Array.from({ length: total - dia }, (_, k) => at(dia + k) - c[Math.min(dia - 1, c.length - 1)]); };
  const rs = b.meses.map(resto), media = Array.from({ length: total - dia }, (_, k) => rs.reduce((a, r) => a + r[k], 0) / rs.length);
  const partes = [{ k: 'media', meses: b.meses, c: media }, { k: 'ultimo', meses: [b.meses[0]], c: rs[0] }];
  if (b.contas.every(k => completa(st, k, ano))) partes.push({ k: 'ano', meses: [ano], c: resto(ano) });
  const soma1 = soma(partes, p => PESOS[p.k]);
  // o que já está agendado é o mínimo: não soma duas vezes com a média
  const ag = acum(gastosDia(st, R.somaDias(hoje, 1), ate, cs), R.somaDias(hoje, 1), Math.max(1, total - dia));
  const curva = media.map((_, k) => Math.max(ag[k], Math.round(soma(partes, p => PESOS[p.k] * p.c[k]) / soma1)));
  return { ate, ano, curva, resto: curva.at(-1) || 0, agendado: total > dia ? ag.at(-1) : 0, partes: partes.map(p => ({ k: p.k, meses: p.meses, peso: PESOS[p.k] / soma1, v: Math.round(p.c.at(-1) || 0) })) };
}

// Com quanto você termina o mês: o saldo de hoje, menos o que ainda deve sair, mais o que deve entrar.
// Em reais inteiros, para a conta na tela fechar.
export function fimDoMes(st, hoje) {
  const mes = R.mesFin(hoje, st.cfg), { ate } = R.periodo(mes, st.cfg), int = v => Math.round(v / 100) * 100, p = previsao(st, hoje, ['corrente', 'cartao']);
  const saldo = R.saldoLivre(st, hoje), feitas = new Set(st.tx.filter(x => x.fix).map(x => `${x.fix}|${x.fixm}`)); let contas = 0;
  for (const f of st.cfg.fixas || []) if (f.ac !== 'vale') for (let m = f.desde; m <= R.mesKey(ate); m = R.somaMeses(m, 1)) if (M.venceEm(f, m) <= ate && !feitas.has(`${f.id}|${m}`) && !f.pulos?.includes(m)) contas += f.v;
  const entra = soma(E.esperadas(st, ate).filter(x => x.e.ac === 'corrente' && x.d >= R.somaDias(hoje, -7)), x => x.e.v);
  const o = { mes, ate, prev: p, saldo: int(saldo), gastos: p ? int(Math.max(0, p.resto - p.agendado)) : 0, contas: int(contas), entra: int(entra), agendado: int(R.saldoLivre(st, ate) - saldo) };
  return { ...o, fim: o.saldo - o.gastos - o.contas + o.entra + o.agendado };
}

// Quanto você já gastou no mês, dia por dia, contra a mediana dos meses da base.
export function ritmo(st, hoje) {
  const mes = R.mesFin(hoje, st.cfg), b = base(st, hoje), { de, ate } = R.periodo(mes, st.cfg);
  const total = R.diasEntre(de, ate) + 1, dia = R.diasEntre(de, hoje) + 1, contas = b?.contas || contasDeGasto(st);
  const xs = gastosDia(st, de, hoje, contas), atual = acum(xs, de, dia);
  const o = { mes, de, ate, total, dia, atual, gasto: atual[dia - 1], base: b, normal: null, geral: soma(gastosDia(st, de, hoje)) };
  if (!b) return o;
  const curvas = b.meses.map(m => doMes(st, m, contas));
  o.normal = Array.from({ length: total }, (_, i) => Math.round(mediana(curvas.map(c => c[i === total - 1 ? c.length - 1 : Math.min(i, c.length - 1)]))));
  o.dif = o.gasto - o.normal[dia - 1];
  o.dentro = Math.abs(o.dif) <= Math.max(3000, o.normal[dia - 1] * .05); // diferença pequena não é notícia
  o.previsao = previsao(st, hoje);
  o.prev = [...atual, ...o.previsao.curva.map(v => o.gasto + v)]; // até hoje, o que foi; depois, a previsão
  o.fecha = o.prev.at(-1);
  return o;
}

// O que fez a diferença: cada categoria até o mesmo dia dos outros meses.
export function mudancas(st, hoje) {
  const b = base(st, hoje); if (!b) return null;
  const { de } = R.periodo(b.mes, st.cfg), idx = R.diasEntre(de, hoje), g = {};
  const pega = k => g[k] || (g[k] = { k, v: 0, n: 0, m: {}, lojas: {} });
  for (const x of gastosDia(st, de, hoje, b.contas)) { const c = pega(x.cat); c.v += x.v; c.n++; c.lojas[x.desc] = (c.lojas[x.desc] || 0) + 1; }
  for (const m of b.meses) {
    const p = R.periodo(m, st.cfg), corte = R.somaDias(p.de, idx);
    for (const x of gastosDia(st, p.de, corte < p.ate ? corte : p.ate, b.contas)) { const c = pega(x.cat), a = c.m[m] || (c.m[m] = [0, 0]); a[0] += x.v; a[1]++; }
  }
  return Object.values(g).map(c => {
    const pm = i => mediana(b.meses.map(m => c.m[m]?.[i] || 0)), normal = Math.round(pm(0)), nn = pm(1), dif = c.v - normal, loja = Object.entries(c.lojas).sort((a, z) => z[1] - a[1])[0];
    return { k: c.k, v: c.v, n: c.n, normal, nNormal: nn, dif, loja: loja && loja[1] > 1 ? loja[0] : null, notavel: Math.abs(dif) >= Math.max(3000, normal * .15) };
  }).sort((a, z) => Math.abs(z.dif) - Math.abs(a.dif));
}

// ---------- últimos dias ----------
export function semana(st, hoje, n = 7) {
  const dias = Array.from({ length: n }, (_, i) => {
    const d = R.somaDias(hoje, i - n + 1), xs = gastosDia(st, d, d);
    return { d, v: soma(xs), n: xs.length, vazio: !st.tx.some(x => x.d === d) };
  });
  const a0 = R.somaDias(hoje, 1 - 2 * n), comp = st.cfg.criado <= a0;
  return { dias, total: soma(dias), antes: comp ? soma(gastosDia(st, a0, R.somaDias(hoje, -n))) : null };
}
// Ontem ou anteontem sem nenhum lançamento: pode ser esquecimento.
export function diaEsquecido(st, hoje) {
  for (const i of [-1, -2]) { const d = R.somaDias(hoje, i); if (d > st.cfg.criado && !st.tx.some(x => x.d === d && !(x.pn > 1)) && !(st.cfg.semGasto || []).includes(d)) return d; }
  return null;
}

// ---------- o que vem pela frente ----------
// Quando cada conta sai da corrente nos próximos dias e quanto fica depois dela.
// O que você agendou entra também, inclusive dinheiro a receber (v negativo).
export function proximas(st, hoje, dias = 30) {
  const fim = R.somaDias(hoje, dias), out = [], cart = st.cfg.cartao;
  if (cart) for (const [k, v] of Object.entries(R.faturas(st))) if (v > 0) {
    const d = R.vencimentoDe(k, cart); if (d <= fim) out.push({ tipo: 'fatura', key: k, d, v, aberta: k >= R.faturaDe(hoje, cart) });
  }
  const feitas = new Set(st.tx.filter(x => x.fix).map(x => `${x.fix}|${x.fixm}`));
  for (const f of st.cfg.fixas || []) for (let m = f.desde; m <= R.mesKey(fim); m = R.somaMeses(m, 1)) {
    if (f.ac === 'vale' || feitas.has(`${f.id}|${m}`) || f.pulos?.includes(m)) continue;
    const v = M.venceEm(f, m), d = f.ac === 'cartao' && cart ? R.vencimentoDe(R.faturaDe(v, cart), cart) : v;
    if (d <= fim) out.push({ tipo: 'fixa', f, m, d, v: f.v, cartao: f.ac === 'cartao' });
  }
  for (const x of st.tx) if (x.d > hoje && x.d <= fim && !x.pre) {
    const v = x.t === 't' ? (x.de === 'corrente' ? x.v : x.para === 'corrente' ? -x.v : 0) : x.ac !== 'corrente' ? 0 : x.t === 'd' ? x.v : -x.v;
    if (v) out.push({ tipo: 'agendado', tx: x, d: x.d, v });
  }
  // Entrada esperada e não confirmada: conta até uma semana depois do dia.
  for (const { e, m, d } of E.esperadas(st, fim)) if (e.ac === 'corrente' && d >= R.somaDias(hoje, -7)) out.push({ tipo: 'entrada', e, m, d, v: -e.v });
  out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.v < 0 ? 0 : 1) - (b.v < 0 ? 0 : 1))); // no mesmo dia, o que entra vem antes
  const corrente = R.saldos(st, hoje).corrente; let fica = corrente;
  for (const x of out) { fica -= x.v; x.fica = fica; }
  const pior = out.reduce((a, x) => (x.fica < (a ? a.fica : 0) ? x : a), null); // o dia em que mais falta
  return { corrente, itens: out, fica, fim, total: soma(out), entra: -soma(out.filter(x => x.v < 0)), sai: soma(out.filter(x => x.v > 0)), pior };
}

// ---------- mês a mês ----------
// Fatura que você pagou (ou devia) de antes do Saldo: sem ela, os meses antigos
// parecem mais baratos do que foram. Não há como saber as compras de dentro.
export function cartaoSemDetalhe(st, mes) {
  if (!st.cfg.cartao) return 0;
  const pagas = soma(st.tx.filter(x => x.t === 't' && x.pre && x.para === 'cartao' && R.mesFin(x.d, st.cfg) === mes));
  return pagas + Object.entries(st.cfg.faturasIni || {}).reduce((a, [k, v]) => a + (R.mesFin(R.vencimentoDe(k, st.cfg.cartao), st.cfg) === mes ? v : 0), 0);
}
export function fechamento(st, mes) {
  const r = R.resumoMes(st, mes), sd = cartaoSemDetalhe(st, mes), saiu = r.saiu + sd;
  return { mes, entrou: r.entrou, saiu, sobrou: r.entrou - saiu, reserva: r.reserva, semDetalhe: sd };
}
// Os n meses até "ate". A média só usa meses que já fecharam e que têm dados.
export function evolucao(st, ate, hoje, n = 6) {
  const atual = R.mesFin(hoje, st.cfg), prim = st.tx.map(x => x.d).sort()[0], pm = prim && R.mesFin(prim, st.cfg);
  const cheio = m => m < atual && pm && (m > pm || prim <= R.somaDias(R.periodo(m, st.cfg).de, 5));
  const meses = Array.from({ length: n }, (_, i) => R.somaMeses(ate, i - n + 1)).filter(m => pm && m >= pm).map(m => ({ ...fechamento(st, m), cheio: cheio(m) }));
  const cs = meses.filter(m => m.cheio);
  return { meses, media: cs.length >= 2 ? Math.round(soma(cs, m => m.saiu) / cs.length) : null, base: cs.length };
}
// Categorias ou lojas do mês, com a média de cada uma nos outros meses fechados.
export function ranking(st, mes, por, hoje) {
  const atual = R.mesFin(hoje, st.cfg), chave = x => (por === 'loja' ? norm(x.desc) : x.cat), g = new Map();
  const contas = contasDeGasto(st), ant = [];
  for (let i = 1; i <= 3; i++) { const m = R.somaMeses(mes, -i); if (m < atual && contas.every(k => completa(st, k, k === 'cartao' ? R.somaMeses(m, -2) : m))) ant.push(m); else break; }
  const linha = (x, m, v, n) => {
    const c = g.get(chave(x)) || { k: chave(x), nome: x.desc, cat: x.cat, v: 0, n: 0, mv: 0 };
    if (m === mes) { c.v += v; c.n += n; } else c.mv += v;
    g.set(c.k, c);
  };
  const compra = st.tx.some(R.ehEstorno) ? new Map(st.tx.map(x => [x.id, x])) : null;
  for (const x of st.tx) {
    const volta = R.ehEstorno(x); if (x.t !== 'd' && !volta) continue;
    const y = volta ? compra.get(x.est) || { desc: x.desc, cat: x.orig } : x; if (por === 'loja' && ehFixa(st, y)) continue; // aluguel não é loja
    const m = R.mesDoGasto(x, st.cfg); if (m !== mes && !ant.includes(m)) continue;
    linha(volta ? { ...y, cat: x.orig } : x, m, volta ? -x.v : x.v, volta ? 0 : 1);
  }
  return [...g.values()].filter(c => c.v > 0).map(c => ({ ...c, media: ant.length >= 2 ? Math.round(c.mv / ant.length) : null })).sort((a, b) => b.v - a.v);
}
