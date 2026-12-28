// Compras da Carteira (Apple Pay). O atalho do iPhone põe cada compra numa
// caixa de entrada, e o Saldo busca e lança. Aqui ficam só as regras.
import * as R from './regras.js';
import { norm, sugerir } from './categorias.js';
import { limparNome } from './extrato.js';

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
// vistos são os ids resolvidos, para não lançar de novo o que você excluir. Eles ficam mesmo quando a
// planilha responde vazia ou só uma parte.
export function planejar(st, compras) {
  const cx = st.cfg.caixa, vistos = new Set(cx.vistos || []);
  const feitos = new Set(st.tx.filter(x => x.car).map(x => x.car)), usados = new Set();
  const hist = R.ordenar(st.tx);
  // Até a v4.19 as sem valor eram esquecidas. Na primeira busca da versão nova, elas voltam para você conferir.
  const primeira = !Array.isArray(cx.semValor), guardadas = primeira ? [] : cx.semValor.filter(c => !feitos.has(c.id)), jaGuardada = new Set(guardadas.map(c => c.id));
  const novos = [], casados = [], semValor = [], espera = new Map(), resolvidos = [];
  for (const c of compras) {
    if (!c?.id || !/^\d{4}-\d{2}-\d{2}/.test(c.quando || '')) continue;
    const v = lerValor(c.valor), d = c.quando.slice(0, 10), loja = nomeLoja(c.loja);
    if (feitos.has(c.id) || jaGuardada.has(c.id) || (vistos.has(c.id) && (v || !primeira))) { resolvidos.push(c.id); continue; }
    if (!v) { if (faltaOk(c)) { semValor.push(guardar(c)); jaGuardada.add(c.id); } resolvidos.push(c.id); continue; }
    const k = chaveCartao(c.cartao), ac = cx.cartoes?.[k];
    if (!contaVale(st, ac)) { const e = espera.get(k) || { k, nome: String(c.cartao || '').trim() || 'Cartão sem nome', n: 0, loja, v }; e.n++; espera.set(k, e); continue; }
    resolvidos.push(c.id); feitos.add(c.id);
    // À mão, só vale o mesmo dia. No extrato e na fatura, o banco pode datar até 3 dias depois.
    const igual = st.tx.find(x => x.t === 'd' && !x.car && !x.pre && !usados.has(x.id) && x.ac === ac && (x.par ? x.pn === 1 && (x.imp ? Math.abs(x.ptv - v) < x.pt : x.ptv === v) : x.v === v) // parcelada: o Apple Pay manda o total; o da fatura é parcela × vezes, com centavos de diferença
      && (x.imp ? x.d >= d && R.diasEntre(d, x.d) <= 3 : x.d === d));
    if (igual) { usados.add(igual.id); casados.push({ ...igual, car: c.id, loja }); continue; }
    novos.push(R.montarTx(st, { d, t: 'd', v, ac, desc: loja, cat: categoriaDa(hist, c) || 'outros', car: c.id, loja, criado: new Date(c.quando).getTime() || Date.now() }));
  }
  return { novos, casados, semValor, faltam: [...guardadas, ...semValor], espera: [...espera.values()], vistos: juntarVistos(cx.vistos, resolvidos) };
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
