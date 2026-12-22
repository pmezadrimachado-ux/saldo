// Testes de repetir gasto. Rodar: node --test testes/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/analise.js';

const HOJE = '2026-12-22';
let n = 0;
const g = (d, desc, v, mais = {}) => ({ id: 'r' + n, criado: ++n, d: `2026-${d}`, t: 'd', v, desc, cat: 'transporte', ac: 'corrente', ...mais });
const st = (tx, cfg = {}) => ({ cfg: { v: 1, criado: '2026-06-01', ini: {}, fixas: [], ...cfg }, tx });
const nomes = s => A.repetidos(s, HOJE).map(r => r.x.desc);
const tres = (desc, v, mais) => ['12-10', '12-14', '12-18'].map((d, i) => g(d, desc, Array.isArray(v) ? v[i] : v, mais));

test('precisa de 3 dias diferentes nos últimos 60', () => {
  assert.deepEqual(nomes(st(tres('Metrô', 520))), ['Metrô']);
  assert.deepEqual(nomes(st(tres('Metrô', 520).slice(1))), []);
  assert.deepEqual(nomes(st([g('12-18', 'Metrô', 520), g('12-18', 'Metrô', 520), g('12-14', 'Metrô', 520)])), []);
  assert.deepEqual(nomes(st([g('08-01', 'Metrô', 520), g('08-02', 'Metrô', 520), g('12-14', 'Metrô', 520)])), []);
  assert.deepEqual(A.repetidos(st([]), HOJE), []);
});
test('só traz o valor quando ele costuma ser o mesmo', () => {
  const v = vs => A.repetidos(st(tres('Metrô', vs)), HOJE)[0].v;
  assert.equal(v([520, 520, 520]), 520);
  assert.equal(v([520, 900, 520]), 520);
  assert.equal(v([520, 520, 560]), 0); // o preço mudou agora: melhor digitar
  assert.equal(v([4100, 5200, 6300]), 0);
});
test('fica fora o que já entra sozinho', () => {
  assert.deepEqual(nomes(st(tres('Spotify', 2390, { fix: 'f1', fixm: '2026-12' }))), []);
  assert.deepEqual(nomes(st(tres('Aluguel', 100), { fixas: [{ id: 'f', nome: 'Aluguel', ac: 'corrente' }] })), []);
  assert.deepEqual(nomes(st(tres('TV', 100, { ac: 'cartao', par: 'p', pn: 1, pt: 3 }))), []);
  assert.deepEqual(nomes(st(tres('iFood', 100, { car: 'k', loja: 'IFOOD' }))), []);
  assert.deepEqual(nomes(st(tres('Gastos sem detalhe', 100))), []);
  assert.deepEqual(nomes(st(tres('Venda', 100, { t: 'r' }))), []);
});
test('junta o nome escrito diferente e usa o lançamento mais novo', () => {
  const r = A.repetidos(st([g('12-10', 'padaria', 800), g('12-14', 'Padaria', 900, { cat: 'mercado' }), g('12-18', 'Padaria', 950, { cat: 'restaurante', ac: 'vale' })]), HOJE);
  assert.equal(r.length, 1); assert.equal(r[0].x.cat, 'restaurante'); assert.equal(r[0].x.ac, 'vale');
});
test('no máximo 3, o recente na frente, e o agendado não conta', () => {
  const velho = ['10-25', '10-28', '11-01'].map(d => g(d, 'Velho', 100));
  assert.deepEqual(nomes(st([...velho, ...tres('A', 1)])), ['A', 'Velho']);
  assert.equal(nomes(st([...velho, ...tres('A', 1), ...tres('B', 1), ...tres('C', 1)])).length, 3);
  assert.deepEqual(nomes(st([g('12-18', 'X', 1), g('12-20', 'X', 1), g('12-28', 'X', 1)])), []);
});
