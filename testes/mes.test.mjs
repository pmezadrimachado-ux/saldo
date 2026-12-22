// Testes da fase 2: mês financeiro, contas fixas, orçamento e categorias.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/regras.js';
import * as M from '../js/mes.js';
import * as C from '../js/categorias.js';

let n = 0;
const estado = (cfg = {}) => ({ cfg: { criado: '2026-12-01', ini: { corrente: 500000 }, cartao: { fecha: 3, vence: 10 }, faturasIni: {}, ...cfg }, tx: [] });
const add = (st, d, v, desc, cat = 'casa', ac = 'corrente', extra = {}) => { const x = R.montarTx(st, { id: 'x' + ++n, d, t: 'd', v, ac, desc, cat, ...extra }); st.tx.push(x); return x; };
const luz = { id: 'luz', nome: 'Luz', cat: 'casa', ac: 'corrente', v: 12000, dia: 25, varia: true, desde: '2026-12' };
const alug = { id: 'alug', nome: 'Aluguel', cat: 'casa', ac: 'corrente', v: 185000, dia: 5, desde: '2027-01' };
const net = { id: 'net', nome: 'Netflix', cat: 'assinaturas', ac: 'cartao', v: 4490, dia: 28, desde: '2026-12' };

test('mês financeiro: leva o nome do mês com mais dias', () => {
  assert.equal(R.mesFin('2026-12-31', {}), '2026-12');
  assert.equal(R.mesFin('2027-01-04', { mesDia: 5 }), '2026-12');
  assert.equal(R.mesFin('2027-01-05', { mesDia: 5 }), '2027-01');
  assert.equal(R.mesFin('2026-12-25', { mesDia: 25 }), '2027-01');
  assert.equal(R.mesFin('2026-12-24', { mesDia: 25 }), '2026-12');
  assert.deepEqual(R.periodo('2026-12', {}), { de: '2026-12-01', ate: '2026-12-31' });
  assert.deepEqual(R.periodo('2026-12', { mesDia: 5 }), { de: '2026-12-05', ate: '2027-01-04' });
  assert.deepEqual(R.periodo('2027-01', { mesDia: 25 }), { de: '2026-12-25', ate: '2027-01-24' });
});

test('todo dia cai dentro do período do seu mês, para qualquer início', () => {
  for (let ini = 1; ini <= 28; ini++) for (let d = '2027-12-20'; d < '2028-04-05'; d = R.somaDias(d, 1)) {
    const p = R.periodo(R.mesFin(d, { mesDia: ini }), { mesDia: ini });
    assert.ok(p.de <= d && d <= p.ate, `${ini} ${d}`);
  }
});

test('cartão pesa no mês financeiro em que a fatura vence', () => {
  const st = estado({ mesDia: 15 });
  const x = add(st, '2026-12-10', 1000, 'Loja', 'compras', 'cartao'); // vence 10 jan
  assert.equal(x.comp, '2027-01');
  assert.equal(R.mesDoGasto(x, st.cfg), '2026-12'); // 15 dez a 14 jan
  assert.equal(R.resumoMes(st, '2026-12').saiu, 1000);
});

test('contas fixas: lembra 3 dias antes, cobra atrasadas e respeita o início', () => {
  const st = estado({ fixas: [luz, alug] });
  assert.equal(M.pendentes(st, '2026-12-21').length, 0);
  assert.deepEqual(M.pendentes(st, '2026-12-22').map(p => [p.f.id, p.dias]), [['luz', 3]]);
  assert.deepEqual(M.pendentes(st, '2027-01-02').map(p => [p.f.id, p.m, p.dias]), [['luz', '2026-12', -8], ['alug', '2027-01', 3]]);
  st.tx.push(M.lancarFixa(st, luz, '2026-12', '2027-01-02'));
  assert.equal(st.tx[0].d, '2026-12-25');
  assert.deepEqual(M.pendentes(st, '2027-01-02').map(p => p.f.id), ['alug']);
  st.cfg.fixas = [luz, { ...alug, pulos: ['2027-01'] }];
  assert.equal(M.pendentes(st, '2027-01-02').length, 0);
  assert.deepEqual(M.fixasDoMes(st, '2026-12').map(p => p.estado), ['depois', 'lancada']);
});

