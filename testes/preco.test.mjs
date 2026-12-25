// Testes da conta fixa que veio com um valor diferente do cadastro.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/regras.js';
import * as M from '../js/mes.js';
import * as F from '../js/frente.js';

const HOJE = '2026-12-25';
const net = { id: 'f1', nome: 'Vivo Fibra', cat: 'casa', ac: 'corrente', v: 11990, dia: 23, desde: '2026-08' };
const estado = (fixas, vs = {}) => { const st = { cfg: { criado: '2026-01-01', ini: { corrente: 100000 }, cartao: null, faturasIni: {}, fixas }, tx: [] };
  for (const [m, v] of Object.entries(vs)) paga(st, fixas[0], m, v); return st; };
const paga = (st, f, m, v) => st.tx.push({ ...M.lancarFixa(st, f, m, HOJE, { v, d: M.venceEm(f, m) }), id: `${f.id}-${m}`, criado: 1 });
const responde = (st, fn, d = M.mudou(st, st.cfg.fixas[0])) => { st.cfg.fixas = [fn(st.cfg.fixas[0], d)]; return st.cfg.fixas[0]; };
const subiu = () => estado([net], { '2026-10': 11990, '2026-11': 11990, '2026-12': 13990 });

test('avisa quando o último lançamento difere do cadastro em R$ 1 ou mais', () => {
  const d = M.mudou(subiu(), net); assert.deepEqual([d.m, d.v, d.dif], ['2026-12', 13990, 2000]);
  for (const [v, tem] of [[11990, false], [12089, false], [12090, true], [11891, false], [11890, true]]) assert.equal(!!M.mudou(estado([net], { '2026-12': v }), net), tem, String(v));
  assert.equal(M.mudou(estado([net]), net), null);
  assert.deepEqual(M.mudaram(estado([{ ...net, varia: true }], { '2026-12': 15000 })), []);
});
test('usar o preço novo corrige os próximos meses e o lançamento de um toque', () => {
  const st = subiu(); assert.equal(F.frente(st, '2027-01', HOJE).total, 11990);
  const f = responde(st, M.usarPreco);
  assert.equal(M.mudou(st, f), null); assert.equal(F.frente(st, '2027-01', HOJE).total, 13990);
  assert.equal(M.lancarFixa(st, f, '2027-01', '2027-01-23').v, 13990);
  paga(st, f, '2027-01', 13990); assert.equal(M.mudou(st, f), null);
  paga(st, f, '2027-02', 14990); assert.equal(M.mudou(st, f).dif, 1000); // subiu de novo: pergunta de novo
});
test('foi só uma vez: não pergunta de novo, mas pergunta se repetir', () => {
  const st = subiu(), f = responde(st, M.manterPreco);
  assert.equal(f.v, 11990); assert.equal(M.mudou(st, f), null); assert.deepEqual(M.reajustes(st, HOJE), []);
  paga(st, f, '2027-01', 11990); assert.equal(M.mudou(st, f), null); assert.deepEqual(M.reajustes(st, '2027-01-25'), []);
  paga(st, f, '2027-02', 13990); assert.equal(M.mudou(st, f).m, '2027-02');
});
test('o valor muda todo mês: vira aproximado e não pergunta mais', () => {
  const st = subiu(), f = responde(st, M.variaSempre); assert.deepEqual([f.v, f.varia], [13990, true]);
  paga(st, f, '2027-01', 20000); assert.equal(M.mudou(st, f), null); assert.deepEqual(M.reajustes(st, HOJE), []);
});
test('trocar o valor no cadastro não gera pergunta sobre o que já passou', () => {
  const st = estado([net], { '2026-11': 11990, '2026-12': 11990 }), f = st.cfg.fixas[0] = M.editada(st, net, { v: 13990 });
  assert.equal(M.mudou(st, f), null); const [r] = M.reajustes(st, HOJE); assert.deepEqual([r.dif, r.m, r.falta], [2000, '2027-01', false]);
  assert.equal(M.editada(st, net, { v: 11990, nome: 'Vivo' }).visto, undefined);
});
test('lançamento corrigido ou apagado leva o aviso junto', () => {
  const st = subiu(); st.tx.at(-1).v = 11990; assert.equal(M.mudou(st, net), null);
  const s2 = subiu(); s2.tx.pop(); assert.equal(M.mudou(s2, net), null);
});
test('reajustes: de quanto para quanto, desde quando, e só os recentes', () => {
  const st = subiu(); let [r] = M.reajustes(st, HOJE); assert.deepEqual([r.antes, r.v, r.dif, r.m, r.falta], [11990, 13990, 2000, '2026-12', true]);
  responde(st, M.usarPreco); [r] = M.reajustes(st, HOJE); assert.deepEqual([r.antes, r.v, r.m, r.falta], [11990, 13990, '2026-12', false]);
  for (const m of ['2027-01', '2027-02', '2027-03']) paga(st, st.cfg.fixas[0], m, 13990);
  assert.equal(M.reajustes(st, '2027-02-25').length, 1); assert.equal(M.reajustes(st, '2027-03-25').length, 0);
  const novo = estado([net], { '2026-12': 13990 }); assert.equal(M.reajustes(novo, HOJE)[0].antes, 11990); // primeira vez já veio diferente
  const caiu = estado([net], { '2026-11': 11990, '2026-12': 9990 }); assert.equal(M.reajustes(caiu, HOJE)[0].dif, -2000);
});
test('backup guarda as respostas e recusa as malformadas', () => {
  const st = subiu(); responde(st, M.manterPreco);
  const le = muda => { const b = JSON.parse(JSON.stringify(R.gerarBackup(st, HOJE))); muda(b.cfg.fixas[0]); return R.lerBackup(b); };
  const bom = le(() => {}); assert.ok(!bom.erro, bom.erro); assert.deepEqual([bom.st.cfg.fixas[0].visto, bom.st.cfg.fixas[0].fora], ['2026-12', ['2026-12']]);
  assert.ok(le(f => { f.visto = '<img>'; }).erro); assert.ok(le(f => { f.fora = ['x']; }).erro); assert.ok(le(f => { f.fora = 5; }).erro);
});
