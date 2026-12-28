// Testes das compras da Carteira, com dados inventados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as C from '../js/carteira.js';
import * as E from '../js/extrato.js';
import * as R from '../js/regras.js';

const estado = () => ({ cfg: { criado: '2026-12-01', ini: { corrente: 100000 }, cartao: { fecha: 3, vence: 10 }, faturasIni: {}, caixa: { url: 'x', vistos: [], cartoes: { debito: 'corrente', credito: 'cartao' } } }, tx: [] });
const compra = (id, valor, loja, cartao = 'Débito', quando = '2026-12-20T12:00:00') => ({ id, quando, valor, loja, cartao });
const manual = (st, d, v, desc, cat, extra = {}) => { const x = R.montarTx(st, { d, t: 'd', v, ac: 'corrente', desc, cat, ...extra }); st.tx.push(x); return x; };

test('lê o valor em português e em inglês', () => {
  for (const [t, v] of [['R$ 43,00', 4300], ['R$43.00', 4300], ['43', 4300], ['43.5', 4350], ['1.234,50', 123450], ['R$1,234.50', 123450], ['1.234', 123400], ['BRL 9.90', 990], ['R$\u00a07,05', 705]]) assert.equal(C.lerValor(t), v, t);
  for (const t of ['', null, '0', 'R$ 0,00', '-5,00', 'US$ 10.00', '$10.00', '€ 5,00', 'abc']) assert.equal(C.lerValor(t), null, String(t));
});

test('lança na conta do cartão, com categoria e fatura', () => {
  const st = estado(), p = C.planejar(st, [compra('a', 'R$ 43,00', 'CINEMARK 0432'), compra('b', '20,00', 'Loja Nova Qualquer', 'Crédito')]);
  assert.deepEqual(p.novos.map(x => [x.desc, x.cat, x.ac, x.v, x.d]), [['Cinemark', 'lazer', 'corrente', 4300, '2026-12-20'], ['Loja Nova Qualquer', 'compras', 'cartao', 2000, '2026-12-20']]);
  assert.equal(p.novos[1].comp, '2027-01');
  assert.deepEqual(p.vistos, ['a', 'b']);
});

test('não lança duas vezes, nem o que você excluiu', () => {
  const st = estado(), cs = [compra('a', '10,00', 'X Y')], p = C.planejar(st, cs);
  st.tx.push(...p.novos);
  assert.equal(C.planejar(st, cs).novos.length, 0);
  st.tx = []; st.cfg.caixa.vistos = p.vistos;
  assert.equal(C.planejar(st, cs).novos.length, 0);
});

test('cartão desconhecido espera a sua resposta, sem ser dado como visto', () => {
  const st = estado(), cs = [compra('a', '10,00', 'X Y', 'Cartão Novo'), compra('b', '5,00', 'X Y', 'cartao novo')];
  const p = C.planejar(st, cs);
  assert.equal(p.novos.length, 0); assert.deepEqual(p.vistos, []);
  assert.deepEqual(p.espera.map(e => [e.k, e.n]), [['cartao novo', 2]]);
  st.cfg.caixa.cartoes['cartao novo'] = 'corrente';
  assert.equal(C.planejar(st, cs).novos.length, 2);
});

test('sem valor em reais não vira lançamento', () => {
  const p = C.planejar(estado(), [compra('a', '', 'Padaria'), compra('b', 'US$ 5.00', 'Shop')]);
  assert.equal(p.novos.length, 0); assert.equal(p.semValor.length, 2);
});

