// Quanto a previsão errou nos meses fechados
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/analise.js';
import * as R from '../js/regras.js';

let n = 0;
const novo = (o = {}) => ({ cfg: { criado: '2026-07-01', ini: { corrente: 0 }, cartao: null, faturasIni: {}, fixas: [], ...o }, tx: [] });
const tx = (st, d, v, o = {}) => { st.tx.push(R.montarTx(st, { id: 'e' + n++, d, t: 'd', v, desc: 'Loja', cat: 'outros', ac: 'corrente', ...o })); return st; };
const H = '2026-12-10', cheio = o => { const st = novo(o); [['07', 10000], ['08', 20000], ['09', 30000], ['10', 10000], ['11', 50000]].forEach(([m, v]) => { tx(st, `2026-${m}-05`, 77700); tx(st, `2026-${m}-20`, v); }); return st; };

test('compara o previsto naquele dia com o que saiu depois dele', () => {
  const es = A.erros(cheio(), H); // julho não tem mês anterior para prever
  assert.deepEqual(es.map(e => e.m), ['2026-08', '2026-09', '2026-10', '2026-11']);
  assert.deepEqual(es.map(e => e.previsto), [10000, 16875, 23750, 16250]); // (50% da média + 30% do último) / 80%
  assert.deepEqual(es.map(e => e.foi), [20000, 30000, 10000, 50000]); assert.ok(es.every(e => e.dif === e.foi - e.previsto && e.xs.reduce((a, x) => a + x.v, 0) === e.foi));
});
test('não espia: o que aconteceu depois não muda o que foi previsto antes', () => {
  const a = A.erros(cheio(), H), st = cheio(); tx(st, '2026-11-25', 999900); const b = A.erros(st, H);
  assert.equal(b.at(-1).previsto, a.at(-1).previsto); assert.equal(b.at(-1).foi, a.at(-1).foi + 999900); assert.deepEqual(b.slice(0, 3).map(e => e.dif), a.slice(0, 3).map(e => e.dif));
});
test('a previsão refeita é a mesma que o app mostrou naquele dia', () => {
  const st = cheio(), v = { ...st, tx: st.tx.filter(x => x.d <= '2026-11-10') }; assert.equal(A.erros(st, H).at(-1).previsto, A.previsao(v, '2026-11-10', ['corrente', 'cartao']).resto);
});
test('sem histórico não inventa; conta fixa e vale ficam fora; dia 30 pula fevereiro', () => {
  assert.deepEqual(A.erros(novo({ criado: '2026-12-01' }), H), []); assert.deepEqual(A.erros(novo({ criado: '2026-11-01' }), H), []);
  const st = cheio({ vale: true, fixas: [{ id: 'f', nome: 'Luz', cat: 'casa', ac: 'corrente', v: 5000, dia: 25, desde: '2026-07' }] }), foi = A.erros(st, H).at(-1).foi; tx(st, '2026-11-25', 5000, { desc: 'Luz' }); tx(st, '2026-11-26', 5000, { ac: 'vale' }); assert.equal(A.erros(st, H).at(-1).foi, foi);
  const f = novo({ criado: '2025-10-01' }); for (const m of ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02']) tx(f, m + '-15', 1000); assert.ok(!A.erros(f, '2026-03-30').some(e => e.m === '2026-02'));
});
test('extrato só da corrente: o cartão sem histórico não entra', () => {
  const st = novo({ criado: '2026-12-01', cartao: { fecha: 3, vence: 10 } }); for (const m of ['08', '09', '10', '11']) for (const d of ['02', '20']) tx(st, `2026-${m}-${d}`, 10000, { pre: true });
  tx(st, '2026-12-05', 90000, { ac: 'cartao' }); const es = A.erros(st, H); assert.deepEqual(es.map(e => [e.m, e.dif]), [['2026-09', 0], ['2026-10', 0], ['2026-11', 0]]);
});
