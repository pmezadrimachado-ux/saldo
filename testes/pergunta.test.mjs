// Testes da busca que responde. Rodar: node --test testes/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/regras.js';
import * as P from '../js/parcelas.js';
import * as A from '../js/analise.js';
import * as B from '../js/busca.js';
import * as Q from '../js/pergunta.js';
import * as C from '../js/categorias.js';

const HOJE = '2026-12-25', CS = ['corrente', 'cartao', 'vale'];
let n = 0;
const estado = (tx = [], o = {}) => { const st = { cfg: { criado: '2026-01-01', ini: { corrente: 100000 }, cartao: { fecha: 3, vence: 10, limite: 500000 }, faturasIni: {}, fixas: [], ...o }, tx: [] }; for (const x of tx) st.tx.push(R.montarTx(st, { id: 'q' + ++n, criado: n, t: 'd', cat: 'compras', desc: 'Loja', ac: 'corrente', v: 1000, ...x })); return st; };
const st0 = estado([{ d: '2026-11-10', cat: 'delivery', desc: 'iFood', v: 4000 }, { d: '2026-11-20', cat: 'delivery', desc: 'iFood', v: 5000, ac: 'vale' }, { d: '2026-12-24', cat: 'delivery', desc: 'iFood', v: 3000 }, { d: '2026-12-25', cat: 'mercado', desc: 'Padaria Bella', v: 1500 }, { d: '2026-12-05', t: 'r', cat: 'salario', desc: 'Empresa', v: 500000 }]);
const le = (q, st = st0) => Q.entender(q, st, HOJE, CS), diz = q => { const r = Q.responder(le(q), st0, HOJE); return [r.saiu, r.entrou, r.xs.length]; };
const nov = { de: '2026-11', ate: '2026-11' }, dez = { de: '2026-12', ate: '2026-12' };

test('entende o período escrito de vários jeitos', () => {
  for (const [q, per] of [['delivery em novembro', nov], ['Delivery nov', nov], ['delivery nov/26', nov], ['delivery em novembro de 2026', nov], ['delivery mês passado', nov], ['delivery no mês passado', nov], ['delivery este mês', dez], ['delivery neste mes', dez], ['novembro delivery', nov],
    ['delivery em novembro de 2025', { de: '2025-11', ate: '2025-11' }], ['delivery este ano', { de: '2026-01', ate: '2026-12' }], ['delivery em 2025', { de: '2025-01', ate: '2025-12' }], ['delivery últimos 3 meses', { de: '2026-10', ate: '2026-12' }],
    ['delivery hoje', { d1: HOJE, d2: HOJE }], ['delivery ontem', { d1: '2026-12-24', d2: '2026-12-24' }], ['delivery essa semana', { d1: '2026-12-19', d2: HOJE }], ['delivery semana passada', { d1: '2026-12-12', d2: '2026-12-18' }], ['delivery nos últimos 30 dias', { d1: '2026-11-26', d2: HOJE }]]) {
    const p = le(q); assert.deepEqual(p.per, per, q); assert.equal(p.cat, 'delivery', q);
  }
});
test('entende pergunta, conta e nome de loja', () => {
  const p = le('Quanto gastei com iFood no vale em novembro?'); assert.deepEqual(p, { termo: 'ifood', cat: null, ac: 'vale', per: nov, quer: 'd' });
  assert.deepEqual(diz('quanto eu gastei com ifood no vale em novembro?'), [5000, 0, 1]);
  assert.deepEqual(diz('delivery em novembro'), [9000, 0, 2]); assert.deepEqual(diz('ifood ontem'), [3000, 0, 1]);
  assert.deepEqual(diz('quanto gastei com ifood'), [12000, 0, 3]); assert.deepEqual(diz('gastos em dezembro'), [4500, 0, 2]);
  assert.deepEqual(diz('quanto recebi em dezembro'), [0, 500000, 1]); assert.deepEqual(diz('salário em dezembro'), [0, 500000, 1]);
  assert.equal(Q.responder(le('ifod em novembro'), st0, HOJE).parecidos, true); assert.equal(le('restaurantes em novembro').cat, 'restaurante');
});
test('o que não é pergunta continua sendo busca', () => {
  for (const q of ['ifood', 'nov', 'mar', 'mercado', '45,30', '2026', 'padaria bella', 'casa', 'mai', 'marisa', 'maionese', 'dezembrina', 'hojeira', 'cartao', '']) assert.equal(le(q), null, q);
  assert.equal(Q.entender('mercado no vale', st0, HOJE, ['corrente']), null); // sem vale cadastrado
});
test('mês sem ano: o último que passou, ou o próximo se só ele tem algo', () => {
  assert.equal(le('compras em janeiro').per.de, '2026-01');
  const st = estado(); st.tx.push(...P.criar(st, { d: '2026-12-10', t: 'd', v: 90000, desc: 'Sofá', cat: 'casa', ac: 'cartao' }, 3).map((x, i) => ({ ...x, id: 's' + i })));
  assert.equal(le('casa em janeiro', st).per.de, '2027-01');
});
test('categoria no mês dá o mesmo que Relatórios, com cartão, parcela e estorno', () => {
  let s = 11; const rnd = k => (s = (s * 16807) % 2147483647) % k, cats = ['compras', 'casa', 'mercado', 'delivery'];
  for (const mesDia of [1, 5, 25]) {
    const st = estado([], { mesDia });
    for (let i = 0; i < 300; i++) st.tx.push(R.montarTx(st, { id: `r${mesDia}-${i}`, criado: i, t: 'd', d: R.somaDias('2026-05-01', rnd(238)), v: 1000 + rnd(20000), cat: cats[rnd(4)], desc: 'Loja ' + rnd(12), ac: rnd(2) ? 'cartao' : 'corrente' }));
    for (const c of st.tx.filter(x => x.ac === 'cartao').slice(0, 12)) st.tx.push(R.montarTx(st, { id: 'e' + c.id, criado: 1e6, t: 'r', d: R.somaDias(c.d, 9), v: 700, cat: 'reembolso', desc: 'Estorno · ' + c.desc, ac: 'cartao', est: c.id, orig: c.cat }));
    for (const [nome, m] of [['agosto', '2026-08'], ['outubro', '2026-10'], ['novembro', '2026-11']]) {
      let tudo = 0;
      for (const k of cats) { const r = Q.responder(le(`${C.cat(k)[1]} em ${nome}`, st), st, HOJE), h = A.historia(st, k, m, HOJE).at(-1); assert.deepEqual([r.saiu, r.xs.length], [h.v, h.itens], `${mesDia} ${k} ${m}`); tudo += h.v; }
      assert.equal(Q.responder(le('gastos em ' + nome, st), st, HOJE).saiu, tudo);
    }
  }
});
test('texto estranho não quebra', () => { for (const q of ['em em em', 'quanto gastei', '?', 'de novembro de', 'últimos 0 dias', 'últimos 999 dias', 'no cartão', '(em) [novembro] \\ *', 'nov/99', 'constructor em novembro']) { const p = le(q); if (p) Q.responder(p, st0, HOJE); } });
test('sugestões que erravam', () => {
  const c = d => C.sugerir(d)?.cat;
  assert.deepEqual([c('Mercado Pago'), c('MERCADO PAGO *PADARIA BELLA'), c('Posto de Saúde'), c('Tim Hortons'), c('Posto Shell'), c('TIM'), c('Mercado Livre'), c('Mercado Extra')], [undefined, 'mercado', 'saude', 'restaurante', 'transporte', 'casa', 'compras', 'mercado']);
});