test('a compra sem valor fica guardada até virar lançamento ou ser dispensada', () => {
  const st = estado(), cx = st.cfg.caixa, cs = [compra('a', '', 'PADARIA SOL'), compra('b', 'US$ 5.00', 'Shop', 'Crédito', '2026-12-21T09:30:00')];
  const busca = r => { const p = C.planejar(st, r); cx.vistos = p.vistos; cx.semValor = p.faltam; return p; };
  assert.equal(busca(cs).semValor.length, 2);
  assert.equal(busca(cs).semValor.length, 0); // avisa uma vez só
  busca([]); busca(cs); // resposta vazia da planilha não apaga nem duplica
  assert.deepEqual(C.semValorAbertas(st).map(c => c.id), ['b', 'a']);
  const r = C.rascunho(st, C.semValorAbertas(st)[1]);
  assert.deepEqual([r.d, r.desc, r.cat, r.ac], ['2026-12-20', 'Padaria Sol', 'mercado', 'corrente']);
  assert.equal(C.rascunho(st, compra('z', '', 'X Y', 'Outro')).ac, null);
  const x = R.montarTx(st, { ...r, t: 'd', v: 900, car: 'a', loja: r.desc }); st.tx.push(x);
  assert.deepEqual(C.semValorAbertas(st).map(c => c.id), ['b']);
  st.tx = []; assert.equal(C.semValorAbertas(st).length, 2); // desfez: volta a esperar
  st.tx = [x]; cx.semValor = cx.semValor.filter(c => c.id !== 'b'); busca(cs); // b dispensada
  assert.deepEqual([cx.semValor, C.planejar(st, cs).novos], [[], []]);
});

test('a compra excluída não volta depois de uma resposta vazia ou pela metade', () => {
  const st = estado(), cx = st.cfg.caixa, cs = [compra('a', '10,00', 'Bar'), compra('b', '', 'Padaria'), compra('c', '5,00', 'Café')];
  const busca = r => { const p = C.planejar(st, r); cx.vistos = p.vistos; cx.semValor = p.faltam; return p; };
  assert.equal(busca(cs).novos.length, 2);
  cx.semValor = []; // dispensada; e os lançamentos nunca entraram em st.tx, como se excluídos
  for (const r of [[], [cs[2]], [], cs]) assert.deepEqual([busca(r).novos.length, cx.semValor.length], [0, 0]);
  assert.equal(busca([...cs, compra('d', '7,00', 'Nova')]).novos.length, 1); // compra nova continua entrando
});

test('a memória do que já foi visto tem limite e guarda sempre as que estão na planilha', () => {
  const st = estado(); st.cfg.caixa.semValor = []; st.cfg.caixa.vistos = Array.from({ length: 1000 }, (_, i) => 'v' + i);
  const v = C.planejar(st, [compra('v0', '1,00', 'X'), compra('n', '2,00', 'Y')]).vistos;
  assert.equal(v.length, 1000); assert.equal(new Set(v).size, 1000);
  assert.ok(v.includes('v0') && v.includes('n') && v.includes('v999') && !v.includes('v1'));
});

test('desconectar e conectar de novo não traz de volta a excluída, mas traz a que espera valor', () => {
  const st = estado(), cs = [compra('a', '10,00', 'Bar'), compra('b', '', 'Padaria')];
  const p = C.planejar(st, cs); Object.assign(st.cfg.caixa, { vistos: p.vistos, semValor: p.faltam });
  C.desligar(st.cfg); assert.equal(st.cfg.caixa, undefined);
  C.ligar(st.cfg, 'y'); assert.equal(st.cfg.cxVistos, undefined);
  st.cfg.caixa.cartoes = { debito: 'corrente' };
  const q = C.planejar(st, cs);
  assert.deepEqual([q.novos, q.faltam.map(c => c.id)], [[], ['b']]);
});

test('na primeira busca da versão nova, as esquecidas voltam; as excluídas com valor, não', () => {
  const st = estado(); st.cfg.caixa.vistos = ['a', 'b'];
  const p = C.planejar(st, [compra('a', '', 'Padaria'), compra('b', '10,00', 'Bar')]);
  assert.deepEqual([p.faltam.map(c => c.id), p.novos], [['a'], []]);
});

