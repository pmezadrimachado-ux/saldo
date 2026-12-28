// Compras da Carteira (Apple Pay). O atalho do iPhone põe cada compra numa
// caixa de entrada, e o Saldo busca e lança. Aqui ficam só as regras.
import * as R from './regras.js';
import { norm, sugerir } from './categorias.js';
import { limparNome } from './extrato.js';
import { ehAviso, lerAviso, pares, repetidos, bancoDe } from './avisos.js';

export const ENDERECO = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

// Compra que chegou sem valor em reais: o que fica guardado até você dizer quanto foi.
const texto = v => String(v ?? '').trim().slice(0, 200);
const faltaOk = c => !!c && typeof c === 'object' && typeof c.id === 'string' && !!c.id && typeof c.quando === 'string' && R.ehData(c.quando.slice(0, 10));
const guardar = c => ({ id: c.id, quando: c.quando.slice(0, 19), valor: texto(c.valor), loja: texto(c.loja), cartao: texto(c.cartao) });

// A ligação com a planilha que veio num backup: só com endereço do Google e no formato que o app grava. Senão, null.
export function ligacao(cx) {
  if (!cx || typeof cx !== 'object' || typeof cx.url !== 'string' || !ENDERECO.test(cx.url)) return null;
  const cartoes = cx.cartoes && typeof cx.cartoes === 'object' ? Object.entries(cx.cartoes).filter(([, ac]) => R.CONTAS.includes(ac)) : [];
  const r = { url: cx.url, vistos: Array.isArray(cx.vistos) ? cx.vistos.filter(v => typeof v === 'string') : [], cartoes: Object.fromEntries(cartoes) };
  if (Array.isArray(cx.semValor)) r.semValor = cx.semValor.filter(faltaOk).map(guardar);
  return r;
}

// Valor em centavos, aceitando "R$ 43,00", "R$43.00", "1.234,50" e "1,234.50".
// Devolve null se vier vazio, zero, negativo ou em outra moeda.
export function lerValor(txt) {
  const s = String(txt ?? '').replace(/\s/g, '');
  if (!s || /[-−]/.test(s) || /[€£¥]|US\$|USD|EUR|GBP/i.test(s) || /^\$/.test(s)) return null;
  const n = s.replace(/^(R\$|BRL)|BRL$/gi, '');
  if (!/^\d[\d.,]*$/.test(n)) return null;
  const m = n.match(/^(.*)[.,](\d{1,2})$/);
  const c = m ? +m[1].replace(/\D/g, '') * 100 + +m[2].padEnd(2, '0') : +n.replace(/\D/g, '') * 100;
  return Number.isSafeInteger(c) && c > 0 ? c : null;
}

// "CINEMARK 0432" vira "Cinemark"; "McDonald's" fica como veio.
export const nomeLoja = s => { const t = String(s || '').trim(); return !t ? 'Compra no Apple Pay' : /[a-zà-ú]/.test(t) ? t : limparNome(t); };
// "12-28" vira a próxima data com esse dia, a partir do aviso.
const diaMarcado = (md, d) => { if (!md) return null; const a = +d.slice(0, 4), x = `${md < d.slice(5) ? a + 1 : a}-${md}`, t = new Date(x + 'T12:00:00'); return !Number.isNaN(t.getTime()) && t.getDate() === +md.slice(3) ? x : null; };
export const chaveAviso = c => 'avisos ' + norm(bancoDe(c));
export const chaveCartao = s => norm(s || '') || 'sem nome';

const contaVale = (st, ac) => ac === 'corrente' || (ac === 'cartao' && !!st.cfg.cartao) || (ac === 'vale' && !!st.cfg.vale);

// Os que não vieram nesta resposta continuam na lista. A planilha manda até 300 compras, então 1.000 cobrem com folga.
const MAX_VISTOS = 1000;
function juntarVistos(antes, agora) {
  const s = new Set(agora), velhos = (antes || []).filter(id => !s.has(id));
  return [...velhos.slice(Math.max(0, velhos.length + s.size - MAX_VISTOS)), ...s]; // se passar do limite, saem os mais antigos
}

