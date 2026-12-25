// Backup que não veio do app: nada estranho pode entrar, e o que é do app tem de voltar inteiro.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/regras.js';
import * as P from '../js/parcelas.js';
import * as C from '../js/categorias.js';
import * as CX from '../js/carteira.js';
import * as E from '../js/entradas.js';

const cfg = (o = {}) => ({ v: 1, criado: '2026-12-01', ini: { corrente: 100000, reserva: 0, vale: 0 }, cartao: { fecha: 5, vence: 12, limite: null }, faturasIni: { '2027-01': 5000 }, reserva: true, vale: true, ultimaConta: 'cartao', ultimoBackup: null, ...o });
const tx = (o = {}) => ({ id: 'a1', criado: 1, d: '2026-12-10', t: 'd', v: 1000, desc: 'Padaria', cat: 'mercado', ac: 'corrente', ...o });
const le = (c = {}, t = [tx()], o = {}) => R.lerBackup({ app: 'saldo', versao: 1, exportado: '2026-12-20', cfg: cfg(c), tx: t, ...o });

test('tudo o que o app cria volta igual', () => {
  const st = { cfg: cfg({ semGasto: ['2026-12-03'], semReg: [], fixasNao: ['academia'] }), tx: [] }, add = o => st.tx.push(R.montarTx(st, { d: '2026-12-10', v: 1000, desc: 'x', ...o }));
  add({ t: 'd', ac: 'cartao', cat: 'compras' }); const compra = st.tx[0].id;
  add({ t: 'r', ac: 'cartao', cat: 'reembolso', orig: 'compras', est: compra });
  add({ t: 'r', ac: 'corrente', cat: 'salario', ent: 'e1', entm: '2026-12' });
  add({ t: 'd', ac: 'corrente', cat: 'casa', fix: 'f1', fixm: '2026-12', imp: '2026-12-10|-1000|LUZ|1', ext: 'PIX ENVIADO "LUZ" <1>' });
  add({ t: 'd', ac: 'vale', cat: 'mercado', car: '7f9c2ba4-e88f-4f2a-9d1e-0123456789ab', loja: "McDonald's & Cia", pre: true });
  add({ t: 't', de: 'corrente', para: 'cartao', cat: 'fatura' }); add({ t: 't', de: 'corrente', para: 'reserva', cat: 'reserva' });
  add({ t: 'a', v: -300, ac: 'cartao', cat: 'ajuste', comp: '2027-01' }); add({ t: 'a', v: 300, ac: 'corrente', cat: 'ajuste' });
  st.tx.push(...P.criar(st, { d: '2026-12-10', t: 'd', v: 10000, cat: 'compras', desc: 'TV', ac: 'cartao' }, 3));
  const r = R.lerBackup(JSON.parse(JSON.stringify(R.gerarBackup(st, '2026-12-20'))));
  assert.equal(r.erro, undefined);
  assert.deepEqual(r.st, JSON.parse(JSON.stringify(st)));
});

test('texto que viraria código na tela é recusado', () => {
  const mau = '"><img src=x onerror=alert(1)>';
  for (const o of [{ id: mau }, { est: mau }, { orig: mau }, { fix: mau, fixm: '2026-12' }, { fix: 'f', fixm: mau }, { comp: mau }, { cat: mau }, { desc: { a: 1 } }]) assert.equal(le({}, [tx(o)]).ok, false, JSON.stringify(o));
  assert.equal(le({ faturasIni: { [mau]: 100 } }).ok, false);
  assert.equal(le({}, [tx({ desc: mau })]).ok, true); // descrição pode ter qualquer texto: a tela protege
});

test('nomes que o JavaScript já usa não passam', () => {
  for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    assert.equal(le({}, [tx({ cat: k })]).ok, false, k);
    assert.equal(le({}, [tx({ id: k })]).ok, false, k);
    assert.equal(E.valida({ id: 'e1', nome: 'x', cat: k, ac: 'corrente', v: 1, regra: 'dia', dia: 5, desde: '2026-12' }), false);
    assert.ok(Array.isArray(C.cat(k)));
  }
});

test('datas e valores impossíveis são recusados', () => {
  for (const o of [{ d: '2026-13-45' }, { d: '2026-02-30' }, { v: 1e300 }, { v: 1.5 }, { v: '10' }, { ac: 'cartao' }, { ac: 'cartao', comp: '2027-13' }]) assert.equal(le({}, [tx(o)]).ok, false, JSON.stringify(o));
  assert.equal(le({ ini: { corrente: 'abc' } }).ok, false);
  assert.equal(le({ cartao: { fecha: 5, vence: 12, limite: 'x' } }).ok, false);
  assert.equal(le({ faturasIni: { '2027-01': 'x' } }).ok, false);
  assert.ok(le({}, [tx({ d: '2028-02-29' })]).ok);
});

test('o que não mexe no dinheiro é consertado', () => {
  const r = le({ criado: undefined, ultimoBackup: 5, ultimaConta: 'x', semGasto: 5, semReg: ['2026-12-03', 'x'], fixasNao: [1, 'academia'] });
  assert.ok(r.ok);
  const c = r.st.cfg;
  assert.deepEqual([c.criado, c.ultimoBackup, c.ultimaConta, c.semGasto, c.semReg, c.fixasNao], ['2026-12-10', null, undefined, [], ['2026-12-03'], ['academia']]);
});

test('a planilha do Apple Pay só volta com endereço do Google', () => {
  const url = 'https://script.google.com/macros/s/AKfy_c-1/exec';
  assert.equal(CX.ligacao({ url: 'https://outro.site/exec' }), null);
  assert.equal(CX.ligacao({ url: 'https://script.google.com.outro.site/macros/s/a/exec' }), null);
  for (const v of [undefined, null, 5, 'x', {}, { url: 5 }]) assert.equal(CX.ligacao(v), null);
  assert.deepEqual(CX.ligacao({ url, vistos: 5, cartoes: { nu: 'cartao', x: 'outra' } }), { url, vistos: [], cartoes: { nu: 'cartao' } });
  assert.deepEqual(CX.ligacao({ url, vistos: ['a'], cartoes: { nu: 'vale' } }), { url, vistos: ['a'], cartoes: { nu: 'vale' } });
  const c = { id: 'a', quando: '2026-12-20T12:00:00', valor: '', loja: 'Padaria', cartao: 'nu' };
  assert.deepEqual(CX.ligacao({ url, vistos: [], cartoes: {}, semValor: [c, null, 5, { ...c, id: 7 }, { ...c, quando: '2026-99-99' }, { ...c, loja: { x: 1 }, cartao: 3 }] }).semValor, [c, { ...c, loja: '[object Object]', cartao: '3' }]);
});
