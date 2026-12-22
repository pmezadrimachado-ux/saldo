import test from 'node:test';
import assert from 'node:assert/strict';
import { planilha } from '../js/planilha.js';
import { sobrando } from '../js/copias.js';

const D = 864e5, c = (id, motivo = 'versao') => ({ id, quando: id, motivo });
test('ficam as 5 cópias mais novas, e a de apagar tudo some em 7 dias', () => {
  assert.deepEqual(sobrando([1, 2, 3, 4, 5, 6, 7].map(i => c(i)), 10), [2, 1]);
  assert.deepEqual(sobrando([c(1, 'apagar'), c(2)], 1 + 7 * D), []);
  assert.deepEqual(sobrando([c(1, 'apagar'), c(2)], 2 + 7 * D), [1]);
});
test('planilha: vírgula, sinal, transferência à parte e texto que parece fórmula', () => {
  const p = planilha({ tx: [
    { id: 'b', d: '2026-12-02', t: 'd', v: 123456, desc: '=SOMA(A1)', cat: 'x', ac: 'cartao', comp: '2027-01', par: 'p', pn: 1, pt: 3 },
    { id: 'a', d: '2026-12-01', t: 'r', v: 5, desc: 'Feira; "boa"', cat: 'x', ac: 'corrente' },
    { id: 'c', d: '2026-12-30', t: 't', v: 1000, desc: 'Fatura', cat: 'x', de: 'corrente', para: 'cartao', comp: '2026-12' },
    { id: 'd', d: '2026-12-03', t: 'a', v: 700, desc: 'Ajuste', cat: 'x', ac: 'cartao', comp: '2027-01' },
  ] }, '2026-12-22', () => 'Casa').replace('\ufeff', '').trim().split('\r\n');
  assert.equal(p[1], '01/12/2026;Entrada;"Feira; ""boa""";Casa;Corrente;0,05;;;;');
  assert.equal(p[2], "02/12/2026;Gasto;'=SOMA(A1);Casa;Cartão;-1234,56;;01/2027;1 de 3;");
  assert.equal(p[3], '03/12/2026;Ajuste;Ajuste;Casa;Cartão;-7,00;;01/2027;;');
  assert.equal(p[4], '30/12/2026;Transferência;Fatura;Casa;Corrente para Cartão;;10,00;12/2026;;Agendado');
});
