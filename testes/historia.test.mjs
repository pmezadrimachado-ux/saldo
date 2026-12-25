// Testes da história de uma categoria: mês a mês e contra os meses completos de antes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/regras.js';
import * as P from '../js/parcelas.js';
import * as A from '../js/analise.js';

const HOJE = '2026-12-25', MESES = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const estado = (o = {}) => ({ cfg: { criado: '2026-01-01', ini: { corrente: 100000 }, cartao: null, faturasIni: {}, fixas: [], ...o }, tx: [] });
let n = 0;
const add = (st, x) => { const y = R.montarTx(st, { id: 't' + ++n, criado: n, t: 'd', cat: 'compras', desc: 'Loja', ac: 'corrente', ...x }); st.tx.push(y); return y; };
const cartao = { fecha: 3, vence: 10, limite: 500000 };
const com = vs => { const st = estado(); vs.forEach((v, i) => { if (v) add(st, { d: MESES[i] + '-10', v }); }); return st; };

test('igual ao ranking de Meses em cada mês, com cartão, parcela, fixa e estorno', () => {
  const st = estado({ cartao, fixas: [{ id: 'f1', nome: 'Aluguel', cat: 'casa', ac: 'corrente', v: 145000, dia: 5, desde: '2026-08' }] });
  let s = 5; const rnd = k => (s = (s * 16807) % 2147483647) % k;
  for (let i = 0; i < 150; i++) add(st, { d: R.somaDias('2026-06-01', rnd(205)), v: 1000 + rnd(30000), cat: ['compras', 'casa', 'mercado'][rnd(3)], desc: 'Loja ' + rnd(9), ac: rnd(2) ? 'cartao' : 'corrente' });
  for (const m of MESES) add(st, { d: m + '-05', v: 145000, cat: 'casa', desc: 'Aluguel' });
  st.tx.push(...P.criar(st, { d: '2026-08-15', t: 'd', v: 90000, desc: 'Sofá', cat: 'casa', ac: 'cartao' }, 4).map((x, i) => ({ ...x, id: 'sofa' + i })));
  const c = st.tx.find(x => x.ac === 'cartao' && x.cat === 'casa' && !x.par); add(st, { d: '2026-10-20', t: 'r', v: 500, ac: 'cartao', orig: 'casa', est: c.id });
  for (const k of ['compras', 'casa', 'mercado']) for (const h of A.historia(st, k, '2026-12', HOJE)) {
    const r = A.ranking(st, h.mes, 'cat', HOJE).find(c => c.k === k);
    assert.equal(h.v, r?.v || 0, `${k} ${h.mes}`); assert.equal(h.fixas + h.parc + h.soltas, h.v);
  }
  const casa = A.historia(st, 'casa', '2026-12', HOJE); assert.ok(casa.every(m => m.fixas === 145000)); assert.deepEqual(casa.map(m => m.parc), [0, 0, 22500, 22500, 22500, 22500]);
});
test('o mês mais caro, o mais leve e o comum', () => {
  assert.equal(A.contraAntes(com([200, 210, 220, 230, 400]), 'compras', '2026-11', HOJE).tom, 'caro');
  assert.equal(A.contraAntes(com([200, 210, 220, 230, 100]), 'compras', '2026-11', HOJE).tom, 'leve');
  const r = A.contraAntes(com([200, 210, 220, 230, 215]), 'compras', '2026-11', HOJE); assert.deepEqual([r.tom, r.q, r.mn, r.mx], ['comum', 4, 200, 230]);
  assert.equal(A.contraAntes(com([20000, 20000, 20000, 20000, 20001]), 'compras', '2026-11', HOJE).tom, 'comum'); // centavos não mudam o mês
});
test('mês em andamento pode ser o mais caro, mas nunca o mais leve', () => {
  assert.equal(A.contraAntes(com([200, 210, 220, 230, 215, 10]), 'compras', '2026-12', HOJE).tom, 'aberto');
  assert.equal(A.contraAntes(com([200, 210, 220, 230, 215, 900]), 'compras', '2026-12', HOJE).tom, 'caro');
});
test('com menos de 3 meses completos, não julga', () => {
  const st = com([0, 0, 0, 200, 210, 900]), r = A.contraAntes(st, 'compras', '2026-12', HOJE);
  assert.deepEqual([r.tom, r.antes, r.q], ['pouco', null, 2]);
  const novo = estado({ criado: '2026-10-20' }); for (const m of MESES.slice(3)) add(novo, { d: m + '-22', v: 100 });
  assert.equal(A.historia(novo, 'compras', '2026-12', HOJE).find(m => m.mes === '2026-10').cheio, false); // começou no meio do mês
});
test('mês sem gasto conta como zero, e a média de vezes também', () => {
  const st = com([300, 0, 0, 300, 0]); add(st, { d: '2026-08-02', v: 100, cat: 'mercado' });
  const r = A.contraAntes(st, 'compras', '2026-11', HOJE); assert.deepEqual([r.mn, r.at.v, r.at.itens, r.tom, r.antes.n, r.antes.cada], [0, 0, 0, 'comum', .5, 300]);
  assert.equal(A.contraAntes(st, 'lazer', '2026-11', HOJE).at.v, 0);
});
test('vezes e valor de cada uma não contam aluguel nem parcela', () => {
  const st = estado({ cartao, fixas: [{ id: 'f1', nome: 'Aluguel', cat: 'casa', ac: 'corrente', v: 145000, dia: 5, desde: '2026-07' }] });
  for (const m of MESES) { add(st, { d: m + '-05', v: 145000, cat: 'casa', desc: 'Aluguel' }); add(st, { d: m + '-12', v: 3000, cat: 'casa' }); add(st, { d: m + '-13', v: 5000, cat: 'casa' }); }
  const { at, antes } = A.contraAntes(st, 'casa', '2026-11', HOJE); assert.deepEqual([at.n, at.soltas, at.fixas, antes.n, antes.cada, antes.fixas], [2, 8000, 145000, 2, 4000, 145000]);
});
test('app sem nada: sem meses e sem erro', () => {
  const st = estado(); assert.deepEqual(A.historia(st, 'compras', '2026-12', HOJE), []); assert.equal(A.contraAntes(st, 'compras', '2026-12', HOJE).tom, 'pouco');
});
