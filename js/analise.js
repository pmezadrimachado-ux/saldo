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

// Contas fixas ainda não lançadas que vencem até o dia "ate". As do vale não saem do saldo.
function fixasAte(st, ate) {
  const feitas = new Set(st.tx.filter(x => x.fix).map(x => `${x.fix}|${x.fixm}`)); let v = 0;
  for (const f of st.cfg.fixas || []) if (f.ac !== 'vale') for (let m = f.desde; m <= R.mesKey(ate); m = R.somaMeses(m, 1)) if (M.venceEm(f, m) <= ate && !feitas.has(`${f.id}|${m}`) && !f.pulos?.includes(m)) v += f.v;
  return v;
}

// Com quanto você termina o mês: o saldo de hoje, menos o que ainda deve sair, mais o que deve entrar.
// Em reais inteiros, para a conta na tela fechar.
export function fimDoMes(st, hoje) {
  const mes = R.mesFin(hoje, st.cfg), { ate } = R.periodo(mes, st.cfg), int = v => Math.round(v / 100) * 100, p = previsao(st, hoje, ['corrente', 'cartao']);
  const saldo = R.saldoLivre(st, hoje), contas = fixasAte(st, ate);
  const entra = soma(E.esperadas(st, ate).filter(x => x.e.ac === 'corrente' && x.d >= R.somaDias(hoje, -7)), x => x.e.v);
  const o = { mes, ate, prev: p, saldo: int(saldo), gastos: p ? int(Math.max(0, p.resto - p.agendado)) : 0, contas: int(contas), entra: int(entra), agendado: int(R.saldoLivre(st, ate) - saldo) };
  return { ...o, fim: o.saldo - o.gastos - o.contas + o.entra + o.agendado };
}

// Quanto a previsão errou antes: refaz a conta no mesmo dia de cada mês fechado, só com o que
// existia até ali, e compara com o que de fato saiu. dif > 0: gastou mais que o previsto.
// Só a corrente e o cartão, como no saldo do fim do mês. Do mês mais antigo ao mais recente.
export function erros(st, hoje, n = MESES) {
  const b = base(st, hoje), cs = b?.contas.filter(k => k !== 'vale') || [], out = []; if (!cs.length) return out;
  const idx = R.diasEntre(R.periodo(b.mes, st.cfg).de, hoje);
  for (let i = 1; i <= n; i++) {
    const m = R.somaMeses(b.mes, -i), p = R.periodo(m, st.cfg), d = R.somaDias(p.de, idx); if (d >= p.ate) continue; // dia 30 em fevereiro
    const antes = { ...st, tx: st.tx.filter(x => x.d <= d) }, a = base(antes, d);
    if (!cs.every(k => completa(st, k, m) && a?.contas.includes(k))) break;
    const de = R.somaDias(d, 1), xs = gastosDia(st, de, p.ate, cs), previsto = previsao(antes, d, cs).resto, foi = soma(xs);
    out.unshift({ m, de, ate: p.ate, previsto, foi, dif: foi - previsto, xs });
  }
  return out;
}

