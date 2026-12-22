// Testes das regras de dinheiro. Rodar: node --test testes/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/regras.js';
import { sugerir } from '../js/categorias.js';

const cartao = { fecha: 3, vence: 10, limite: 500000 };
const base = (tx = [], extra = {}) => ({
  cfg: { ini: { corrente: 318000, reserva: 850000, vale: 41230 }, cartao, faturasIni: {}, ...extra }, tx,
});
let n = 0;
const tx = (st, d) => { const x = R.montarTx(st, { id: 't' + (++n), ...d }); st.tx.push(x); return x; };

test('centavos: soma exata, sem erro de arredondamento', () => {
  assert.equal(R.centavos('0,10') + R.centavos('0,20'), 30);
  assert.equal(R.centavos('1.234,56'), 123456);
  assert.equal(R.centavos('R$ 12'), 1200);
  assert.equal(R.centavos('12,5'), 1250);
  assert.equal(R.centavos('1234.56'), 123456);
  assert.equal(R.centavos('-50,00'), -5000);
  assert.equal(R.centavos('abc'), null);
});

test('brl formata no padrão brasileiro', () => {
  assert.equal(R.brl(123456).replace(/\s/g, ' '), 'R$ 1.234,56');
  assert.equal(R.brl(-990).replace(/\s/g, ' '), '-R$ 9,90');
  assert.equal(R.brl(450000, true).replace(/\s/g, ' '), 'R$ 4.500');
});

test('datas: meses, dias e fim de mês', () => {
  assert.equal(R.somaMeses('2026-12', 1), '2027-01');
  assert.equal(R.somaMeses('2027-01', -1), '2026-12');
  assert.equal(R.somaMeses('2026-05', -17), '2024-12');
  assert.equal(R.somaDias('2026-12-31', 1), '2027-01-01');
  assert.equal(R.diasEntre('2026-12-17', '2027-01-10'), 24);
  assert.equal(R.ultimoDia(2028, 2), 29);
});

test('fatura pelo fechamento: fecha dia 3, vence dia 10', () => {
  assert.equal(R.faturaDe('2026-12-02', cartao), '2026-12'); // antes do fechamento
  assert.equal(R.faturaDe('2026-12-03', cartao), '2027-01'); // no dia do fechamento já vai para a próxima
  assert.equal(R.faturaDe('2026-12-17', cartao), '2027-01');
  assert.equal(R.faturaDe('2026-12-31', cartao), '2027-01');
  assert.equal(R.fechamentoDe('2027-01', cartao), '2027-01-03');
  assert.equal(R.vencimentoDe('2027-01', cartao), '2027-01-10');
});

test('fatura pelo fechamento: fecha dia 25, vence dia 5 do mês seguinte', () => {
  const c = { fecha: 25, vence: 5 };
  assert.equal(R.faturaDe('2026-12-20', c), '2027-01');
  assert.equal(R.faturaDe('2026-12-25', c), '2027-02');
  assert.equal(R.fechamentoDe('2027-01', c), '2026-12-25');
  assert.equal(R.vencimentoDe('2027-01', c), '2027-01-05');
});

test('fatura: fechamento dia 31 em fevereiro usa o último dia', () => {
  const c = { fecha: 31, vence: 8 };
  assert.equal(R.faturaDe('2027-02-27', c), '2027-03'); // fecha 28/02, vence 08/03
  assert.equal(R.faturaDe('2027-02-28', c), '2027-04'); // no fechamento: próxima fatura
  assert.equal(R.fechamentoDe('2027-03', c), '2027-02-28');
  assert.equal(R.fechamentoDe('2027-05', c), '2027-04-30');
});

test('saldo = corrente − fatura aberta; vale e reserva ficam fora', () => {
  const st = base();
  tx(st, { d: '2026-12-17', t: 'd', v: 1840, ac: 'cartao', cat: 'transporte', desc: 'Uber' });
  tx(st, { d: '2026-12-17', t: 'd', v: 4290, ac: 'cartao', cat: 'delivery', desc: 'iFood' });
  tx(st, { d: '2026-12-16', t: 'd', v: 3850, ac: 'vale', cat: 'restaurante', desc: 'Almoço' });
  tx(st, { d: '2026-12-13', t: 'd', v: 12000, ac: 'corrente', cat: 'transporte', desc: 'Posto' });
  const s = R.saldos(st);
  assert.equal(s.corrente, 318000 - 12000);
  assert.equal(s.cartao, 1840 + 4290);
  assert.equal(s.vale, 41230 - 3850);
  assert.equal(R.saldoLivre(st), 318000 - 12000 - 6130);
});

