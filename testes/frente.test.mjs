// Testes dos meses que ainda não chegaram: o que já está certo de pagar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/regras.js';
import * as M from '../js/mes.js';
import * as P from '../js/parcelas.js';
import * as F from '../js/frente.js';

const HOJE = '2026-12-25', JAN = '2027-01', FEV = '2027-02', MAR = '2027-03';
const aluguel = { id: 'f1', nome: 'Aluguel', cat: 'casa', ac: 'corrente', v: 145000, dia: 5, desde: '2026-06' };
const spotify = { id: 'f2', nome: 'Spotify', cat: 'assinaturas', ac: 'cartao', v: 2390, dia: 14, desde: '2026-06' };
const salario = { id: 'e1', nome: 'Salário', cat: 'salario', ac: 'corrente', v: 480000, regra: 'dia', dia: 6, desde: '2026-06' };
const estado = (o = {}) => ({ cfg: { criado: '2026-01-01', ini: { corrente: 100000 }, cartao: { fecha: 3, vence: 10, limite: 500000 }, faturasIni: {}, ...o }, tx: [] });
let n = 0;
const add = (st, x) => { const y = R.montarTx(st, { id: 't' + ++n, criado: n, t: 'd', cat: 'outros', desc: 'x', ac: 'corrente', ...x }); st.tx.push(y); return y; };
const partes = r => r.fixas + r.parc + r.cartao + r.agenda + r.antes + r.acerto;