// Quanto você já gastou no mês, dia por dia, e onde isso cai entre os meses anteriores (até 6).
// Um mês nunca é igual ao outro: só é notícia passar do mais caro ou ficar abaixo do mais leve.
// lugar: 'caro', 'leve', 'comum' ou null (menos de 3 meses para comparar, ou começo do mês).
export const MESES = 6, CEDO = 6; // antes do dia 6, qualquer compra parece "a mais cara"
export function ritmo(st, hoje) {
  const mes = R.mesFin(hoje, st.cfg), b = base(st, hoje, MESES), { de, ate } = R.periodo(mes, st.cfg);
  const total = R.diasEntre(de, ate) + 1, dia = R.diasEntre(de, hoje) + 1, contas = b?.contas || contasDeGasto(st);
  const xs = gastosDia(st, de, hoje, contas), atual = acum(xs, de, dia);
  const o = { mes, de, ate, total, dia, atual, gasto: atual[dia - 1], base: b, normal: null, alta: null, baixa: null, lugar: null, geral: soma(gastosDia(st, de, hoje)) };
  if (!b) return o;
  const curvas = b.meses.map(m => doMes(st, m, contas)), junta = f => Array.from({ length: total }, (_, i) => Math.round(f(curvas.map(c => c[i === total - 1 ? c.length - 1 : Math.min(i, c.length - 1)]))));
  o.normal = junta(mediana); o.dif = o.gasto - o.normal[dia - 1];
  if (b.meses.length >= 3) {
    o.baixa = junta(vs => Math.min(...vs)); o.alta = junta(vs => Math.max(...vs));
    if (dia >= CEDO) o.lugar = o.gasto > o.alta[dia - 1] ? 'caro' : o.gasto < o.baixa[dia - 1] ? 'leve' : 'comum';
  }
  o.vazios = pausaLonga(st, de, R.somaDias(hoje, -1));
  if (o.lugar === 'leve' && o.vazios.length) o.lugar = 'falta';
  o.previsao = previsao(st, hoje);
  o.prev = [...atual, ...o.previsao.curva.map(v => o.gasto + v)]; // até hoje, o que foi; depois, a previsão
  o.fecha = o.prev.at(-1);
  return o;
}

// O que fez a diferença: cada categoria até o mesmo dia dos outros meses.
// notavel: passou do mês mais caro (ou ficou abaixo do mais leve) naquela categoria, e por R$ 30 ou mais.
export function mudancas(st, hoje) {
  const b = base(st, hoje, MESES); if (!b || b.meses.length < 3) return null;
  const { de } = R.periodo(b.mes, st.cfg), idx = R.diasEntre(de, hoje), g = {}; if (idx + 1 < CEDO) return null;
  const falta = pausaLonga(st, de, R.somaDias(hoje, -1)).length > 0; // com buraco, "caiu" pode ser só falta de registro
  const pega = k => g[k] || (g[k] = { k, v: 0, n: 0, m: {}, lojas: {} });
  for (const x of gastosDia(st, de, hoje, b.contas)) { const c = pega(x.cat); c.v += x.v; c.n++; c.lojas[x.desc] = (c.lojas[x.desc] || 0) + 1; }
  for (const m of b.meses) {
    const p = R.periodo(m, st.cfg), corte = R.somaDias(p.de, idx);
    for (const x of gastosDia(st, p.de, corte < p.ate ? corte : p.ate, b.contas)) { const c = pega(x.cat), a = c.m[m] || (c.m[m] = [0, 0]); a[0] += x.v; a[1]++; }
  }
  return Object.values(g).map(c => {
    const ms = b.meses.map(m => c.m[m]?.[0] || 0), pm = i => mediana(b.meses.map(m => c.m[m]?.[i] || 0)), normal = Math.round(pm(0)), nn = pm(1), dif = c.v - normal, loja = Object.entries(c.lojas).sort((a, z) => z[1] - a[1])[0];
    return { k: c.k, v: c.v, n: c.n, normal, nNormal: nn, dif, loja: loja && loja[1] > 1 ? loja[0] : null, notavel: Math.abs(dif) >= 3000 && (c.v > Math.max(...ms) || (!falta && c.v < Math.min(...ms))) };
  }).sort((a, z) => Math.abs(z.dif) - Math.abs(a.dif));
}

