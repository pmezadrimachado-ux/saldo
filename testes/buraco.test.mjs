import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/analise.js';
import * as R from '../js/regras.js';

const H = '2026-12-22', dia = i => R.somaDias(H, -i);
let n = 0;
// 70 dias de uso, com R$ 50 por dia; "sem" são os dias (atrás) sem lançamento.
function novo(sem = [], cfg = {}, f = () => 5000) {
  const st = { cfg: { criado: dia(100), ini: { corrente: 1000000 }, faturasIni: {}, fixas: [], ...cfg }, tx: [] };
  for (let i = 70; i >= 0; i--) if (!sem.includes(i)) st.tx.push(R.montarTx(st, { id: 'x' + n++, d: dia(i), t: 'd', v: f(i), desc: 'Feira', cat: 'mercado', ac: 'corrente' }));
  st.cfg.criado = dia(70); return st;
}
test('dias sem lançar não viram semana leve', () => {
  const st = novo([1, 2, 3, 4, 5]), w = A.semana(st, H);
  assert.equal(w.lugar, 'falta'); assert.equal(w.vazios.length, 5);
});
test('quem responde que não gastou recebe o elogio', () => {
  const d = [1, 2, 3, 4, 5]; assert.equal(A.semana(novo(d, { semGasto: d.map(dia) }), H).lugar, 'leve');
});
test('não lembro tira a pergunta, mas a semana segue sem julgamento', () => {
  const d = [1, 2, 3], st = novo(d, { semReg: d.map(dia) });
  assert.deepEqual(A.esquecidos(st, H), []); assert.equal(A.semana(st, H).lugar, 'falta');
});
test('semana cara continua cara mesmo com dias vazios', () => {
  assert.equal(A.semana(novo([1, 2, 3], {}, i => (i < 7 ? 20000 : 5000)), H).lugar, 'cara');
});
test('quem não compra todo dia continua sendo comparado', () => {
  const sem = Array.from({ length: 70 }, (_, i) => i).filter(i => i % 7 === 2 || i % 7 === 4 || i % 7 === 6);
  assert.equal(A.semana(novo(sem), H).lugar, 'comum');
});
test('hoje ainda vazio não conta como esquecido', () => assert.deepEqual(A.semana(novo([0]), H).vazios, []));
test('semana antiga com buraco sai da comparação', () => {
  const w = A.semana(novo([15, 16, 17, 18]), H); assert.equal(w.n, 7); assert.equal(w.fora, 1); assert.equal(w.min, 35000);
});
test('dia sem gasto é normal: só pergunta em pausa maior que o costume', () => {
  for (const d of [[1], [2], [1, 2], [5], [8, 9]]) assert.deepEqual(A.esquecidos(novo(d), H), []);
  assert.deepEqual(A.esquecidos(novo([1, 2, 3]), H), [3, 2, 1].map(dia)); assert.deepEqual(A.esquecidos(novo([20, 21, 22]), H), []);
  assert.deepEqual(A.esquecidos({ cfg: { criado: H, ini: {} }, tx: [] }, H), []);
});
test('quem compra uma vez por semana só é perguntado depois de passar da semana', () => {
  const dias = f => Array.from({ length: 71 }, (_, i) => i).filter(f);
  assert.deepEqual(A.esquecidos(novo(dias(i => i % 7 !== 6)), H), []); // 6 dias parados, como sempre
  assert.equal(A.esquecidos(novo(dias(i => i < 9 || i % 7 !== 6)), H).length, 12);
});
test('responder que não gastou zera a contagem', () => {
  const d = [1, 2, 3, 4], st = novo(d, { semGasto: [2, 3, 4].map(dia) }); assert.deepEqual(A.esquecidos(st, H), []);
});
test('o gasto comum por dia não cai com os dias sem registro', () => {
  assert.equal(A.gastoComum(novo(), H), 5000); assert.equal(A.gastoComum(novo([1, 2, 3, 4, 5]), H), 5000);
});
test('acerto: a soma repartida é exata, em cada conta e fatura', () => {
  const st = novo([], { cartao: { fecha: 20, vence: 27 } }), ds = [5, 4, 3, 2, 1].map(dia); // 17 a 21: a fatura fecha no dia 20
  const fs = A.faturasDos(st, ds, H); assert.deepEqual(fs.map(f => f.key), ['2026-12', '2027-01'].filter(k => fs.some(f => f.key === k)));
  const nova = R.faturaDe(dia(1), st.cfg.cartao), xs = A.repartir(st, ds, [{ ac: 'corrente', v: 10003 }, { ac: 'cartao', v: 7001, comp: nova }, { ac: 'vale', v: -50 }, { ac: 'corrente', v: 0 }]);
  const s = k => xs.filter(x => x.ac === k).reduce((a, x) => a + x.v, 0);
  assert.equal(s('corrente'), 10003); assert.equal(s('cartao'), 7001); assert.equal(s('vale'), 0);
  assert.ok(xs.every(x => x.ac !== 'cartao' || R.faturaDe(x.d, st.cfg.cartao) === nova));
  assert.equal(A.repartir(st, ds, [{ ac: 'corrente', v: 3 }]).length, 3);
});
test('gastos sem detalhe não viram loja', () => {
  const st = novo([1, 2, 3, 4]); for (const x of A.repartir(st, [4, 3, 2, 1].map(dia), [{ ac: 'corrente', v: 20000 }])) st.tx.push(R.montarTx(st, x));
  assert.ok(!A.lugares(st, H).some(l => /detalhe/i.test(l.nome))); assert.ok(!A.ranking(st, '2026-12', 'loja', H).some(l => /detalhe/i.test(l.nome)));
  assert.equal(A.semana(st, H).lugar, 'comum');
});
test('mês com 3 dias seguidos vazios não é chamado de leve', () => {
  const st = novo([], {}, () => 5000); st.cfg.criado = '2026-10-01'; st.tx = [];
  for (let d = '2026-08-01'; d <= H; d = R.somaDias(d, 1)) if (!(d >= '2026-12-10' && d <= '2026-12-16')) st.tx.push(R.montarTx(st, { id: 'm' + d, d, t: 'd', v: 5000, desc: 'Feira', cat: 'mercado', ac: 'corrente' }));
  st.cfg.criado = '2026-08-01'; const r = A.ritmo(st, H); assert.equal(r.lugar, 'falta'); assert.equal(r.vazios.length, 7);
  assert.ok(A.mudancas(st, H).every(c => !c.notavel));
});
test('quem compra uma vez por semana: o gasto por dia não infla e o mês é comparado', () => {
  const st = novo(Array.from({ length: 71 }, (_, i) => i).filter(i => i % 7)), g = A.gastoComum(st, H);
  assert.ok(g > 600 && g < 800, String(g)); assert.deepEqual(A.ritmo(st, H).vazios, []);
});
test('aluguel confirmado no meio não corta a pergunta; dia sem gasto corta', () => {
  const st = novo([1, 2, 3, 4, 5]); st.tx.push({ ...R.montarTx(st, { id: 'al', d: dia(3), t: 'd', v: 100000, desc: 'Aluguel', cat: 'casa', ac: 'corrente' }), fix: 'f', fixm: '2026-12' });
  assert.deepEqual(A.esquecidos(st, H), [5, 4, 2, 1].map(dia));
  st.cfg.semGasto = [dia(2)]; assert.deepEqual(A.esquecidos(st, H), []);
});
test('duas pausas longas viram uma pergunta só', () => assert.deepEqual(A.esquecidos(novo([1, 2, 3, 5, 6, 7]), H), [7, 6, 5, 3, 2, 1].map(dia)));
test('pausa de 20 dias é perguntada inteira', () => assert.equal(A.esquecidos(novo(Array.from({ length: 20 }, (_, i) => i + 1)), H).length, 20));
