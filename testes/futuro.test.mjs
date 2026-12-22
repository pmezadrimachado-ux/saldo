// Testes do que vem pela frente: entradas do mês e compras parceladas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/regras.js';
import * as M from '../js/mes.js';
import * as A from '../js/analise.js';
import * as E from '../js/entradas.js';
import * as P from '../js/parcelas.js';
import { planejar } from '../js/carteira.js';

const e15 = { id: 'e1', nome: 'Adiantamento', cat: 'salario', ac: 'corrente', v: 190000, regra: 'antes', dia: 15, desde: '2026-12' };
const eU = { id: 'e2', nome: 'Salário', cat: 'salario', ac: 'corrente', v: 290000, regra: 'ultimo', dia: 31, desde: '2026-12' };
const estado = (o = {}) => ({ cfg: { criado: '2026-01-01', ini: { corrente: 100000 }, cartao: { fecha: 3, vence: 10, limite: 500000 }, faturasIni: {}, ...o }, tx: [] });
const add = (st, x) => { const y = R.montarTx(st, { cat: 'outros', desc: 'x', ac: 'corrente', ...x }); st.tx.push(y); return y; };

test('feriados: fixos e os que mudam com a Páscoa', () => {
  const f = E.feriados(2027);
  for (const d of ['2027-02-08', '2027-02-09', '2027-03-26', '2027-05-27', '2027-11-20', '2027-12-25']) assert.ok(f.has(d), d);
  assert.ok(E.feriados(2026).has('2026-04-03') && E.feriados(2024).has('2024-03-29') && E.feriados(2025).has('2025-04-18'));
});
test('dia 15 ou o dia útil anterior', () => {
  assert.equal(E.caiEm(e15, '2026-12'), '2026-12-15'); // terça
  assert.equal(E.caiEm(e15, '2026-08'), '2026-08-14'); // 15 é sábado
  assert.equal(E.caiEm(e15, '2026-11'), '2026-11-13'); // 15 é domingo e feriado
  assert.equal(E.caiEm({ ...e15, dia: 1 }, '2027-01'), '2026-12-31'); // volta para o mês anterior
  assert.equal(E.caiEm({ ...e15, regra: 'dia' }, '2026-08'), '2026-08-15');
});
test('último e quinto dia útil', () => {
  assert.equal(E.caiEm(eU, '2026-12'), '2026-12-31');
  assert.equal(E.caiEm(eU, '2027-01'), '2027-01-29');
  assert.equal(E.caiEm(eU, '2027-02'), '2027-02-26');
  assert.equal(E.caiEm({ ...eU, regra: 'quinto' }, '2027-01'), '2027-01-08'); // 1º é feriado
});
test('a entrada só pede um toque a partir da véspera, e some depois de confirmada', () => {
  const st = estado({ entradas: [e15, eU] });
  assert.equal(E.pendentes(st, '2026-12-13').length, 0);
  assert.equal(E.pendentes(st, '2026-12-14')[0].dias, 1);
  assert.equal(E.pendentes(st, '2026-12-18')[0].dias, -3);
  assert.equal(R.saldoLivre(st, '2026-12-18'), 100000); // sem confirmar, o saldo não sobe
  st.tx.push(E.receber(st, e15, '2026-12', '2026-12-18'));
  assert.equal(st.tx[0].d, '2026-12-15'); assert.equal(R.saldoLivre(st, '2026-12-18'), 290000);
  assert.equal(E.pendentes(st, '2026-12-18').length, 0);
  assert.equal(E.comecaEm(e15, '2026-12-21'), '2027-01'); assert.equal(E.comecaEm(eU, '2026-12-21'), '2026-12');
});
test('salário lançado à mão ou pelo extrato conta como recebido, sem duplicar', () => {
  const st = estado({ entradas: [e15, eU] });
  const a = add(st, { d: '2026-12-15', t: 'r', v: 191000, cat: 'salario', desc: 'REMUNERACAO' });
  add(st, { d: '2026-12-16', t: 'r', v: 190000, cat: 'extra', desc: 'Venda' });
  assert.deepEqual(E.vincular(st, '2026-12-21').map(x => [x.id, x.ent, x.entm]), [[a.id, 'e1', '2026-12']]);
  const s2 = estado({ entradas: [e15] }); add(s2, { d: '2026-12-15', t: 'r', v: 90000, cat: 'salario', desc: 'Outro' });
  assert.equal(E.vincular(s2, '2026-12-21').length, 0); assert.ok(E.candidata(s2, e15, '2026-12')); // na dúvida, pergunta
});
test('previsão conta salário e contas, e aponta o dia em que falta', () => {
  const st = estado({ entradas: [{ ...e15, desde: '2027-01' }, eU], faturasIni: { '2027-01': 450000 } });
  const p = A.proximas(st, '2026-12-21');
  assert.deepEqual(p.itens.map(x => [x.d, x.v, x.fica]), [['2026-12-31', -290000, 390000], ['2027-01-10', 450000, -60000], ['2027-01-15', -190000, 130000]]);
  assert.equal(p.entra, 480000); assert.equal(p.sai, 450000); assert.equal(p.pior.d, '2027-01-10'); assert.equal(p.pior.fica, -60000);
  assert.equal(A.proximas(estado({ entradas: [eU] }), '2026-12-21').pior, null);
});