// ---------- últimos dias ----------
// Compra fora do comum: 6 vezes ou mais a sua compra típica dos 90 dias anteriores, e pelo menos R$ 100.
export function corte(st, d) {
  const xs = gastosDia(st, R.somaDias(d, -90), R.somaDias(d, -1));
  return xs.length >= 20 ? Math.max(10000, 6 * mediana(xs.map(x => x.v))) : Infinity;
}
// Os 7 dias que terminam em "fim". A comparação é só do que é rotina, com até 8 semanas anteriores:
// uma compra rara não pode esconder nem inventar uma mudança de hábito.
// Dia sem lançamento costuma ser dia sem gasto. Só quando a pausa foge do costume lugar vira 'falta', e o app pergunta antes de julgar.
// "Cara" continua valendo, porque o que faltou lançar só aumentaria a conta.
export function semana(st, fim, n = 8, hoje = fim) {
  const de = R.somaDias(fim, -6), c = corte(st, de), xs = gastosDia(st, de, fim), raras = xs.filter(x => x.v >= c).sort((a, b) => b.v - a.v), ant = [], ontem = R.somaDias(hoje, -1);
  const dias = Array.from({ length: 7 }, (_, i) => { const d = R.somaDias(de, i), ys = xs.filter(x => x.d === d), rara = soma(ys.filter(x => x.v >= c)); return { d, n: ys.length, rara, v: soma(ys) - rara }; });
  for (let i = 1; i <= n; i++) { const a = R.somaDias(de, -7 * i); if (a < st.cfg.criado) break; ant.push({ v: soma(gastosDia(st, a, R.somaDias(a, 6)).filter(x => x.v < c)), f: pausaLonga(st, a, R.somaDias(a, 6), ontem).length }); }
  const boas = ant.filter(a => a.f < 3).map(a => a.v), ate = fim < ontem ? fim : ontem, longa = pausaLonga(st, de, ate, ontem);
  const o = { de, fim, dias, raras, total: soma(xs), rotina: soma(xs) - soma(raras), n: boas.length, fora: ant.length - boas.length, vazios: longa, parados: vazios(st, de, ate).length, min: null, max: null, lugar: null };
  if (boas.length >= 4) { o.min = Math.min(...boas); o.max = Math.max(...boas); o.lugar = o.rotina > o.max ? 'cara' : o.rotina < o.min ? 'leve' : 'comum'; }
  if (longa.length && (o.lugar === 'leve' || (o.lugar === 'comum' && longa.length > 1))) o.lugar = 'falta';
  return o;
}

// Onde você mais voltou em 4 semanas: quantas vezes e por quanto. Quem escolhe se é muito é você.
export function lugares(st, fim, dias = 28) {
  const g = new Map();
  for (const x of gastosDia(st, R.somaDias(fim, 1 - dias), fim)) { const k = norm(x.desc); if (k === SEM_DETALHE) continue; const c = g.get(k) || { k, nome: x.desc, v: 0, xs: [] }; c.v += x.v; c.xs.push(x); g.set(k, c); }
  return [...g.values()].filter(c => c.xs.length >= 3).map(c => ({ ...c, n: c.xs.length, media: c.v / c.xs.length })).sort((a, b) => b.n - a.n || b.v - a.v);
}