test('receita na corrente aumenta o saldo; transferência para a reserva não é gasto', () => {
  const st = base();
  tx(st, { d: '2026-12-15', t: 'r', v: 320000, ac: 'corrente', cat: 'salario', desc: 'Salário' });
  tx(st, { d: '2026-12-15', t: 't', v: 100000, de: 'corrente', para: 'reserva', cat: 'reserva', desc: 'Para a reserva' });
  const s = R.saldos(st);
  assert.equal(s.corrente, 318000 + 320000 - 100000);
  assert.equal(s.reserva, 850000 + 100000);
  const m = R.resumoMes(st, '2026-12');
  assert.equal(m.entrou, 320000);
  assert.equal(m.saiu, 0);
  assert.equal(m.reserva, 100000);
});

test('pagar a fatura é transferência: some da corrente e da dívida, o saldo livre não muda', () => {
  const st = base();
  tx(st, { d: '2026-12-01', t: 'd', v: 50000, ac: 'cartao', cat: 'mercado', desc: 'Mercado' }); // fatura de dezembro
  tx(st, { d: '2026-12-05', t: 'd', v: 2000, ac: 'cartao', cat: 'transporte', desc: 'Uber' }); // fatura de janeiro
  const antes = R.saldoLivre(st);
  const sit = R.situacaoCartao(st, '2026-12-08');
  assert.equal(sit.aberta, '2027-01');
  assert.equal(sit.total, 2000);
  assert.deepEqual(sit.pagar.map(p => [p.key, p.total, p.dias]), [['2026-12', 50000, 2]]);
  assert.equal(R.faturaParaPagar(st, '2026-12-08'), '2026-12');
  const p = tx(st, { d: '2026-12-10', t: 't', v: 50000, de: 'corrente', para: 'cartao', cat: 'fatura', desc: 'Fatura de dezembro' });
  assert.equal(p.comp, '2026-12');
  assert.equal(R.saldoLivre(st), antes);
  assert.equal(R.saldos(st).corrente, 318000 - 50000);
  assert.equal(R.situacaoCartao(st, '2026-12-10').pagar.length, 0);
  assert.equal(R.situacaoCartao(st, '2026-12-10').divida, 2000);
});

test('fatura inicial informada na abertura entra na dívida e pode ser paga', () => {
  const st = base([], { faturasIni: { '2026-12': 120430, '2027-01': 30000 } });
  assert.equal(R.saldoLivre(st), 318000 - 150430);
  const sit = R.situacaoCartao(st, '2026-12-05');
  assert.equal(sit.pagar[0].total, 120430);
  assert.equal(sit.pagar[0].dias, 5);
  assert.equal(sit.total, 30000);
  assert.equal(sit.disponivel, 500000 - 150430);
});

test('fatura vencida e não paga continua aparecendo, com dias negativos', () => {
  const st = base([], { faturasIni: { '2026-12': 10000 } });
  const sit = R.situacaoCartao(st, '2026-12-17');
  assert.equal(sit.pagar[0].dias, -7);
});

test('ajuste de saldo corrige a conta sem virar gasto', () => {
  const st = base();
  tx(st, { d: '2026-12-17', t: 'a', v: -2550, ac: 'corrente', cat: 'ajuste', desc: 'Ajuste de saldo' });
  tx(st, { d: '2026-12-17', t: 'a', v: 990, ac: 'cartao', cat: 'ajuste', desc: 'Ajuste da fatura' });
  assert.equal(R.saldos(st).corrente, 318000 - 2550);
  assert.equal(R.situacaoCartao(st, '2026-12-17').total, 990);
  assert.equal(R.resumoMes(st, '2026-12').saiu, 0);
});

test('compra no cartão pesa no mês em que a fatura vence', () => {
  const st = base();
  tx(st, { d: '2026-12-02', t: 'd', v: 1000, ac: 'cartao', cat: 'mercado', desc: 'a' });
  tx(st, { d: '2026-12-17', t: 'd', v: 2000, ac: 'cartao', cat: 'mercado', desc: 'b' });
  tx(st, { d: '2026-12-17', t: 'd', v: 400, ac: 'corrente', cat: 'mercado', desc: 'c' });
  assert.deepEqual(R.gastosPorCategoria(st, '2026-12'), { mercado: 1400 });
  assert.deepEqual(R.gastosPorCategoria(st, '2027-01'), { mercado: 2000 });
});

test('estorno no cartão abate a fatura', () => {
  const st = base();
  tx(st, { d: '2026-12-17', t: 'd', v: 5000, ac: 'cartao', cat: 'compras', desc: 'Loja' });
  tx(st, { d: '2026-12-18', t: 'r', v: 5000, ac: 'cartao', cat: 'reembolso', desc: 'Estorno' });
  assert.equal(R.saldos(st).cartao, 0);
});

