// Testes da busca. Rodar: node --test testes/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../js/busca.js';

const X = [['iFood', 'delivery', 4530], ['Padaria Bella', 'restaurante', 1890], ['Aluguel', 'casa', 145000], ['99', 'transporte', 2207], ['Amazon', 'compras', 123456]]
  .map(([desc, cat, v], i) => ({ id: 'b' + i, desc, cat, v }));
const nomes = q => B.buscar(q, X).xs.map(x => x.desc);

test('acha pelo valor, em qualquer jeito de escrever', () => {
  for (const q of ['45,30', '45.30', 'R$ 45,30', '45', '45,', '45,3']) assert.deepEqual(nomes(q), ['iFood'], q);
  for (const q of ['1.450', '1450', '1.450,00']) assert.deepEqual(nomes(q), ['Aluguel'], q);
  assert.deepEqual(nomes('1.234,56'), ['Amazon']);
  assert.deepEqual(nomes('45,31'), []);
  assert.deepEqual(nomes('99'), ['99']); // nome que é número continua valendo
});
test('nome e categoria continuam iguais', () => {
  assert.deepEqual(nomes('ifo'), ['iFood']);
  assert.deepEqual(nomes('delivery'), ['iFood']);
  assert.equal(nomes('').length, X.length);
});
test('erro de digitação mostra os parecidos, sem exagerar', () => {
  assert.deepEqual(B.buscar('padria', X), { xs: [X[1]], parecidos: true });
  assert.deepEqual(nomes('amzaon'), ['Amazon']);
  assert.deepEqual(nomes('alugeul'), ['Aluguel']);
  assert.deepEqual(nomes('farmacia'), []);
  assert.deepEqual(nomes('ifd'), []); // curta demais para adivinhar
  assert.equal(B.buscar('ifood', X).parecidos, false);
});