// ---------- dá até o próximo dinheiro? ----------
// Quanto sai por dia na sua rotina (corrente e cartão), nas últimas 4 semanas. Precisa de 2 semanas de registro em cada conta.
export function gastoComum(st, hoje) {
  const c = corte(st, hoje); let v = 0;
  for (const k of ['corrente', st.cfg.cartao && 'cartao'].filter(Boolean)) {
    const ini = st.tx.filter(x => x.pre && x.ac === k).reduce((a, x) => (x.d < a ? x.d : a), st.cfg.criado), n = Math.min(28, R.diasEntre(ini, hoje));
    const vale = n - pausaLonga(st, R.somaDias(hoje, -n), R.somaDias(hoje, -1)).length; // dia sem registro não entra na média
    if (n < 14 || vale < 7) return null;
    v += soma(gastosDia(st, R.somaDias(hoje, -n), R.somaDias(hoje, -1), [k]).filter(x => x.v < c)) / vale;
  }
  return v;
}
// O saldo (que já desconta o cartão), menos as contas até a véspera do próximo dinheiro, contra a sua rotina.
// Entrada pequena (menos de 1/4 da maior) não é "o próximo dinheiro": entra na conta. A de hoje, ou atrasada, também.
// estado: 'nada' livre · 'sem' histórico · 'falta' · 'justo' (sobra menos de 25%, o erro comum de uma previsão assim) · 'chega'
export function ateEntrada(st, hoje) {
  const maior = Math.max(0, ...(st.cfg.entradas || []).filter(e => e.ac === 'corrente').map(e => e.v));
  const es = E.esperadas(st, R.somaDias(hoje, 45)).filter(x => x.e.ac === 'corrente' && x.d >= R.somaDias(hoje, -7)), prox = es.find(x => x.d > hoje && x.e.v >= maior / 4);
  if (!prox) return null;
  const ate = R.somaDias(prox.d, -1), dias = R.diasEntre(hoje, ate) + 1, int = v => Math.round(v / 100) * 100, antes = es.filter(x => x.d <= ate), livre = R.saldoLivre(st, hoje);
  const o = { prox, ate, dias, antes, saldo: int(livre), contas: int(fixasAte(st, ate)), entra: soma(antes, x => int(x.e.v)), agendado: int(R.saldoLivre(st, ate) - livre), comum: gastoComum(st, hoje) };
  o.v = o.saldo - o.contas + o.entra + o.agendado; o.porDia = Math.floor(o.v / dias / 500) * 500; // para baixo, de 5 em 5 reais
  o.sobra = o.comum === null ? null : o.v - o.comum * dias; o.dura = o.comum > 0 ? Math.max(0, Math.min(dias, Math.floor(o.v / o.comum))) : dias;
  o.estado = o.v <= 0 ? 'nada' : o.comum === null ? 'sem' : o.sobra < 0 ? 'falta' : o.sobra < o.comum * dias * .25 ? 'justo' : 'chega';
  return o;
}