test('dia 31 cai no último dia dos meses curtos', () => {
  assert.equal(M.venceEm({ dia: 31 }, '2027-02'), '2027-02-28');
  assert.equal(M.comecaEm(5, '2026-12-21'), '2027-01');
  assert.equal(M.comecaEm(21, '2026-12-21'), '2026-12');
});

test('não duplica: reconhece a conta que já entrou por outro caminho', () => {
  const st = estado({ fixas: [luz, net] });
  add(st, '2026-12-24', 13170, 'Luz Enel');
  add(st, '2026-12-25', 9000, 'Luzia Modas');
  add(st, '2026-12-28', 5590, 'Netflix.com', 'assinaturas', 'cartao'); // subiu de preço
  const p = M.vincular(st, '2026-12-28');
  assert.deepEqual(p.map(x => [x.desc, x.fix, x.fixm]), [['Luz Enel', 'luz', '2026-12'], ['Netflix.com', 'net', '2026-12']]);
  for (const x of p) st.tx[st.tx.findIndex(y => y.id === x.id)] = x;
  assert.equal(M.pendentes(st, '2026-12-28').length, 0);
  assert.equal(M.vincular(st, '2026-12-28').length, 0);
});

test('na dúvida, não liga sozinho: só mostra a candidata', () => {
  const st = estado({ fixas: [{ ...luz, varia: false }] });
  add(st, '2026-12-24', 12000, 'Enel');
  assert.equal(M.vincular(st, '2026-12-25').length, 0);
  assert.equal(M.candidata(st, st.cfg.fixas[0], '2026-12').desc, 'Enel');
  const s2 = estado({ fixas: [{ ...luz, nome: 'iFood', v: 1290, varia: false }] });
  add(s2, '2026-12-24', 5830, 'iFood');
  assert.equal(M.vincular(s2, '2026-12-25').length, 0); // valor muito diferente
});

test('sugere contas que se repetem todo mês', () => {
  const st = estado();
  for (const [d, v] of [['2026-10-10', 11900], ['2026-11-10', 11900], ['2026-12-11', 11900]]) add(st, d, v, 'Academia', 'saude');
  for (const d of ['2026-10-02', '2026-10-09', '2026-11-03', '2026-12-04']) add(st, d, 5000, 'Padaria', 'mercado');
  for (const d of ['2026-07-10', '2026-08-10', '2026-09-10']) add(st, d, 3000, 'Cancelada');
  assert.deepEqual(M.sugerirFixas(st, '2026-12-21').map(s => [s.nome, s.dia, s.varia]), [['Academia', 11, false]]);
  st.cfg.fixasNao = ['academia'];
  assert.equal(M.sugerirFixas(st, '2026-12-21').length, 0);
});

test('orçamento: por dia já separa as contas fixas que faltam', () => {
  const st = estado({ orc: { teto: 300000, cats: { casa: 50000, lazer: 10000 } }, fixas: [luz, net] });
  add(st, '2026-12-10', 100000, 'Mercado', 'mercado');
  add(st, '2026-12-11', 45000, 'Conserto');
  const o = M.orcamento(st, '2026-12-22');
  assert.equal(o.gasto, 145000);
  assert.equal(o.reservado, 12000); // a Netflix no cartão só pesa quando a fatura vence
  assert.equal(o.restam, 10);
  assert.equal(o.porDia, 14300);
  assert.deepEqual(o.cats.map(c => [c.k, c.pct]), [['casa', 90], ['lazer', 0]]);
});

test('avisa só quando cruza 80% ou o limite', () => {
  const st = estado({ orc: { teto: null, cats: { lazer: 10000 } } });
  const a = add(st, '2026-12-10', 7900, 'Cinema', 'lazer');
  assert.equal(M.cruzados(st, [a], '2026-12-21').length, 0);
  const b = add(st, '2026-12-11', 600, 'Pipoca', 'lazer');
  assert.deepEqual(M.cruzados(st, [b], '2026-12-21'), [{ k: 'lazer', pct: 85 }]);
  const c = add(st, '2026-12-12', 100, 'Bala', 'lazer');
  assert.equal(M.cruzados(st, [c], '2026-12-21').length, 0);
  const d = add(st, '2026-12-13', 2000, 'Show', 'lazer');
  assert.deepEqual(M.cruzados(st, [d], '2026-12-21'), [{ k: 'lazer', passou: 600 }]);
  const e = add(st, '2026-12-13', 9000, 'Show', 'lazer', 'cartao'); // pesa em janeiro
  assert.deepEqual(M.cruzados(st, [e], '2026-12-21'), [{ k: 'lazer', pct: 90, mes: '2027-01' }]); // desde a v4.6 avisa no mês em que pesa
});

