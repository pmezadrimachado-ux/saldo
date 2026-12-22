import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/analise.js';
import * as R from '../js/regras.js';

const cfg = (o = {}) => ({ criado: '2026-01-01', ini: { corrente: 100000 }, cartao: { fecha: 3, vence: 10 }, faturasIni: {}, fixas: [], ...o });
let n = 0;
const tx = (st, d, t, v, o = {}) => { st.tx.push(R.montarTx(st, { id: 'x' + n++, d, t, v, desc: 'Loja', cat: 'outros', ac: 'corrente', ...o })); return st; };
const novo = o => ({ cfg: cfg(o), tx: [] });

test('ritmo compara até o mesmo dia e projeta com o resto normal', () => {
  const st = novo({ criado: '2026-09-01' });
  for (const m of ['09', '10', '11']) { tx(st, `2026-${m}-05`, 'd', 10000); tx(st, `2026-${m}-25`, 'd', 30000); }
  tx(st, '2026-12-04', 'd', 25000);
  const r = A.ritmo(st, '2026-12-10');
  assert.equal(r.gasto, 25000); assert.equal(r.normal[9], 10000); assert.equal(r.normal[30], 40000);
  assert.equal(r.dif, 15000); assert.equal(r.fecha, 55000); assert.equal(r.lugar, 'caro');
});
test('compra no cartão conta no dia da compra, e conta fixa fica fora', () => {
  const st = novo({ fixas: [{ id: 'f', nome: 'Aluguel', cat: 'casa', ac: 'corrente', v: 90000, dia: 5, desde: '2026-12' }] });
  tx(st, '2026-12-05', 'd', 5000, { ac: 'cartao' }); tx(st, '2026-12-05', 'd', 90000, { desc: 'Aluguel', fix: 'f', fixm: '2026-12' });
  tx(st, '2026-11-05', 'd', 90000, { desc: 'ALUGUEL' });
  const r = A.ritmo(st, '2026-12-10');
  assert.equal(r.gasto, 5000); assert.equal(r.normal[30], 0);
});
test('app novo com extrato antigo: compara só a corrente e diz quando o cartão entra', () => {
  const st = novo({ criado: '2026-12-17' });
  for (const m of ['09', '10', '11']) { st.tx.push({ id: 'p' + m, d: `2026-${m}-02`, t: 'd', v: 20000, desc: 'Feira', cat: 'mercado', ac: 'corrente', pre: true }); }
  tx(st, '2026-12-18', 'd', 50000, { ac: 'cartao' }); tx(st, '2026-12-18', 'd', 1000);
  const r = A.ritmo(st, '2026-12-21');
  assert.deepEqual(r.base.contas, ['corrente']); assert.deepEqual(r.base.fora, ['cartao']); assert.equal(r.base.entra, '2027-02');
  assert.equal(r.gasto, 1000); assert.equal(r.geral, 51000);
});
test('sem mês completo, não inventa comparação', () => {
  const st = novo({ criado: '2026-12-17' }); tx(st, '2026-12-18', 'd', 1000);
  assert.equal(A.base(st, '2026-12-21'), null); assert.equal(A.ritmo(st, '2026-12-21').normal, null); assert.equal(A.mudancas(st, '2026-12-21'), null);
});
test('mudanças: valor, número de compras e loja que mais aparece', () => {
  const st = novo({ criado: '2026-09-01' });
  for (const m of ['09', '10', '11']) { tx(st, `2026-${m}-05`, 'd', 9000, { cat: 'delivery' }); tx(st, `2026-${m}-06`, 'd', 6000, { cat: 'lazer' }); }
  for (const d of ['02', '03', '04']) tx(st, `2026-12-${d}`, 'd', 8000, { cat: 'delivery', desc: 'iFood' });
  const m = A.mudancas(st, '2026-12-10');
  assert.equal(m[0].k, 'delivery'); assert.equal(m[0].dif, 15000); assert.equal(m[0].n, 3); assert.equal(m[0].nNormal, 1); assert.equal(m[0].loja, 'iFood');
  assert.equal(m.reduce((a, x) => a + x.dif, 0), A.ritmo(st, '2026-12-10').dif);
});
test('uma compra rara não muda o normal', () => {
  const st = novo({ criado: '2026-09-01' });
  for (const m of ['09', '10', '11']) tx(st, `2026-${m}-05`, 'd', 10000, { cat: 'lazer' });
  tx(st, '2026-10-06', 'd', 300000, { cat: 'lazer', desc: 'Passagem' }); tx(st, '2026-12-05', 'd', 10000, { cat: 'lazer' });
  assert.equal(A.ritmo(st, '2026-12-10').dif, 0); assert.equal(A.mudancas(st, '2026-12-10')[0].dif, 0);
});
test('próximas: fatura e fixas em ordem, e o que fica bate com a corrente', () => {
  const st = novo({ fixas: [{ id: 'f', nome: 'Aluguel', cat: 'casa', ac: 'corrente', v: 30000, dia: 5, desde: '2026-12' }] });
  tx(st, '2026-12-05', 'd', 30000, { desc: 'Aluguel', fix: 'f', fixm: '2026-12' }); tx(st, '2026-12-20', 'd', 20000, { ac: 'cartao' });
  const p = A.proximas(st, '2026-12-21');
  assert.deepEqual(p.itens.map(x => [x.tipo, x.d]), [['fixa', '2027-01-05'], ['fatura', '2027-01-10']]);
  assert.equal(p.corrente, 70000); assert.equal(p.fica, 20000);
});
test('fechamento inclui a fatura de antes do Saldo, sem contar duas vezes', () => {
  const st = novo({ criado: '2026-12-17', faturasIni: { '2027-01': 40000 } });
  st.tx.push({ id: 'pf', d: '2026-11-10', t: 't', v: 15000, desc: 'Fatura', cat: 'fatura', de: 'corrente', para: 'cartao', comp: '2026-11', pre: true });
  tx(st, '2026-12-18', 'd', 1000, { ac: 'cartao' });
  tx(st, '2027-01-10', 't', 41000, { cat: 'fatura', de: 'corrente', para: 'cartao', comp: '2027-01' });
  assert.equal(A.fechamento(st, '2026-11').saiu, 15000);
  assert.equal(A.fechamento(st, '2027-01').saiu, 41000);
});
test('média mensal ignora o mês que ainda não fechou', () => {
  const st = novo();
  tx(st, '2026-10-02', 'd', 10000); tx(st, '2026-11-02', 'd', 20000); tx(st, '2026-12-02', 'd', 90000);
  const e = A.evolucao(st, '2026-12', '2026-12-10'); assert.equal(e.media, 15000); assert.equal(e.meses.length, 3);
});
test('dia sem lançamento aparece até você dizer que não gastou', () => {
  const st = novo(); tx(st, '2026-12-20', 'd', 100); tx(st, '2026-12-18', 'd', 100);
  assert.equal(A.diaEsquecido(st, '2026-12-21'), '2026-12-19');
  st.cfg.semGasto = ['2026-12-19']; assert.equal(A.diaEsquecido(st, '2026-12-21'), null);
});
test('contas a vencer: o agendado sai da previsão no dia dele, e a entrada agendada soma', () => {
  const st = novo();
  tx(st, '2027-01-04', 'd', 30000, { desc: 'Boleto' }); tx(st, '2027-01-05', 'r', 50000, { desc: 'Salário', cat: 'salario' });
  tx(st, '2027-03-05', 'd', 99999, { desc: 'Longe' });
  const p = A.proximas(st, '2026-12-21');
  assert.equal(p.corrente, 100000); assert.deepEqual(p.itens.map(x => [x.tipo, x.v, x.fica]), [['agendado', 30000, 70000], ['agendado', -50000, 120000]]);
});
test('fatura com pagamento agendado não conta duas vezes', () => {
  const st = novo({ faturasIni: { '2027-01': 40000 } });
  tx(st, '2027-01-08', 't', 40000, { de: 'corrente', para: 'cartao', comp: '2027-01', cat: 'fatura' });
  const p = A.proximas(st, '2026-12-21'); assert.equal(p.itens.length, 1); assert.equal(p.fica, 60000);
});
test('compra estornada sai da montanha, da categoria e da loja', () => {
  const st = novo(); tx(st, '2026-12-10', 'd', 9000, { ac: 'cartao', cat: 'compras', desc: 'Amazon' }); tx(st, '2026-12-11', 'd', 1000, { ac: 'cartao' });
  tx(st, '2026-12-12', 'r', 9000, { ac: 'cartao', cat: 'reembolso', desc: 'Estorno', est: st.tx[0].id, orig: 'compras' });
  assert.equal(A.ritmo(st, '2026-12-21').gasto, 1000);
  assert.deepEqual(A.ranking(st, '2027-01', 'cat', '2026-12-21').map(c => [c.k, c.v]), [['outros', 1000]]);
  assert.deepEqual(A.ranking(st, '2027-01', 'loja', '2026-12-21').map(c => [c.k, c.v]), [['loja', 1000]]);
  assert.equal(A.fechamento(st, '2027-01').saiu, 1000);
});
test('previsão: média ponderada de 3 meses, último mês e mesmo mês do ano passado', () => {
  const st = novo({ criado: '2025-01-01' }), g = { '2025-12': 100000, '2026-09': 10000, '2026-10': 20000, '2026-11': 60000 };
  for (const [m, v] of Object.entries(g)) { tx(st, `${m}-05`, 'd', 99900); tx(st, `${m}-25`, 'd', v); }
  tx(st, '2026-12-05', 'd', 7000);
  const r = A.ritmo(st, '2026-12-21'), p = r.previsao; // 50% de 300 + 30% de 600 + 20% de 1000
  assert.equal(p.resto, 53000); assert.equal(r.fecha, 60000); assert.deepEqual(p.partes.map(x => x.v), [30000, 60000, 100000]);
  assert.equal(r.prev.length, 31); assert.equal(r.prev[20], 7000); assert.equal(r.prev[23], 7000); assert.equal(r.prev[24], 60000);
});
test('previsão sem o ano passado: os pesos se redistribuem', () => {
  const st = novo();
  for (const [m, v] of [['09', 10000], ['10', 20000], ['11', 60000]]) tx(st, `2026-${m}-25`, 'd', v);
  const p = A.previsao(st, '2026-12-21');
  assert.deepEqual(p.partes.map(x => x.k), ['media', 'ultimo']); assert.equal(p.resto, Math.round((.5 * 30000 + .3 * 60000) / .8));
  assert.equal(A.previsao(st, '2026-12-31').resto, 0);
});
test('previsão: mês curto usa o fim do mês, e o agendado não conta duas vezes', () => {
  const st = novo({ criado: '2025-10-01' });
  tx(st, '2026-02-28', 'd', 10000); tx(st, '2026-01-31', 'd', 10000); tx(st, '2025-12-31', 'd', 10000);
  assert.equal(A.previsao(st, '2026-03-20').resto, 10000);
  tx(st, '2026-03-25', 'd', 4000); assert.equal(A.previsao(st, '2026-03-20').resto, 10000);
  tx(st, '2026-03-26', 'd', 9000); assert.equal(A.previsao(st, '2026-03-20').resto, 13000);
});
test('fim do mês: saldo menos gastos e contas, mais o salário, e a conta fecha', () => {
  const st = novo({ cartao: null, ini: { corrente: 200000 }, fixas: [{ id: 'f', nome: 'Luz', cat: 'casa', ac: 'corrente', v: 11850, dia: 27, desde: '2026-12' }],
    entradas: [{ id: 'e', nome: 'Salário', cat: 'salario', ac: 'corrente', v: 290000, regra: 'ultimo', dia: 31, desde: '2026-12' }] });
  for (const m of ['09', '10', '11']) tx(st, `2026-${m}-25`, 'd', 20000);
  const antes = R.saldoLivre(st, '2026-12-21'), f = A.fimDoMes(st, '2026-12-21');
  assert.equal(f.saldo, antes); assert.equal(f.gastos, 20000); assert.equal(f.contas, 11900); assert.equal(f.entra, 290000);
  assert.equal(f.fim, antes - 20000 - 11900 + 290000);
  tx(st, '2026-12-24', 'd', 5000); const g = A.fimDoMes(st, '2026-12-21'); // agendar um gasto que já estava previsto não muda o fim
  assert.equal(g.agendado, -5000); assert.equal(g.gastos, 15000); assert.equal(g.fim, f.fim);
});