// ---------- dias sem lançar ----------
// Um dia vazio pode ser "não gastei" (cfg.semGasto), "não lembro" (cfg.semReg) ou esquecimento.
// Parcela que cai sozinha não prova que a pessoa abriu o app naquele dia.
export const SEM_DETALHE = 'gastos sem detalhe'; // nome, já normalizado, do que veio do acerto com o banco
export function vazios(st, de, ate, perguntar = false) {
  const tem = new Set(st.tx.filter(x => x.d >= de && x.d <= ate && !(x.pn > 1)).map(x => x.d)), ok = new Set([...(st.cfg.semGasto || []), ...(perguntar ? st.cfg.semReg || [] : [])]), out = [];
  for (let d = de > st.cfg.criado ? de : R.somaDias(st.cfg.criado, 1); d <= ate; d = R.somaDias(d, 1)) if (!tem.has(d) && !ok.has(d)) out.push(d);
  return out;
}
// Dias vazios seguidos. Um dia só com conta fixa ou salário não separa o grupo; um dia com compra ou resposta separa.
function pausas(st, de, ate, perguntar = false) {
  const gs = [], comprou = new Set(st.tx.filter(x => x.d >= de && x.d <= ate && !x.fix && !x.ent && !(x.pn > 1)).map(x => x.d)), sg = new Set(st.cfg.semGasto || []);
  const junto = (a, d) => { for (a = R.somaDias(a, 1); a < d; a = R.somaDias(a, 1)) if (comprou.has(a) || sg.has(a)) return false; return true; };
  for (const d of vazios(st, de, ate, perguntar)) { const g = gs.at(-1); if (g && junto(g.at(-1), d)) g.push(d); else gs.push([d]); }
  return gs;
}
// Ninguém movimenta dinheiro todo dia. A pausa comum vai até a maior dos 90 dias anteriores (sem deixar
// uma viagem esticar demais: no máximo o dobro do que cobre 9 em cada 10), e nunca menos de 2 dias. "Não gastei" conta como pausa de verdade; "não lembro" não ensina nada.
export function pausaComum(st, dia) {
  const ini = R.somaDias(dia, -90), de = ini > st.cfg.criado ? ini : R.somaDias(st.cfg.criado, 1), fora = new Set(st.cfg.semReg || []), tem = new Set(st.tx.filter(x => !(x.pn > 1)).map(x => x.d)), ns = [];
  let n = 0; for (let d = de; d < dia; d = R.somaDias(d, 1)) if (!tem.has(d) && !fora.has(d)) n++; else { if (n) ns.push(n); n = 0; }
  if (n) ns.push(n); ns.sort((a, b) => a - b);
  return Math.max(2, ns.length ? Math.min(ns.at(-1), 2 * ns[Math.floor(.9 * (ns.length - 1))]) : 0);
}
// Os dias do período que fazem parte de uma pausa maior que o costume. Só esses merecem pergunta.
// Duas pausas longas na mesma quinzena usam o mesmo costume: a primeira não pode servir de desculpa para a segunda.
function longas(st, de, ontem, perguntar) {
  let ref = null; return pausas(st, de, ontem, perguntar).filter(g => { const b = ref && R.diasEntre(ref, g[0]) <= 14 ? ref : g[0], sim = g.length > pausaComum(st, b); if (sim) ref = b; return sim; });
}
export const pausaLonga = (st, de, ate, ontem = ate) => longas(st, R.somaDias(de, -45), ontem, false).flat().filter(d => d >= de && d <= ate);
// O que perguntar no Início: pausas longas que chegam à última semana, inteiras e juntas, para o acerto com o banco não cair em poucos dias.
export const esquecidos = (st, hoje) => longas(st, R.somaDias(hoje, -45), R.somaDias(hoje, -1), true).filter(g => g.at(-1) >= R.somaDias(hoje, -7)).flat();
// Cada fatura em que caem as compras desses dias, com o que o Saldo tem nela hoje.
export function faturasDos(st, dias, hoje) {
  if (!st.cfg.cartao) return [];
  const fs = R.faturas(st, hoje), aberta = R.faturaDe(hoje, st.cfg.cartao);
  return [...new Set(dias.map(d => R.faturaDe(d, st.cfg.cartao)))].filter(k => k >= aberta || fs[k] > 0).map(k => ({ key: k, v: fs[k] || 0 }));
}
// O que o banco mostra a mais que o Saldo saiu nesses dias. Sem saber o dia de cada compra, divide por igual.
// difs: [{ ac, v, comp }], v em centavos, positivo quando faltou gasto.
export function repartir(st, dias, difs) {
  const out = [];
  for (const { ac, v, comp } of difs) {
    const ds = comp ? dias.filter(d => R.faturaDe(d, st.cfg.cartao) === comp) : dias, q = Math.floor(v / ds.length);
    if (v > 0) ds.forEach((d, i) => { const p = q + (i < v - q * ds.length ? 1 : 0); if (p) out.push({ d, t: 'd', v: p, ac, comp, cat: 'outros', desc: 'Gastos sem detalhe' }); });
  }
  return out;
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
    const y = volta ? compra.get(x.est) || { desc: x.desc, cat: x.orig } : x; if (por === 'loja' && (ehFixa(st, y) || norm(y.desc) === SEM_DETALHE)) continue; // aluguel não é loja
    const m = R.mesDoGasto(x, st.cfg); if (m !== mes && !ant.includes(m)) continue;
    linha(volta ? { ...y, cat: x.orig } : x, m, volta ? -x.v : x.v, volta ? 0 : 1);
  }
  return [...g.values()].filter(c => c.v > 0).map(c => ({ ...c, media: ant.length >= 2 ? Math.round(c.mv / ant.length) : null })).sort((a, b) => b.v - a.v);
}

