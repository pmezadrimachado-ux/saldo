// Compras da Carteira (Apple Pay). O atalho do iPhone põe cada compra numa
// caixa de entrada, e o Saldo busca e lança. Aqui ficam só as regras.
import * as R from './regras.js';
import { norm, sugerir } from './categorias.js';
import { limparNome } from './extrato.js';

export const ENDERECO = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

// A ligação com a planilha que veio num backup: só com endereço do Google e no formato que o app grava. Senão, null.
export function ligacao(cx) {
  if (!cx || typeof cx !== 'object' || typeof cx.url !== 'string' || !ENDERECO.test(cx.url)) return null;
  const cartoes = cx.cartoes && typeof cx.cartoes === 'object' ? Object.entries(cx.cartoes).filter(([, ac]) => R.CONTAS.includes(ac)) : [];
  return { url: cx.url, vistos: Array.isArray(cx.vistos) ? cx.vistos.filter(v => typeof v === 'string') : [], cartoes: Object.fromEntries(cartoes) };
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

// Decide o que fazer com cada compra que chegou:
//   novos:    lançamentos a criar
//   casados:  a compra já estava no Saldo (à mão ou pelo extrato); só marca
//   semValor: o iPhone não mandou um valor em reais
//   espera:   cartões que ainda não têm conta; a compra fica para depois
// vistos são os ids resolvidos, para não lançar de novo o que você excluir.
export function planejar(st, compras) {
  const cx = st.cfg.caixa, vistos = new Set(cx.vistos || []);
  const feitos = new Set(st.tx.filter(x => x.car).map(x => x.car)), usados = new Set();
  const hist = R.ordenar(st.tx);
  const novos = [], casados = [], semValor = [], espera = new Map(), resolvidos = [];
  for (const c of compras) {
    if (!c?.id || !/^\d{4}-\d{2}-\d{2}/.test(c.quando || '')) continue;
    if (vistos.has(c.id) || feitos.has(c.id)) { resolvidos.push(c.id); continue; }
    const v = lerValor(c.valor), d = c.quando.slice(0, 10), loja = nomeLoja(c.loja);
    if (!v) { semValor.push({ ...c, loja }); resolvidos.push(c.id); continue; }
    const k = chaveCartao(c.cartao), ac = cx.cartoes?.[k];
    if (!contaVale(st, ac)) { const e = espera.get(k) || { k, nome: String(c.cartao || '').trim() || 'Cartão sem nome', n: 0, loja, v }; e.n++; espera.set(k, e); continue; }
    resolvidos.push(c.id); feitos.add(c.id);
    // À mão, só vale o mesmo dia. No extrato, o banco pode datar até 3 dias depois.
    const igual = st.tx.find(x => x.t === 'd' && !x.car && !x.pre && !usados.has(x.id) && x.ac === ac && (x.par ? x.pn === 1 && x.ptv === v : x.v === v) // parcelada à mão: o Apple Pay manda o total
      && (x.imp ? x.d >= d && R.diasEntre(d, x.d) <= 3 : x.d === d));
    if (igual) { usados.add(igual.id); casados.push({ ...igual, car: c.id, loja }); continue; }
    const q = norm(loja), antes = c.loja ? hist.find(x => x.t === 'd' && (norm(x.loja || '') === q || norm(x.desc) === q)) : null;
    novos.push(R.montarTx(st, { d, t: 'd', v, ac, desc: loja, cat: antes?.cat || sugerir(loja)?.cat || 'outros', car: c.id, loja, criado: new Date(c.quando).getTime() || Date.now() }));
  }
  return { novos, casados, semValor, espera: [...espera.values()], vistos: resolvidos };
}
