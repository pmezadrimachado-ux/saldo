// Testes da importação da fatura do cartão, com compras inventadas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../js/fatura.js';
import * as R from '../js/regras.js';
import * as P from '../js/parcelas.js';
import * as CX from '../js/carteira.js';

// Fecha dia 3, vence dia 10: a fatura de janeiro tem as compras de 3/12 a 2/1.
const estado = () => ({ cfg: { criado: '2026-11-20', ini: { corrente: 0 }, cartao: { fecha: 3, vence: 10 }, faturasIni: {} }, tx: [] });
const lanca = (st, d, v, desc, mais = {}) => { const x = R.montarTx(st, { d, t: 'd', v, ac: 'cartao', desc, cat: 'compras', ...mais }); st.tx.push(x); return x; };
const L = (d, desc, v, pn, pt) => ({ d, desc, v, ...(pt ? { pn, pt } : {}) });
const fatura = (linhas, comp = '2027-01') => ({ banco: 'teste', comp, linhas, total: linhas.filter(l => !F.ehPagamento(l)).reduce((a, l) => a + l.v, 0) });
const importar = (st, lt, forcar = []) => {
  const p = F.planejar(st, lt), r = F.executar(st, p, { novos: new Set(p.itens.filter(i => i.grupo === 'novo').map(i => i.key)), forcar: new Set(forcar) });
  const ids = new Set(r.put.map(x => x.id));
  return { p, r, st: { cfg: st.cfg, tx: [...st.tx.filter(x => !ids.has(x.id)), ...r.put] } };
};
const grupos = p => p.itens.map(i => i.grupo);
const bate = (st, lt) => assert.equal(F.conciliar(st, lt).dif, 0);

test('compra nova entra na fatura do banco; o pagamento fica de fora; importar de novo não repete', () => {
  const lt = fatura([L('2026-12-05', 'PAGAMENTO EFETUADO', -50000), L('2026-12-08', 'DROGARIA EXEMPLO 043', 4500), L('2026-12-09', 'LOJA AZUL', 1000), L('2026-12-09', 'LOJA AZUL', 1000)]);
  assert.ok(F.conferir(lt).ok);
  assert.equal(F.conferir({ ...lt, total: lt.total + 1 }).dif, 1);
  const a = importar(estado(), lt);
  assert.deepEqual(grupos(a.p), ['pagamento', 'novo', 'novo', 'novo']);
  assert.equal(a.st.tx.length, 3);
  assert.equal(a.st.tx[0].desc, 'Drogaria Exemplo'); assert.equal(a.st.tx[0].cat, 'saude');
  bate(a.st, lt);
  const b = importar(a.st, lt);
  assert.deepEqual(grupos(b.p), ['pagamento', 'importado', 'importado', 'importado']);
  assert.equal(b.r.put.length, 0);
});

test('o que veio pelo Apple Pay ou à mão não duplica e vai para a fatura do banco', () => {
  const st = estado();
  const ap = lanca(st, '2026-12-08', 4500, 'Mercado Bom', { car: 'c1', loja: 'Mercado Bom' });
  const mao = lanca(st, '2027-01-04', 2000, 'Presente'); // o Saldo pôs em fevereiro
  assert.equal(mao.comp, '2027-02');
  const lt = fatura([L('2026-12-09', 'MERCADO BOM SP', 4500), L('2027-01-02', 'LOJA AZUL', 2000)]);
  const a = importar(st, lt);
  assert.deepEqual(a.p.itens.map(i => i.match?.id), [ap.id, mao.id]);
  assert.equal(a.st.tx.length, 2);
  assert.equal(a.st.tx.find(x => x.id === mao.id).desc, 'Presente');
  assert.equal(a.st.tx.find(x => x.id === mao.id).comp, '2027-01');
  assert.equal(a.st.tx.find(x => x.id === ap.id).car, 'c1');
  bate(a.st, lt);
  assert.deepEqual(a.r.originais, [ap, mao]); // dá para desfazer
});

