// Testes de duas janelas gravando configurações. Rodar: node --test testes/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { igual, juntar } from '../js/juntar.js';

const base = { ini: { corrente: 100 }, orc: { teto: null, cats: { delivery: 300 } }, fixas: [{ id: 'a', nome: 'Aluguel', v: 1000 }, { id: 'b', nome: 'Luz', v: 90 }], semGasto: ['2026-12-01', '2026-12-10'], ultimaConta: 'corrente' };
const muda = f => { const c = structuredClone(base); f(c); return c; };
const duas = (f, g) => juntar(base, muda(f), muda(g));

test('cada janela mudou uma coisa: ficam as duas', () => {
  assert.deepEqual(duas(c => { c.orc.cats.mercado = 900; }, c => { c.orc.cats.delivery = 500; }).orc.cats, { delivery: 500, mercado: 900 });
  const r = duas(c => { c.cartao = { fecha: 3 }; }, c => { c.orc.teto = 4000; }); assert.deepEqual([r.cartao, r.orc.teto], [{ fecha: 3 }, 4000]);
});
test('as duas mudaram o mesmo campo: vale quem grava agora', () => { assert.equal(duas(c => { c.orc.teto = 1; }, c => { c.orc.teto = 2; }).orc.teto, 1); });
test('tirar também conta como mudança', () => {
  assert.deepEqual(duas(c => { delete c.orc.cats.delivery; }, c => { c.orc.cats.mercado = 9; }).orc.cats, { mercado: 9 });
  assert.deepEqual(duas(c => { c.orc.cats.mercado = 9; }, c => { delete c.orc.cats.delivery; }).orc.cats, { mercado: 9 });
});
test('contas fixas: nova em cada, editada, excluída', () => {
  const f = (a, b) => duas(a, b).fixas.map(x => x.nome + x.v);
  assert.deepEqual(f(c => { c.fixas.push({ id: 'm', nome: 'Gas', v: 5 }); }, c => { c.fixas.push({ id: 'd', nome: 'Agua', v: 6 }); }), ['Aluguel1000', 'Luz90', 'Agua6', 'Gas5']);
  assert.deepEqual(f(c => { c.fixas[0].v = 1100; }, c => { c.fixas[0].nome = 'Casa'; c.fixas[1].v = 95; }), ['Casa1100', 'Luz95']);
  assert.deepEqual(f(c => { c.fixas.shift(); }, c => { c.fixas[1].v = 95; }), ['Luz95']);
  assert.deepEqual(f(c => { c.fixas[1].v = 95; }, c => { c.fixas.shift(); }), ['Luz95']);
  assert.deepEqual(f(c => { c.fixas[0].v = 7; }, c => { c.fixas.shift(); }), ['Luz90', 'Aluguel7']); // editou aqui, excluiu lá: não perde a edição
});
test('dias marcados se somam, em ordem e sem repetir', () => {
  assert.deepEqual(duas(c => { c.semGasto.push('2026-12-20', '2026-12-24'); }, c => { c.semGasto = ['2026-12-10', '2026-12-15', '2026-12-24']; }).semGasto, ['2026-12-10', '2026-12-15', '2026-12-20', '2026-12-24']);
});
test('desfazer: só a minha mudança volta', () => {
  const antes = base.orc, depois = muda(c => { c.orc.cats.mercado = 900; }).orc, agora = { teto: 4000, cats: { delivery: 500, mercado: 900 } };
  assert.deepEqual(juntar(depois, antes, agora), { teto: 4000, cats: { delivery: 500 } });
  assert.equal(juntar(['x'], undefined, ['x']), undefined);
});
test('ao acaso: sem conflito, a ordem de quem grava não muda o resultado', () => {
  let s = 7; const rnd = n => (s = (s * 16807) % 2147483647) % n;
  for (let i = 0; i < 2000; i++) {
    const b = Object.fromEntries(Array.from({ length: 6 }, (_, k) => ['k' + k, rnd(5)])), a = structuredClone(b), c = structuredClone(b), quer = structuredClone(b);
    for (let k = 0; k < 6; k++) { const quem = rnd(3); if (!quem) continue; const alvo = quem === 1 ? a : c; if (rnd(3)) alvo['k' + k] = quer['k' + k] = 10 + rnd(9); else { delete alvo['k' + k]; delete quer['k' + k]; } }
    assert.ok(igual(juntar(b, a, c), quer)); assert.ok(igual(juntar(b, c, a), quer));
  }
});
test('não altera o que recebeu, e nome estranho não quebra', () => {
  const a = muda(c => { c.fixas.push({ id: 'm' }); }), b = muda(c => { c.fixas[0].v = 1; }), ja = JSON.stringify([base, a, b]); juntar(base, a, b); assert.equal(JSON.stringify([base, a, b]), ja);
  const p = JSON.parse('{"cats":{"constructor":5,"toString":6}}'); assert.deepEqual(juntar({ cats: {} }, p, { cats: { x: 1 } }), { cats: { x: 1, constructor: 5, toString: 6 } });
});