test('casa com o que já existe: à mão no mesmo dia, extrato até 3 dias depois', () => {
  const st = estado();
  const hoje = manual(st, '2026-12-20', 1000, 'Lanche', 'restaurante');
  manual(st, '2026-12-19', 500, 'Metrô de ontem', 'transporte');
  const banco = manual(st, '2026-12-22', 700, 'Loja', 'compras', { imp: 'k' });
  const p = C.planejar(st, [compra('a', '10,00', 'BAR'), compra('b', '5,00', 'METRO'), compra('c', '7,00', 'LOJA'), compra('d', '10,00', 'BAR')]);
  assert.deepEqual(p.casados.map(x => x.id), [hoje.id, banco.id]);
  assert.equal(p.casados[0].desc, 'Lanche');
  assert.deepEqual(p.novos.map(x => x.car), ['b', 'd']); // a de ontem é outra; a 2ª de 10,00 também
});

test('aprende a categoria que você corrigiu, mesmo com outro nome', () => {
  const st = estado(), p = C.planejar(st, [compra('a', '10,00', 'BISTRO 55')]);
  st.tx.push({ ...p.novos[0], desc: 'Almoço de sexta', cat: 'lazer' });
  assert.equal(C.planejar(st, [compra('b', '12,00', 'BISTRO 55')]).novos[0].cat, 'lazer');
});

test('o extrato importado depois reconhece a compra da Carteira', () => {
  const st = estado(); st.tx.push(...C.planejar(st, [compra('a', '43,00', 'CINEMARK')]).novos);
  const L = { banco: 'itau-cc', conta: 'corrente', saldos: [], linhas: [{ d: '2026-12-21', tipo: 'COMPRA DÉBITO', desc: 'CINEMARK XYZ', v: -4300 }] };
  const plano = E.planejar(st, L);
  assert.equal(plano.itens[0].grupo, 'lancado');
  const { put } = E.executar(st, plano, { novos: new Set(), forcar: new Set(), anteriores: false });
  assert.ok(put[0].car === 'a' && put[0].imp);
});

test('script da planilha: guarda, ignora teste vazio e devolve', () => {
  const linhas = [];
  const faixa = (r, c, n = 1) => ({ setNumberFormat() { return this; }, setValues(v) { v.forEach((l, i) => { linhas[r - 1 + i] = l; }); return this; }, getDisplayValues: () => linhas.slice(r - 1, r - 1 + n) });
  let folha = null;
  const aba = { getRange: (r, c, n) => (typeof r === 'string' ? faixa(1, 1) : faixa(r, c, n)), setFrozenRows() {}, getLastRow: () => linhas.length };
  let id = 0;
  const ctx = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => folha, insertSheet: () => (folha = aba) }) },
    ContentService: { MimeType: { JSON: 'j' }, createTextOutput: t => ({ setMimeType: () => t }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { getUuid: () => 'id' + ++id, formatDate: () => '2026-12-20T12:00:00' },
  });
  vm.runInContext(readFileSync(new URL('../carteira/caixa-de-entrada.gs', import.meta.url), 'utf8'), ctx);
  const post = o => JSON.parse(ctx.doPost({ postData: { contents: typeof o === 'string' ? o : JSON.stringify(o) } }));
  assert.deepEqual(JSON.parse(ctx.doGet()).compras, []);
  assert.equal(post({ valor: '', loja: '' }).teste, true);
  assert.equal(post('nada').ok, false);
  post({ valor: 'R$ 43,00', loja: 'CINEMARK', cartao: 'Débito' });
  const r = JSON.parse(ctx.doGet());
  assert.equal(r.app, 'saldo-caixa');
  assert.equal(C.planejar(estado(), r.compras).novos[0].v, 4300);
  post({ valor: 'aviso', loja: 'Pix enviado Você enviou R$ 45,00 para ANA SOUZA', cartao: 'Itaú' }); // o aviso do banco usa os mesmos três campos
  assert.deepEqual(C.planejar(estado(), JSON.parse(ctx.doGet()).compras).novos.map(x => [x.desc, x.v]), [['Cinemark', 4300], ['Pix para Ana Souza', 4500]]);
});