test('com valores iguais, a mesma loja vence o dia mais próximo', () => {
  const st = estado(), a = lanca(st, '2026-12-08', 3000, 'Padaria Sol'), b = lanca(st, '2026-12-10', 3000, 'Farmacia Lua');
  const p = F.planejar(st, fatura([L('2026-12-08', 'FARMACIA LUA', 3000), L('2026-12-10', 'PADARIA SOL', 3000)]));
  assert.deepEqual(p.itens.map(i => i.match.id), [b.id, a.id]);
});

test('você pode dizer que é outra compra, e o que o banco não mostrou aparece', () => {
  const st = estado(), x = lanca(st, '2026-12-08', 3000, 'Padaria'); lanca(st, '2026-12-20', 777, 'Só no Saldo');
  const lt = fatura([L('2026-12-09', 'LOJA AZUL', 3000)]), p = F.planejar(st, lt);
  assert.equal(p.itens[0].match.id, x.id);
  assert.deepEqual(p.sobra.map(y => y.v), [777]);
  const a = importar(st, lt, [p.itens[0].key]);
  assert.equal(a.st.tx.length, 3);
  assert.equal(F.conciliar(a.st, lt).dif, -3777);
});

test('parcela nova cria as próximas, e a fatura seguinte reconhece a dela', () => {
  const lt = fatura([L('2026-10-31', 'LOJA AZUL', 3333, 3, 5)]);
  const a = importar(estado(), lt);
  // compra de antes do início, numa fatura que não estava no cadastro: entra
  assert.deepEqual(a.st.tx.map(x => [x.pn, x.comp, x.d]), [[3, '2027-01', '2026-12-31'], [4, '2027-02', '2027-01-31'], [5, '2027-03', '2027-02-28']]);
  assert.equal(new Set(a.st.tx.map(x => x.par)).size, 1);
  assert.equal(P.abertas(a.st, '2026-12-28')[0].n, 3);
  const f2 = fatura([L('2026-10-31', 'LOJA AZUL', 3332, 4, 5)], '2027-02'), b = importar(a.st, f2);
  assert.deepEqual(grupos(b.p), ['lancado']);
  assert.equal(b.st.tx.length, 3);
  bate(b.st, f2); // vale o centavo do banco
});

test('parcelada à mão casa com a parcela da fatura', () => {
  const st = estado(); st.tx.push(...P.criar(st, { d: '2026-12-10', v: 10000, desc: 'Tênis', cat: 'compras' }, 3));
  const lt = fatura([L('2026-12-10', 'LOJA AZUL', 3334, 1, 3)]), a = importar(st, lt);
  assert.deepEqual(grupos(a.p), ['lancado']);
  assert.equal(a.st.tx.length, 3);
  bate(a.st, lt);
});

test('o banco pôs a 1ª parcela em outra fatura: as próximas andam junto', () => {
  const st = estado(); st.tx.push(...P.criar(st, { d: '2027-01-03', v: 9000, desc: 'Tênis', cat: 'compras' }, 3));
  const a = importar(st, fatura([L('2027-01-02', 'LOJA AZUL', 3000, 1, 3)]));
  assert.deepEqual(a.st.tx.map(x => x.comp).sort(), ['2027-01', '2027-02', '2027-03']);
  assert.equal(a.r.originais.length, 3); assert.equal(a.r.novos.length, 0);
  assert.deepEqual(grupos(F.planejar(a.st, fatura([L('2027-01-02', 'LOJA AZUL', 3000, 2, 3)], '2027-02'))), ['lancado']);
});

test('Apple Pay que chega depois da fatura não repete a compra, à vista ou parcelada', () => {
  const a = importar(estado(), fatura([L('2026-12-10', 'LOJA AZUL', 3333, 1, 3), L('2026-12-11', 'BAR', 900)]));
  a.st.cfg.caixa = { url: 'x', vistos: [], cartoes: { nu: 'cartao' }, semValor: [] };
  const p = CX.planejar(a.st, [{ id: 'k1', quando: '2026-12-10T10:00:00', valor: 'R$ 100,00', loja: 'Loja Azul', cartao: 'Nu' }, { id: 'k2', quando: '2026-12-11T10:00:00', valor: 'R$ 9,00', loja: 'Bar', cartao: 'Nu' }]);
  assert.equal(p.novos.length, 0); assert.equal(p.casados.length, 2);
});