test('parcelas: soma exata, uma por fatura, e só a que chegou mexe no saldo', () => {
  const st = estado(), h = '2026-12-21';
  assert.deepEqual(P.partes(10000, 3), [3334, 3333, 3333]);
  const xs = P.criar(st, { d: h, v: 120000, desc: 'Fogão', cat: 'casa' }, 10); st.tx.push(...xs);
  assert.equal(xs.length, 10); assert.equal(xs.reduce((a, x) => a + x.v, 0), 120000);
  assert.deepEqual([xs[0].comp, xs[1].comp, xs[9].comp], ['2027-01', '2027-02', '2027-10']);
  assert.deepEqual([xs[0].d, xs[1].d, xs[2].d], ['2026-12-21', '2027-01-21', '2027-02-21']);
  assert.equal(R.saldoLivre(st, h), 100000 - 12000); assert.equal(R.saldoLivre(st, '2027-01-21'), 100000 - 24000);
  assert.equal(R.situacaoCartao(st, h).disponivel, 500000 - 120000); // o limite fica preso inteiro
  assert.equal(A.ritmo(st, h).gasto, 12000); assert.equal(R.gastosPorCategoria(st, '2027-03').casa, 12000);
  assert.equal(R.situacaoCartao(st, h).total, 12000);
  assert.equal(M.sugerirFixas(st, '2027-03-22').length, 0); // parcela não é conta fixa
  assert.ok(R.lerBackup(JSON.parse(JSON.stringify(R.gerarBackup(st, h)))).ok);
});
test('compra no dia 31: meses curtos não pulam fatura', () => {
  const st = estado(), xs = P.criar(st, { d: '2027-01-31', v: 40000, desc: 'x', cat: 'casa' }, 4);
  assert.deepEqual(xs.map(x => [x.d, x.comp]), [['2027-01-31', '2027-03'], ['2027-02-28', '2027-04'], ['2027-03-31', '2027-05'], ['2027-04-30', '2027-06']].map(([d, c]) => [d, R.somaMeses(c, -1)]));
});
test('compra em andamento: só as que faltam, sem repetir a fatura do cadastro', () => {
  const st = estado(), xs = P.criar(st, { d: '2026-12-21', v: 100000, desc: 'TV', cat: 'compras' }, 10, 4);
  assert.deepEqual([xs.length, xs[0].pn, xs[0].comp, xs[5].comp, xs[0].v], [6, 5, '2027-01', '2027-06', 10000]);
  const s2 = estado({ faturasIni: { '2027-01': 80000 } }), ys = P.criar(s2, { d: '2026-12-21', v: 100000, desc: 'TV', cat: 'compras' }, 10, 4);
  assert.deepEqual([ys[0].pn, ys[0].comp, ys[0].d], [5, '2027-02', '2027-01-21']);
  assert.equal(P.criar(s2, { d: '2026-12-21', v: 100000, desc: 'TV', cat: 'compras' }, 10)[0].comp, '2027-01'); // compra nova entra na aberta
});
test('resumo: o que falta de cada compra e de cada fatura', () => {
  const st = estado(); st.tx.push(...P.criar(st, { d: '2026-12-21', v: 30000, desc: 'A', cat: 'casa' }, 3), ...P.criar(st, { d: '2026-10-10', v: 20000, desc: 'B', cat: 'casa' }, 2));
  assert.deepEqual(P.abertas(st, '2026-12-21').map(c => [c.desc, c.n, c.falta, c.prox.pn]), [['A', 3, 30000, 1]]);
  assert.deepEqual(P.porFatura(st, '2026-12-21').map(f => [f.comp, f.v]), [['2027-01', 10000], ['2027-02', 10000], ['2027-03', 10000]]);
});
test('Apple Pay reconhece a compra que você já lançou parcelada', () => {
  const st = estado({ caixa: { cartoes: { visa: 'cartao' }, vistos: [] } }); st.tx.push(...P.criar(st, { d: '2026-12-21', v: 120000, desc: 'Fogão', cat: 'casa' }, 10));
  const p = planejar(st, [{ id: 'c1', quando: '2026-12-21T10:00:00', valor: 'R$ 1.200,00', loja: 'Magalu', cartao: 'Visa' }]);
  assert.equal(p.novos.length, 0); assert.equal(p.casados[0].pn, 1);
});