// Desconectar a planilha guarda só o que já foi resolvido. Assim, ao conectar de novo, o que você excluiu não volta.
// As que esperam valor saem da lista, para aparecerem outra vez.
export function desligar(cfg) {
  const cx = cfg.caixa; if (!cx) return;
  const espera = new Set((cx.semValor || []).map(c => c.id));
  cfg.cxVistos = juntarVistos(cfg.cxVistos, (cx.vistos || []).filter(id => !espera.has(id))).filter(id => !espera.has(id));
  delete cfg.caixa;
}
export function ligar(cfg, url) {
  cfg.caixa = { url, vistos: Array.isArray(cfg.cxVistos) ? cfg.cxVistos.filter(v => typeof v === 'string') : [], cartoes: {}, semValor: [] };
  delete cfg.cxVistos;
}

// A categoria que você já usou nessa loja; senão, a sugerida pelo nome; senão, null.
function categoriaDa(hist, c) {
  const loja = nomeLoja(c.loja), q = norm(loja), antes = c.loja ? hist.find(x => x.t === 'd' && (norm(x.loja || '') === q || norm(x.desc) === q)) : null;
  return antes?.cat || sugerir(loja)?.cat || null;
}

// Decide o que fazer com cada compra que chegou:
//   novos:    lançamentos a criar
//   casados:  a compra já estava no Saldo (à mão ou pelo extrato); só marca
//   semValor: as que chegaram agora sem um valor em reais
//   faltam:   todas as que ainda esperam o valor; ficam guardadas até você resolver
//   espera:   cartões que ainda não têm conta; a compra fica para depois
//   duvidas:  avisos do banco que falam de dinheiro mas não estão claros; a pessoa decide
// vistos são os ids resolvidos, para não lançar de novo o que você excluir. Eles ficam mesmo quando a
// planilha responde vazia ou só uma parte.
export function planejar(st, compras) {
  const cx = st.cfg.caixa, vistos = new Set(cx.vistos || []);
  const feitos = new Set(st.tx.filter(x => x.car).map(x => x.car)), usados = new Set();
  const hist = R.ordenar(st.tx);
  // Até a v4.19 as sem valor eram esquecidas. Na primeira busca da versão nova, elas voltam para você conferir.
  const primeira = !Array.isArray(cx.semValor);
  const validas = compras.filter(c => c?.id && /^\d{4}-\d{2}-\d{2}/.test(c.quando || '')), copia = repetidos(validas);
  const novos = [], casados = [], semValor = [], duvidas = [], espera = new Map(), resolvidos = [];
  const par = pares(validas.filter(c => !copia.has(c.id)), c => lerValor(c.valor)), porId = new Map(compras.map(c => [c?.id, c]));
  // Um aviso em dúvida que você ignorou não apaga a compra do Apple Pay.
  const resolvido = id => feitos.has(id) || (vistos.has(id) && !(ehAviso(porId.get(id)) && !lerAviso(porId.get(id).loja)?.ok));
  const outroConta = c => compras.some(o => ehAviso(o) && !copia.has(o.id) && !par.has(o.id) && Math.abs(new Date(o.quando) - new Date(c.quando)) <= 120e3 && (l => l?.ok && !l.pix)(lerAviso(o.loja)));
  // Se o aviso do banco chegou depois e já conta a compra, ela não precisa mais do valor.
  const guardadas = primeira ? [] : cx.semValor.filter(c => !feitos.has(c.id) && !outroConta(c)), jaGuardada = new Set(guardadas.map(c => c.id));
  for (const c of validas) {
    if (copia.has(c.id)) { resolvidos.push(c.id); continue; }
    const v = lerValor(c.valor), d = c.quando.slice(0, 10), loja = nomeLoja(c.loja);
    if (feitos.has(c.id) || jaGuardada.has(c.id) || (vistos.has(c.id) && (v || !primeira || ehAviso(c)))) { resolvidos.push(c.id); continue; }
    // A mesma compra pelo Apple Pay e pelo aviso: vale uma. O Apple Pay vem com o nome melhor.
    if (par.has(c.id) && resolvido(par.get(c.id))) { resolvidos.push(c.id); continue; }
    if (ehAviso(c)) { if (!par.has(c.id)) deAviso(c); continue; }
    if (!v) { if (!outroConta(c) && faltaOk(c)) { semValor.push(guardar(c)); jaGuardada.add(c.id); } resolvidos.push(c.id); continue; }
    const k = chaveCartao(c.cartao), ac = cx.cartoes?.[k];
    if (!contaVale(st, ac)) { esperar(k, String(c.cartao || '').trim() || 'Cartão sem nome', loja, v); continue; }
    resolvidos.push(c.id); feitos.add(c.id);
    if (par.has(c.id)) resolvidos.push(par.get(c.id));
    // À mão, só vale o mesmo dia. No extrato, o banco pode datar até 3 dias depois.
    const igual = jaTem('d', ac, v, d);
    if (igual) { usados.add(igual.id); casados.push({ ...igual, car: c.id, loja }); continue; }
    novos.push(R.montarTx(st, { d, t: 'd', v, ac, desc: loja, cat: categoriaDa(hist, c) || 'outros', car: c.id, loja, criado: new Date(c.quando).getTime() || Date.now() }));
  }
  return { novos, casados, semValor, faltam: [...guardadas, ...semValor], duvidas, espera: [...espera.values()], vistos: juntarVistos(cx.vistos, resolvidos) };

  function esperar(k, nome, loja, v) { const e = espera.get(k) || { k, nome, n: 0, loja, v }; e.n++; espera.set(k, e); }
  function jaTem(t, ac, v, d) {
    return st.tx.find(x => x.t === t && !x.car && !x.pre && !usados.has(x.id) && x.ac === ac && (x.par ? x.pn === 1 && x.ptv === v : x.v === v) // parcelada à mão: o Apple Pay manda o total
      && (x.imp ? x.d >= d && R.diasEntre(d, x.d) <= 3 : x.d === d));
  }
  function deAviso(c) {
    const l = lerAviso(c.loja), d = c.quando.slice(0, 10), banco = bancoDe(c);
    if (!l) { resolvidos.push(c.id); return; } // oferta, código, compra recusada
    if (!l.ok) { duvidas.push({ id: c.id, d, v: l.v, por: l.por, nome: l.nome || '', pix: !!l.pix, dia: diaMarcado(l.dia, d), texto: String(c.loja), banco }); return; }
    const k = chaveAviso(c), ac = l.ac && contaVale(st, l.ac) ? l.ac : cx.cartoes?.[k];
    if (!contaVale(st, ac)) { esperar(k, `cartão dos avisos do ${banco}`, l.nome, l.v); return; }
    resolvidos.push(c.id); feitos.add(c.id);
    const igual = jaTem(l.t, ac, l.v, d);
    if (igual) { usados.add(igual.id); casados.push({ ...igual, car: c.id, loja: l.nome, av: banco }); return; }
    const q = norm(l.nome), antes = l.semNome ? null : hist.find(x => x.t === l.t && !x.ent && (norm(x.loja || '') === q || norm(x.desc) === q));
    novos.push(R.montarTx(st, { d, t: l.t, v: l.v, ac, desc: l.nome, cat: antes?.cat || l.cat || (l.t === 'r' ? 'extra' : sugerir(l.nome)?.cat || 'outros'), car: c.id, loja: l.nome, av: banco, criado: new Date(c.quando).getTime() || Date.now() }));
  }
}

// As que ainda esperam o valor, a mais recente primeiro. A que virou lançamento sai; se você desfizer, ela volta.
export function semValorAbertas(st) {
  const xs = st.cfg.caixa?.semValor;
  if (!Array.isArray(xs) || !xs.length) return [];
  const feitos = new Set(st.tx.filter(x => x.car).map(x => x.car));
  return xs.filter(c => !feitos.has(c.id)).sort((a, b) => (a.quando < b.quando ? 1 : -1));
}

// O que já dá para preencher na folha: falta só o valor (e a categoria ou a conta, se o app não souber).
export function rascunho(st, c) {
  const ac = st.cfg.caixa?.cartoes?.[chaveCartao(c.cartao)];
  return { d: c.quando.slice(0, 10), desc: nomeLoja(c.loja), cat: categoriaDa(R.ordenar(st.tx), c), ac: contaVale(st, ac) ? ac : null, criado: new Date(c.quando).getTime() || Date.now() };
}