test('orçamento do mês que vem mostra o que o cartão já comprometeu', () => {
  const st = estado({ orc: { teto: 300000, cats: { lazer: 10000 } } });
  add(st, '2026-12-13', 9000, 'Show', 'lazer', 'cartao');
  const dez = M.orcamento(st, '2026-12-21'), jan = M.orcamento(st, '2026-12-21', '2027-01');
  assert.equal(dez.gasto, 0); assert.equal(dez.futuro, false); assert.equal(dez.restam, 11);
  assert.equal(jan.gasto, 9000); assert.equal(jan.futuro, true); assert.equal(jan.restam, 31); assert.equal(jan.ideal, 0);
  assert.equal(jan.cats[0].pct, 90);
});

test('gasto repetido: mesmo dia, valor, conta e nome', () => {
  const st = estado({});
  const a = add(st, '2026-12-21', 4530, 'iFood', 'delivery', 'cartao');
  assert.equal(M.repetido(st, a), null);
  const b = add(st, '2026-12-21', 4530, 'ifood', 'delivery', 'cartao');
  assert.equal(M.repetido(st, b).id, a.id);
  assert.equal(M.repetido(st, add(st, '2026-12-20', 4530, 'iFood', 'delivery', 'cartao')), null); // outro dia
  assert.equal(M.repetido(st, add(st, '2026-12-21', 4530, 'iFood', 'delivery')), null);            // outra conta
  assert.equal(M.repetido(st, add(st, '2026-12-21', 4530, 'Rappi', 'delivery', 'cartao')), null);  // outra loja
  assert.ok(M.repetido(st, add(st, '2026-12-21', 4530, 'Delivery', 'delivery', 'cartao')));        // sem nome
});

test('categorias suas: nova, renomeada e excluída', () => {
  C.usarCategorias({ cpet: { e: '🐶', n: 'Pet', t: 'd' }, lazer: { e: '🎉', n: 'Rolê', t: 'd' }, delivery: { off: true } });
  assert.deepEqual(C.cat('cpet'), ['🐶', 'Pet']);
  assert.deepEqual(C.cat('lazer'), ['🎉', 'Rolê']);
  assert.ok(C.DESPESAS.includes('cpet') && !C.DESPESAS.includes('delivery'));
  assert.equal(C.DESPESAS.at(-1), 'outros');
  assert.equal(C.sugerir('iFood'), null);
  C.usarCategorias();
  assert.equal(C.sugerir('iFood').cat, 'delivery');
});

test('backup: guarda a fase 2 e recusa configuração com defeito', () => {
  const st = estado({ mesDia: 5, fixas: [luz], cats: { delivery: { off: true } }, orc: { teto: null, cats: { casa: 100 } } });
  add(st, '2026-12-24', 13170, 'Luz', 'casa', 'corrente', { fix: 'luz', fixm: '2026-12' });
  const b = JSON.parse(JSON.stringify(R.gerarBackup(st, '2026-12-21')));
  const r = R.lerBackup(b);
  assert.ok(r.ok); assert.equal(r.st.tx[0].fix, 'luz');
  for (const ruim of [{ mesDia: 31 }, { fixas: [{ ...luz, dia: 40 }] }, { cats: { 'a"b': { e: 'x', n: 'y' } } }, { orc: { teto: 'x', cats: {} } }])
    assert.equal(R.lerBackup({ ...b, cfg: { ...b.cfg, ...ruim } }).ok, false);
});

test('conta excluída e criada de novo volta a reconhecer o lançamento', () => {
  const st = estado({ fixas: [{ ...luz, id: 'nova' }] });
  add(st, '2026-12-20', 12000, 'Luz', 'casa', 'corrente', { fix: 'apagada', fixm: '2026-12' });
  assert.deepEqual(M.vincular(st, '2026-12-21').map(x => x.fix), ['nova']);
});
