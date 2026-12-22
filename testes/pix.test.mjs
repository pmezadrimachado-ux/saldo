import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/categorias.js';
import * as E from '../js/extrato.js';
import * as R from '../js/regras.js';

let n = 0;
const novo = (cfg = {}) => ({ cfg: { criado: '2026-01-01', ini: { corrente: 100000 }, cartao: { fecha: 3, vence: 10 }, faturasIni: {}, ...cfg }, tx: [] });
const tx = (st, t, desc, cat, o = {}) => { const x = R.montarTx(st, { id: 'x' + n++, d: '2026-12-10', t, v: 1000, desc, cat, ac: 'corrente', ...o }); st.tx.push(x); return x; };

test('Pix é palavra inteira, com ou sem maiúscula', () => {
  for (const s of ['Pix para Fulano', 'PIX', 'feira (pix)', 'Aluguel - Pix']) assert.equal(C.ePix(s), true, s);
  for (const s of ['Pixel Store', 'Tapix', 'Mercado']) assert.equal(C.ePix(s), false, s);
});
test('sugestão: Pix vence a palavra da loja, mas o que você escolheu antes vence o Pix', () => {
  assert.equal(C.sugerir('Pix para Padaria').cat, 'pix'); assert.equal(C.sugerir('Padaria').cat, 'mercado');
  assert.equal(C.sugerir('Pix para Ana', [{ t: 'd', desc: 'Pix para Ana', cat: 'casa', ac: 'corrente' }]).cat, 'casa');
});
test('extrato: Pix que sai e que entra', () => {
  const ctx = { temCartao: true, temReserva: true, catDe: () => null }, f = (tipo, v) => E.paraTx({ d: '2026-12-10', tipo, desc: 'FULANO DE TAL', v }, ctx).cat;
  assert.equal(f('PIX ENVIADO', -5000), 'pix'); assert.equal(f('PIX RECEBIDO', 5000), 'pix');
  assert.equal(f('PIX DEVOLVIDO', 5000), 'reembolso'); assert.equal(f('TED RECEBIDA', 5000), 'extra'); assert.equal(f('RECEBIMENTO SALARIO', 5000), 'salario');
});
test('antigos: move o que tem Pix no nome, menos conta fixa, salário e reembolso', () => {
  const st = novo(), a = tx(st, 'd', 'Pix para Ana', 'outros'), b = tx(st, 'd', 'Pix para Bia', 'lazer'), c = tx(st, 'r', 'Pix de Caio', 'extra');
  tx(st, 'd', 'Pix aluguel', 'casa', { fix: 'f', fixm: '2026-12' }); tx(st, 'r', 'Pix da empresa', 'salario'); tx(st, 'r', 'Pix devolvido', 'reembolso'); tx(st, 'd', 'Padaria', 'mercado');
  const saldo = R.saldoLivre(st, '2026-12-21'), { put, n: q } = C.juntarPix(st, x => !!x.fix);
  assert.deepEqual(put.map(x => x.id), [a.id, b.id, c.id]); assert.equal(q, 3); assert.ok(put.every(x => x.cat === 'pix'));
  st.tx = st.tx.map(x => put.find(y => y.id === x.id) || x); assert.equal(R.saldoLivre(st, '2026-12-21'), saldo);
  assert.equal(C.juntarPix(st, x => !!x.fix).put.length, 0);
});
test('antigos: o estorno acompanha a compra, e a sua categoria Pix se junta à nova', () => {
  const st = novo({ cats: { c1: { e: '💸', n: 'PIX', t: 'd' } }, orc: { teto: null, cats: { c1: 5000 } }, fixas: [{ id: 'f', cat: 'c1' }] });
  const a = tx(st, 'd', 'Pix no crédito', 'outros', { ac: 'cartao' }), e = tx(st, 'r', 'Estorno', 'reembolso', { ac: 'cartao', est: a.id, orig: 'outros' }), b = tx(st, 'd', 'Ana', 'c1');
  const { put, cfg } = C.juntarPix(st, () => false), g = id => put.find(x => x.id === id);
  assert.equal(g(e.id).orig, 'pix'); assert.equal(g(e.id).cat, 'reembolso'); assert.equal(g(b.id).cat, 'pix');
  assert.equal(cfg.cats.c1, undefined); assert.equal(cfg.orc.cats.pix, 5000); assert.equal(cfg.fixas[0].cat, 'pix'); assert.equal(st.cfg.cats.c1.n, 'PIX');
});
