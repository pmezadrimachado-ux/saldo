// Avisos com faixa e "dá até o salário?"
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/analise.js';
import * as R from '../js/regras.js';

const cfg = (o = {}) => ({ criado: '2026-06-01', ini: { corrente: 100000 }, cartao: { fecha: 3, vence: 10 }, faturasIni: {}, fixas: [], ...o });
let n = 0;
const tx = (st, d, t, v, o = {}) => { st.tx.push(R.montarTx(st, { id: 'f' + n++, d, t, v, desc: 'Loja', cat: 'outros', ac: 'corrente', ...o })); return st; };
const novo = o => ({ cfg: cfg(o), tx: [] });
const H = '2026-12-10';
const meses = (st, vs) => vs.forEach((v, i) => tx(st, `2026-${String(6 + i).padStart(2, '0')}-05`, 'd', v));

test('mês: só avisa fora da faixa dos 6 meses anteriores', () => {
  for (const [v, l] of [[9000, 'leve'], [10000, 'comum'], [25000, 'comum'], [30000, 'comum'], [30100, 'caro']]) {
    const st = novo(); meses(st, [10000, 30000, 15000, 12000, 20000, 18000]); tx(st, '2026-12-04', 'd', v);
    const r = A.ritmo(st, H); assert.equal(r.lugar, l, `${v}`); assert.equal(r.baixa[9], 10000); assert.equal(r.alta[9], 30000); assert.equal(r.base.meses.length, 6);
  }
});
test('mês: sem 3 meses, ou antes do dia 6, não julga', () => {
  const st = novo({ criado: '2026-10-01' }); tx(st, '2026-10-05', 'd', 1000); tx(st, '2026-11-05', 'd', 1000); tx(st, '2026-12-02', 'd', 90000);
  const r = A.ritmo(st, H); assert.equal(r.lugar, null); assert.equal(r.alta, null); assert.equal(r.normal[9], 1000); assert.equal(A.mudancas(st, H), null);
  const s2 = novo(); meses(s2, [1000, 1000, 1000, 1000, 1000, 1000]); tx(s2, '2026-12-02', 'd', 90000);
  assert.equal(A.ritmo(s2, '2026-12-05').lugar, null); assert.equal(A.mudancas(s2, '2026-12-05'), null); assert.equal(A.ritmo(s2, '2026-12-06').lugar, 'caro');
});
test('categoria: só é notável fora da faixa dela', () => {
  const st = novo(); for (const [i, v] of [5000, 20000, 9000, 9000, 9000, 9000].entries()) tx(st, `2026-${String(6 + i).padStart(2, '0')}-05`, 'd', v, { cat: 'lazer' });
  tx(st, '2026-12-04', 'd', 18000, { cat: 'lazer' }); assert.equal(A.mudancas(st, H)[0].notavel, false);
  tx(st, '2026-12-05', 'd', 5000, { cat: 'lazer' }); assert.equal(A.mudancas(st, H)[0].notavel, true);
});
const rotina = (st, de, ate, v, o) => { for (let d = de; d <= ate; d = R.somaDias(d, 1)) tx(st, d, 'd', v, o); return st; };
test('semana: a compra rara fica à parte e a soma fecha', () => {
  const st = rotina(novo({ criado: '2026-09-01' }), '2026-09-01', H, 3000); tx(st, '2026-12-08', 'd', 39000, { desc: 'Tênis' });
  const w = A.semana(st, H); assert.equal(w.total, 60000); assert.equal(w.rotina, 21000); assert.deepEqual(w.raras.map(x => x.desc), ['Tênis']); assert.equal(w.lugar, 'comum'); assert.equal(w.n, 8);
  assert.equal(w.dias.reduce((a, x) => a + x.v + x.rara, 0), w.total);
  tx(st, H, 'd', 5000); assert.equal(A.semana(st, H).lugar, 'cara');
  const s2 = rotina(novo({ criado: '2026-11-20' }), '2026-11-20', H, 3000); assert.equal(A.semana(s2, H).lugar, null);
});
const ent = (o = {}) => ({ id: 'e1', nome: 'Salário', cat: 'salario', ac: 'corrente', v: 300000, regra: 'dia', dia: 20, desde: '2026-12', ...o });
test('até o salário: conta fecha e o estado segue a rotina', () => {
  const faz = (ini, o = {}) => rotina(novo({ criado: '2026-11-01', ini: { corrente: ini + 40 * 3000 }, entradas: [ent()], fixas: [{ id: 'l', nome: 'Luz', cat: 'casa', ac: 'corrente', v: 10000, dia: 15, desde: '2026-12' }, { id: 'n', nome: 'Net', cat: 'casa', ac: 'corrente', v: 7000, dia: 20, desde: '2026-12' }], ...o }), '2026-11-01', H, 3000);
  const l = A.ateEntrada(faz(60000), H); // 60000 de saldo, menos a luz; a net vence no dia do salário
  assert.equal(l.ate, '2026-12-19'); assert.equal(l.dias, 10); assert.equal(l.saldo, 60000); assert.equal(l.contas, 10000); assert.equal(l.v, 50000); assert.equal(l.comum, 3000);
  assert.equal(l.estado, 'chega'); assert.equal(l.sobra, 20000);
  assert.equal(A.ateEntrada(faz(42000), H).estado, 'justo');
  const f = A.ateEntrada(faz(31000), H); assert.equal(f.estado, 'falta'); assert.equal(f.dura, 7); assert.equal(f.porDia, 2000);
  assert.equal(A.ateEntrada(faz(10000), H).estado, 'nada');
  assert.equal(A.ateEntrada(faz(60000, { entradas: [] }), H), null);
});
test('até o salário: o de hoje sem confirmar e a entrada pequena entram na conta', () => {
  const st = rotina(novo({ criado: '2026-11-01', ini: { corrente: 120000 }, entradas: [ent({ dia: 10 }), ent({ id: 'e2', nome: 'Aluguel da vaga', cat: 'extra', v: 20000, dia: 15 })] }), '2026-11-01', H, 3000);
  const l = A.ateEntrada(st, H); assert.equal(l.prox.d, '2027-01-10'); assert.equal(l.entra, 320000); assert.equal(l.v, 320000); assert.deepEqual(l.antes.map(x => x.e.id), ['e1', 'e2']);
});
test('rotina por dia: precisa de 2 semanas em cada conta e ignora a compra rara', () => {
  const st = rotina(novo({ criado: '2026-11-27' }), '2026-11-27', H, 3000); assert.equal(A.gastoComum(st, H), null);
  const s2 = rotina(novo({ criado: '2026-11-26' }), '2026-11-26', H, 3000); assert.equal(A.gastoComum(s2, H), 3000);
  const s3 = rotina(novo({ criado: '2026-10-01' }), '2026-10-01', H, 3000); tx(s3, '2026-12-01', 'd', 90000, { ac: 'cartao' }); assert.equal(A.gastoComum(s3, H), 3000);
});
test('lugares: junta o mesmo nome, exige 3 vezes, ordena por vezes e deixa a conta fixa fora', () => {
  const st = novo({ fixas: [{ id: 'g', nome: 'Academia', cat: 'saude', ac: 'corrente', v: 5000, dia: 5, desde: '2026-12' }] });
  for (const d of ['2026-11-13', '2026-11-20', '2026-12-01', H]) tx(st, d, 'd', 2000, { desc: d < '2026-12' ? 'PADARIA' : 'Padaria' });
  for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) { tx(st, d, 'd', 9000, { desc: 'Mercado' }); tx(st, d, 'd', 5000, { desc: 'Academia' }); }
  tx(st, '2026-11-12', 'd', 2000, { desc: 'Padaria' }); tx(st, '2026-12-04', 'd', 500, { desc: 'Banca' }); tx(st, '2026-12-05', 'd', 500, { desc: 'Banca' });
  const l = A.lugares(st, H); assert.deepEqual(l.map(x => [x.k, x.n, x.v, x.media]), [['padaria', 4, 8000, 2000], ['mercado', 3, 27000, 9000]]); // 12/11 já é a 29ª data para trás
});
