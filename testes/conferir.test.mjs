// Testes de conferir com o banco. Rodar: node --test testes/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as CF from '../js/conferir.js';
import * as R from '../js/regras.js';

const HOJE = '2026-12-22', COR = 'corrente';
let n = 0;
const base = (cfg = {}) => ({ cfg: { v: 1, criado: '2026-06-01', ini: { corrente: 100000 }, fixas: [], cartao: { fecha: 3, vence: 10, limite: 500000 }, ...cfg }, tx: [] });
const poe = (st, d, desc, v, o = {}) => { const x = R.montarTx(st, { id: 'c' + n, criado: ++n, d: `2026-${d}`, t: 'd', v, desc, cat: 'mercado', ac: COR, ...o }); st.tx.push(x); return x; };
const ks = (st, alvo, falta) => CF.suspeitos(st, alvo, falta, HOJE).map(o => o.k);
const JAN = '2027-01';

test('compara no sentido certo nas duas contas', () => {
  const st = base(); poe(st, '12-10', 'Feira', 3000); poe(st, '12-10', 'Uber', 2500, { ac: 'cartao' });
  assert.equal(CF.comparar(st, COR, 97000, HOJE).falta, 0);
  assert.equal(CF.comparar(st, COR, 95000, HOJE).falta, 2000); // banco com menos: faltou gasto
  assert.equal(CF.comparar(st, JAN, 4500, HOJE).falta, 2000); // fatura maior: faltou compra
  assert.equal(CF.comparar(st, JAN, 0, HOJE).falta, -2500);
});
test('a parcela que o Saldo só conta mais à frente não vira erro', () => {
  const st = base(); poe(st, '12-10', 'Uber', 2500, { ac: 'cartao' }); poe(st, '12-28', 'TV', 30000, { ac: 'cartao', par: 'p', pn: 2, pt: 5, ptv: 150000 });
  assert.deepEqual(CF.noSaldo(st, JAN, HOJE), { v: 2500, tudo: 32500 });
  assert.equal(CF.comparar(st, JAN, 2500, HOJE).falta, 0);
  const c = CF.comparar(st, JAN, 32500, HOJE); assert.equal(c.falta, 0); assert.ok(c.comAgendado);
});
test('gasto a mais: duplicado, simples e entrada que não caiu', () => {
  const st = base(); poe(st, '12-12', 'Padaria', 1890); poe(st, '12-13', 'Padaria', 1890);
  assert.deepEqual(ks(st, COR, -1890), ['dobro']);
  const s2 = base(); poe(s2, '12-12', 'Padaria', 1890); assert.deepEqual(ks(s2, COR, -1890), ['naosaiu']);
  const s3 = base(); poe(s3, '12-20', 'Venda', 45000, { t: 'r', cat: 'extra' }); assert.deepEqual(ks(s3, COR, 45000), ['naocaiu']);
});
test('gasto que falta: conta fixa, fatura paga, agendado e outra conta', () => {
  const f = { id: 'f1', nome: 'Internet', cat: 'casa', ac: COR, v: 11990, dia: 23, desde: '2026-12' };
  assert.equal(ks(base({ fixas: [f] }), COR, 11990)[0], 'fixa');
  assert.ok(!ks(base({ fixas: [f] }), COR, 500).includes('fixa')); // vence amanhã e não tem a ver
  const s = base(); poe(s, '11-20', 'Loja', 70000, { ac: 'cartao' }); assert.ok(ks(s, COR, 70000).includes('pagar'));
  const g = base(); poe(g, '12-24', 'Seguro', 8000); assert.equal(ks(g, COR, 8000)[0], 'agendado');
  const o = base({ vale: true }); poe(o, '12-15', 'Mercado', 6420, { ac: 'vale' }); assert.ok(ks(o, COR, 6420).includes('outra'));
});
test('compra perto do fechamento pode ser da fatura vizinha', () => {
  const st = base(); const a = poe(st, '12-02', 'Farmácia', 5230, { ac: 'cartao' }); assert.equal(a.comp, '2026-12');
  assert.deepEqual(CF.suspeitos(st, JAN, 5230, HOJE).map(o => [o.k, o.para]), [['virada', JAN]]);
  assert.deepEqual(CF.suspeitos(st, '2026-12', -5230, HOJE).map(o => [o.k, o.para]), [['virada', JAN]]);
  const b = base(); poe(b, '11-20', 'Farmácia', 5230, { ac: 'cartao' }); assert.ok(!ks(b, JAN, 5230).includes('virada'));
});
test('erro de digitação e compra que era parcelada', () => {
  assert.ok(CF.digitacao(4590).includes(5490)); assert.ok(CF.digitacao(4590).includes(45900)); assert.ok(CF.digitacao(4590).includes(459));
  assert.ok(CF.digitacao(4590).every(v => v > 0 && Number.isInteger(v)));
  const st = base(); poe(st, '12-10', 'Feira', 4590);
  const o = CF.suspeitos(st, COR, 900, HOJE)[0]; assert.equal(o.k, 'digito'); assert.equal(o.certoV, 5490);
  const r = base(); poe(r, '12-10', 'Venda', 5490, { t: 'r', cat: 'extra' }); assert.equal(CF.suspeitos(r, COR, 900, HOJE)[0].certoV, 4590); // entrou menos
  const p = base(); poe(p, '12-10', 'Geladeira', 299990, { ac: 'cartao' });
  const q = CF.suspeitos(p, JAN, -(299990 - 29999), HOJE)[0]; assert.equal(q.k, 'parcela'); assert.equal(q.n, 10); assert.equal(q.certoV, 29999);
});
test('todo suspeito marcado como certo fecha a conta quando corrigido', () => {
  const st = base({ vale: true }); let s = 11; const rnd = k => (s = (s * 16807) % 2147483647) % k;
  for (let i = 0; i < 120; i++) poe(st, `${rnd(2) ? '12' : '11'}-${String(1 + rnd(21)).padStart(2, '0')}`, ['Uber', 'Feira', 'Padaria', 'Cinema'][rnd(4)], 500 + rnd(9000), { ac: [COR, 'cartao', 'vale'][rnd(3)], t: rnd(9) ? 'd' : 'r', cat: 'mercado' });
  let vistos = 0;
  for (const alvo of [COR, JAN]) for (const x of st.tx.filter(x => CF.peso(x, alvo) !== null).slice(0, 40)) for (const falta of [x.v, -x.v, x.v * 9, 900, -900]) {
    const s0 = CF.noSaldo(st, alvo, HOJE).v, banco = alvo === COR ? s0 - falta : s0 + falta;
    for (const o of CF.suspeitos(st, alvo, falta, HOJE)) {
      if (!o.certo || !o.x) continue; vistos++;
      const y = { ...o.x }; let tx = st.tx.filter(z => z.id !== y.id);
      if (o.certoV) tx = [...tx, { ...y, v: o.certoV }]; else if (o.k === 'virada') tx = [...tx, { ...y, comp: o.para }];
      else if (o.k === 'outra') tx = [...tx, { ...y, ac: alvo === COR ? COR : 'cartao', comp: alvo === COR ? undefined : alvo }];
      const r = CF.comparar({ ...st, tx }, alvo, banco, HOJE).falta;
      assert.ok(Math.abs(r) <= (o.k === 'parcela' ? 1 : 0), `${o.k} deixou ${r}`);
    }
  }
  assert.ok(vistos > 100);
});
test('a conferência vale até algo anterior mudar', () => {
  const st = base(); const a = poe(st, '12-10', 'Feira', 3000);
  st.cfg.conf = CF.marcar(st, COR, 97000, HOJE);
  assert.ok(CF.valida(st.cfg.conf)); assert.ok(CF.situacao(st, COR).vale);
  poe(st, '12-22', 'Pão', 900); poe(st, '12-23', 'Pão', 900); assert.ok(CF.situacao(st, COR).vale); // compras novas não estragam
  assert.equal(CF.periodo(st, COR, '2026-12-23').desde, HOJE);
  a.v = 3500; assert.ok(!CF.situacao(st, COR).vale); assert.equal(CF.periodo(st, COR, HOJE).desde, null);
});
test('guarda só as últimas faturas e recusa registro com defeito', () => {
  const st = base(); for (const m of ['2026-09', '2026-10', '2026-11', '2026-12', JAN]) st.cfg.conf = CF.marcar(st, m, 100, HOJE);
  assert.deepEqual(Object.keys(st.cfg.conf.fat).sort(), ['2026-10', '2026-11', '2026-12', JAN]);
  for (const c of [null, [], { corrente: { d: '<b>', v: 1, a: 1 } }, { fat: { x: { d: HOJE, v: 1, a: 1 } } }, { corrente: { d: HOJE, v: 1.5, a: 0 } }]) assert.ok(!CF.valida(c));
});
test('sem cartão e sem diferença não quebra', () => {
  const st = base({ cartao: undefined }); assert.deepEqual(CF.faturasPara(st, HOJE), []); assert.deepEqual(CF.proximasFaturas(st, HOJE), []);
  assert.deepEqual(CF.suspeitos(st, COR, 0, HOJE), []); assert.deepEqual(CF.suspeitos(st, COR, 777, HOJE), []);
});