test('sem cartão, o saldo livre é a corrente', () => {
  const st = { cfg: { ini: { corrente: 1000 }, cartao: null }, tx: [] };
  assert.equal(R.saldoLivre(st), 1000);
});

test('backup: ida e volta, e arquivos com defeito são recusados', () => {
  const st = base();
  tx(st, { d: '2026-12-17', t: 'd', v: 1840, ac: 'cartao', cat: 'transporte', desc: 'Uber' });
  const b = JSON.parse(JSON.stringify(R.gerarBackup(st, '2026-12-17')));
  const r = R.lerBackup(b);
  assert.ok(r.ok);
  assert.equal(R.saldoLivre(r.st), R.saldoLivre(st));
  assert.equal(R.lerBackup({ app: 'outro' }).ok, false);
  assert.equal(R.lerBackup({ ...b, versao: 99 }).ok, false);
  assert.equal(R.lerBackup({ ...b, tx: [{ ...b.tx[0], v: 18.4 }] }).ok, false); // valor quebrado
  assert.equal(R.lerBackup({ ...b, tx: [b.tx[0], b.tx[0]] }).ok, false); // id repetido
});

test('sugestão de categoria pela descrição', () => {
  const c = d => sugerir(d)?.cat;
  assert.equal(c('iFood'), 'delivery');
  assert.equal(c('Uber'), 'transporte');
  assert.equal(c('Uber Eats'), 'delivery');
  assert.equal(c('Pão de Açúcar'), 'mercado');
  assert.equal(c('Mercado Livre'), 'compras');
  assert.equal(c('Drogasil'), 'saude');
  assert.equal(c("McDonald's"), 'restaurante');
  assert.equal(c('Netflix'), 'assinaturas');
  assert.equal(c('99 Pop'), 'transporte');
  assert.equal(c('Timbó'), undefined); // "tim" só inteiro
  assert.equal(c('x'), undefined);
  const hist = [{ t: 'd', desc: 'Padaria Real', cat: 'restaurante', ac: 'vale' }];
  assert.deepEqual(sugerir('padaria real', hist), { cat: 'restaurante', ac: 'vale', de: 'historico' });
});

test('agendado: só mexe no saldo quando o dia chega', () => {
  const st = base(), h = '2026-12-21';
  tx(st, { d: '2027-01-15', t: 'd', v: 50000, ac: 'corrente', cat: 'outros', desc: 'Boleto' });
  tx(st, { d: '2027-01-05', t: 'r', v: 290000, ac: 'corrente', cat: 'salario', desc: 'Salário' });
  tx(st, { d: '2026-12-28', t: 'd', v: 7000, ac: 'cartao', cat: 'lazer', desc: 'Show' });
  assert.equal(R.saldoLivre(st, h), 318000);
  assert.equal(R.saldoLivre(st, '2026-12-28'), 311000);
  assert.equal(R.saldoLivre(st, '2027-01-05'), 601000);
  assert.equal(R.saldoLivre(st, '2027-01-15'), 551000);
  const s = R.situacaoCartao(st, h);
  assert.equal(s.total, 0); assert.equal(s.agendado, 7000); assert.equal(s.disponivel, 493000);
});

test('pagamento de fatura agendado: some do aviso, mas a dívida continua até o dia', () => {
  const st = base([], { faturasIni: { '2026-12': 120000 } });
  tx(st, { d: '2026-12-10', t: 't', v: 120000, de: 'corrente', para: 'cartao', cat: 'fatura', desc: 'Fatura' });
  const a = R.situacaoCartao(st, '2026-12-05');
  assert.equal(a.pagar.length, 0); assert.equal(a.divida, 120000); assert.equal(a.disponivel, 380000);
  assert.equal(R.saldoLivre(st, '2026-12-05'), R.saldoLivre(st, '2026-12-10')); // pagar não muda o que é seu
});

test('estorno ligado à compra abate a categoria e o mês, sem virar receita', () => {
  const st = base();
  const c = tx(st, { d: '2026-12-17', t: 'd', v: 5000, ac: 'cartao', cat: 'compras', desc: 'Loja' });
  tx(st, { d: '2026-12-18', t: 'r', v: 2000, ac: 'cartao', cat: 'reembolso', desc: 'Estorno', est: c.id, orig: 'compras' });
  assert.deepEqual(R.gastosPorCategoria(st, '2027-01'), { compras: 3000 });
  const m = R.resumoMes(st, '2027-01'); assert.equal(m.saiu, 3000); assert.equal(m.entrou, 0);
  assert.equal(R.resumoMes(st, '2026-12').entrou, 0);
  assert.deepEqual(R.estornado(st), { [c.id]: 2000 });
  assert.ok(R.lerBackup(JSON.parse(JSON.stringify(R.gerarBackup(st, '2026-12-18')))).ok);
});