test('Apple Pay lançou o valor inteiro e o banco cobrou em parcelas: divide', () => {
  const st = estado(), x = lanca(st, '2026-12-10', 10000, 'Loja Azul', { car: 'c1', loja: 'Loja Azul', cat: 'lazer' });
  const lt = fatura([L('2026-12-10', 'LOJA AZUL', 3334, 1, 3)]), a = importar(st, lt);
  assert.deepEqual(grupos(a.p), ['dividir']);
  assert.equal(a.st.tx.length, 3);
  assert.deepEqual([a.st.tx[0].id, a.st.tx[0].car, a.st.tx[0].pn], [x.id, 'c1', 1]);
  assert.ok(a.st.tx.every(y => y.cat === 'lazer' && y.pt === 3));
  assert.ok(a.st.tx.slice(1).every(y => !y.car && !y.imp));
  bate(a.st, lt);
  assert.deepEqual(a.r.originais, [x]); assert.equal(a.r.novos.length, 2);
});

test('estorno acha a compra, também na mesma fatura, e devolve a categoria', () => {
  const lt = fatura([L('2026-12-20', 'DROGARIA LUA', -4500), L('2026-12-10', 'DROGARIA LUA', 4500), L('2026-12-21', 'LOJA SUMIDA', -900)]);
  const a = importar(estado(), lt), [e, c, s] = a.st.tx;
  assert.deepEqual([e.t, e.est, e.orig], ['r', c.id, 'saude']);
  assert.equal(s.est, undefined); // sem a compra, só abate a fatura
  assert.equal(R.gastosPorCategoria(a.st, '2027-01').saude, 0);
  bate(a.st, lt);
  const st = estado(), k = lanca(st, '2026-12-10', 4500, 'Drogaria Lua');
  lanca(st, '2026-12-18', 4500, 'Estorno', { t: 'r', cat: 'reembolso', orig: 'compras', est: k.id });
  assert.deepEqual(grupos(F.planejar(st, lt)), ['lancado', 'lancado', 'novo']);
});

test('o que já estava no valor do cadastro não soma de novo; só as próximas parcelas entram', () => {
  const st = estado(); st.cfg.criado = '2026-12-17'; st.cfg.faturasIni = { '2027-01': 8000 };
  const lt = fatura([L('2026-12-10', 'LOJA AZUL', 5000), L('2026-11-10', 'LOJA VERDE', 3000, 2, 3), L('2026-12-20', 'LOJA ROSA', 1500)]);
  const a = importar(st, lt);
  assert.deepEqual(grupos(a.p), ['anterior', 'anterior', 'novo']);
  assert.deepEqual(a.st.tx.map(x => [x.desc, x.comp]), [['Loja Verde', '2027-02'], ['Loja Rosa', '2027-01']]);
  bate(a.st, lt);
  assert.equal(importar(a.st, lt).r.put.length, 0);
});

test('compra do Apple Pay sem valor recebe o da fatura', () => {
  const st = estado(); st.cfg.caixa = { url: 'x', vistos: ['c9'], cartoes: {}, semValor: [{ id: 'c9', quando: '2026-12-12T10:00:00', valor: '', loja: 'Cafe Sol', cartao: '' }] };
  const a = importar(st, fatura([L('2026-12-13', 'CAFE SOL SP', 1250)]));
  assert.equal(a.st.tx[0].car, 'c9');
  assert.equal(CX.semValorAbertas(a.st).length, 0);
});

test('o backup aceita o que a importação grava', () => {
  const a = importar(estado(), fatura([L('2026-12-10', 'LOJA AZUL', 3334, 1, 3), L('2026-12-12', 'LOJA AZUL', -1000), L('2026-12-14', 'BAR', 900)]));
  const r = R.lerBackup(JSON.parse(JSON.stringify(R.gerarBackup(a.st, '2026-12-28'))));
  assert.ok(r.ok, r.erro);
});