// ---------- a história de uma categoria ----------
// Os n meses até "ate", com a mesma regra de Meses. Cada mês separa o que se repete sozinho
// (contas fixas e parcelas) das compras, porque só nelas "quantas vezes" e "quanto cada uma" fazem sentido.
// cheio: mês que já fechou e tem registro de todas as contas. Só ele serve de comparação.
export function historia(st, k, ate, hoje, n = 6) {
  const atual = R.mesFin(hoje, st.cfg), cs = contasDeGasto(st), prim = st.tx.reduce((a, x) => (!a || x.d < a ? x.d : a), ''), pm = prim && R.mesFin(prim, st.cfg);
  const ms = Array.from({ length: n }, (_, i) => R.somaMeses(ate, i - n + 1)).filter(m => pm && m >= pm)
    .map(m => ({ mes: m, v: 0, fixas: 0, parc: 0, soltas: 0, n: 0, itens: 0, cheio: m < atual && cs.every(c => completa(st, c, c === 'cartao' ? R.somaMeses(m, -2) : m)) }));
  const por = new Map(ms.map(m => [m.mes, m])), compra = st.tx.some(R.ehEstorno) ? new Map(st.tx.map(x => [x.id, x])) : null;
  for (const x of st.tx) {
    const volta = R.ehEstorno(x); if ((x.t !== 'd' && !volta) || (volta ? x.orig : x.cat) !== k) continue;
    const m = por.get(R.mesDoGasto(x, st.cfg)); if (!m) continue;
    const y = volta ? compra.get(x.est) : x, tipo = y?.par ? 'parc' : y && ehFixa(st, y) ? 'fixas' : 'soltas', v = volta ? -x.v : x.v;
    m[tipo] += v; m.v += v; m.itens++; if (!volta && tipo === 'soltas') m.n++;
  }
  return ms;
}
// Um mês contra os meses completos antes dele (até 5). Com menos de 3, não julga.
// tom: 'pouco' (sem base), 'caro' e 'leve' (fora da faixa), 'comum', 'aberto' (mês em andamento)
export function contraAntes(st, k, mes, hoje) {
  const h = historia(st, k, mes, hoje), at = h.at(-1)?.mes === mes ? h.pop() : { mes, v: 0, fixas: 0, parc: 0, soltas: 0, n: 0, itens: 0 }, ant = h.filter(m => m.cheio), q = ant.length, vs = ant.map(m => m.v);
  const mn = Math.min(...vs), mx = Math.max(...vs), med = f => soma(ant, f) / q, vezes = q ? med(m => m.n) : 0;
  const tom = q < 3 ? 'pouco' : at.v > mx * 1.03 ? 'caro' : mes >= R.mesFin(hoje, st.cfg) ? 'aberto' : at.v < mn * .97 ? 'leve' : 'comum';
  return { at, q, mn, mx, tom, antes: q < 3 ? null : { fixas: med(m => m.fixas), parc: med(m => m.parc), n: vezes, cada: vezes ? med(m => m.soltas) / vezes : 0 } };
}

// ---------- repetir gasto ----------
// Os gastos que a pessoa mais repete, para lançar de novo com um toque: 3 dias ou mais nos últimos 60.
// Pesa mais o que é recente. Fica fora o que já entra sozinho (conta fixa, parcela, Apple Pay).
// v só vem quando o valor costuma ser o mesmo: 2 das 3 últimas vezes, contando a última. Senão, quem lança digita.
export function repetidos(st, hoje, max = 3) {
  const de = R.somaDias(hoje, -60), g = new Map();
  for (const x of R.ordenar(st.tx)) {
    if (x.t !== 'd' || x.d > hoje || x.d < de || x.par || ehFixa(st, x)) continue;
    const n = norm(x.desc); if (!n || n === SEM_DETALHE) continue;
    if (!g.has(n)) g.set(n, []); g.get(n).push(x);
  }
  return [...g.values()].filter(xs => !xs[0].car && new Set(xs.map(x => x.d)).size >= 3)
    .map(xs => ({ x: xs[0], n: xs.length, v: xs.slice(1, 3).some(y => y.v === xs[0].v) ? xs[0].v : 0, p: xs.reduce((a, y) => a + .5 ** (R.diasEntre(y.d, hoje) / 21), 0) }))
    .sort((a, b) => b.p - a.p).slice(0, max);
}