test('soma contas fixas, fatura e parcelas do mês certo', () => {
  const st = estado({ fixas: [aluguel, spotify], entradas: [salario] });
  add(st, { d: '2026-12-14', v: 2390, desc: 'Spotify', cat: 'assinaturas', ac: 'cartao', fix: 'f2', fixm: '2026-12' });
  add(st, { d: '2026-12-20', v: 5000, ac: 'cartao' });
  st.tx.push(...P.criar(st, { d: '2026-12-08', t: 'd', v: 60000, desc: 'Tênis', cat: 'compras', ac: 'cartao' }, 3));
  const j = F.frente(st, JAN, HOJE), f = F.frente(st, FEV, HOJE);
  assert.deepEqual([j.fixas, j.parc, j.cartao, j.total, j.entra], [147390, 20000, 5000, 172390, 480000]);
  assert.deepEqual([f.fixas, f.parc, f.cartao, f.total], [147390, 20000, 0, 167390]);
  assert.equal(F.terminam(st, MAR).length, 1); assert.equal(F.terminam(st, FEV).length, 0);
});
test('conta já lançada não conta duas vezes, e a pulada não conta', () => {
  const st = estado({ fixas: [aluguel] }), antes = F.frente(st, JAN, HOJE).total;
  add(st, { d: '2027-01-05', v: 145000, desc: 'Aluguel', cat: 'casa', fix: 'f1', fixm: JAN });
  assert.equal(F.frente(st, JAN, HOJE).total, antes);
  const p = estado({ fixas: [{ ...aluguel, pulos: [JAN] }] });
  assert.equal(F.frente(p, JAN, HOJE).total, 0); assert.equal(F.frente(p, FEV, HOJE).total, 145000);
});
test('conta que só começa depois não aparece antes', () => {
  const st = estado({ fixas: [{ ...aluguel, desde: FEV }] });
  assert.deepEqual([JAN, FEV].map(m => F.frente(st, m, HOJE).total), [0, 145000]);
});
test('fatura paga antes da hora sai do que falta pagar', () => {
  const st = estado(); add(st, { d: '2026-12-20', v: 50000, ac: 'cartao' });
  add(st, { d: '2026-12-24', t: 't', v: 20000, de: 'corrente', para: 'cartao', comp: JAN });
  let r = F.frente(st, JAN, HOJE); assert.deepEqual([r.cartao, r.acerto, r.total], [50000, -20000, 30000]);
  add(st, { d: '2026-12-24', t: 't', v: 40000, de: 'corrente', para: 'cartao', comp: JAN });
  r = F.frente(st, JAN, HOJE); assert.equal(r.total, 0); assert.equal(partes(r), 0); // pagou a mais: não vira crédito em outras contas
});
test('estorno abate, com ou sem a compra ligada', () => {
  const st = estado(); const c = add(st, { d: '2026-12-20', v: 50000, ac: 'cartao' });
  add(st, { d: '2026-12-21', t: 'r', v: 10000, ac: 'cartao', orig: 'outros', est: c.id }); add(st, { d: '2026-12-21', t: 'r', v: 5000, ac: 'cartao' });
  const r = F.frente(st, JAN, HOJE); assert.equal(r.total, 35000); assert.equal(r.acerto, 0); assert.equal(r.ids.cartao.length, 3);
});
test('fatura de antes do Saldo e gasto agendado têm linha própria; vale fica fora', () => {
  const st = estado({ faturasIni: { [JAN]: 81240 }, vale: true, fixas: [{ ...aluguel, id: 'v', ac: 'vale' }] });
  add(st, { d: '2027-01-15', v: 9000 }); add(st, { d: '2027-01-15', v: 7000, ac: 'vale' });
  const r = F.frente(st, JAN, HOJE); assert.deepEqual([r.antes, r.agenda, r.fixas, r.total], [81240, 9000, 0, 90240]);
});
test('salário já recebido ou agendado não conta duas vezes', () => {
  const st = estado({ entradas: [salario] });
  add(st, { d: '2027-01-06', t: 'r', v: 470000, cat: 'salario', ent: 'e1', entm: JAN }); add(st, { d: '2027-01-10', t: 'r', v: 3000, cat: 'extra' });
  assert.equal(F.frente(st, JAN, HOJE).entra, 473000); assert.equal(F.frente(st, FEV, HOJE).entra, 480000);
});
test('sem cartão, sem contas e sem nada: zero, sem erro', () => {
  const st = estado({ cartao: null }); assert.ok(F.meses(st, HOJE).every(r => r.total === 0 && r.entra === 0));
  st.cfg.fixas = [aluguel]; assert.ok(F.meses(st, HOJE).every(r => r.total === 145000));
});
// Caminho independente: lança de verdade tudo o que falta e compara com o fechamento do mês.
test('sorteio: igual ao mês fechado depois de lançar todas as contas', () => {
  let s = 11; const rnd = k => (s = (s * 16807) % 2147483647) % k;
  for (let c = 0; c < 400; c++) {
    const st = estado({ mesDia: 1 + rnd(28), cartao: { fecha: 1 + rnd(31), vence: 1 + rnd(31), limite: 900000 }, fixas: [] });
    for (let i = 0; i < 4; i++) st.cfg.fixas.push({ id: 'x' + i, nome: 'Conta ' + 'abcd'[i].repeat(5), cat: 'casa', ac: rnd(2) ? 'corrente' : 'cartao', v: 1000 + rnd(90000), dia: 1 + rnd(31), desde: '2026-12' });
    for (let i = 0; i < 6; i++) add(st, { d: R.somaDias(HOJE, rnd(80) - 20), v: 100 + rnd(50000), ac: rnd(3) ? 'cartao' : 'corrente' });
    st.tx.push(...P.criar(st, { d: '2026-12-08', t: 'd', v: 90000, desc: 'TV', cat: 'compras', ac: 'cartao' }, 2 + rnd(8)));
    const cheio = structuredClone(st);
    for (const f of st.cfg.fixas) for (let m = f.desde; m <= '2027-12'; m = R.somaMeses(m, 1)) add(cheio, { d: M.venceEm(f, m), v: f.v, desc: f.nome, cat: 'casa', ac: f.ac, fix: f.id, fixm: m });
    for (const r of F.meses(st, HOJE)) { assert.equal(r.total, R.resumoMes(cheio, r.mes).saiu, `caso ${c}, ${r.mes}`); assert.equal(partes(r), r.total); assert.equal(r.acerto, 0); }
  }
});
