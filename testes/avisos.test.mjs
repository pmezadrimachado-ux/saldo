// Avisos do banco (Pix e compras) que chegam pela planilha. Textos inventados:
// o app não depende de uma frase exata, e o que não entende vira pergunta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../js/avisos.js';
import * as C from '../js/carteira.js';
import * as E from '../js/extrato.js';
import * as M from '../js/mes.js';
import * as R from '../js/regras.js';

const estado = (cartoes = { itau: 'cartao' }) => ({ cfg: { criado: '2026-12-01', ini: { corrente: 100000 }, cartao: { fecha: 3, vence: 10 }, faturasIni: {}, caixa: { url: 'x', vistos: [], cartoes } }, tx: [] });
const aviso = (id, texto, h = '12:00:00', d = '2026-12-20') => ({ id, quando: `${d}T${h}`, valor: 'aviso', loja: texto, cartao: 'Itaú' });
const apple = (id, valor, loja, h = '12:00:00') => ({ id, quando: `2026-12-20T${h}`, valor, loja, cartao: 'Itaú' });
const passo = (st, cs) => { const p = C.planejar(st, cs); st.tx.push(...p.novos); for (const x of p.casados) st.tx[st.tx.findIndex(y => y.id === x.id)] = x; st.cfg.caixa.vistos = p.vistos; return p; };

test('Pix enviado e recebido, em várias frases', () => {
  for (const [t, tipo, v, nome] of [
    ['Pix enviado. Você enviou um Pix de R$ 45,00 para Ana Souza.', 'd', 4500, 'Pix para Ana Souza'],
    ['Pix realizado com sucesso Valor: R$ 1.234,56 para MARIA DA SILVA em 24/12 às 10:32', 'd', 123456, 'Pix para Maria da Silva'],
    ['Pix enviado R$\u00a045,00 para JOSE A. PEREIRA, CPF ***.123.456-**', 'd', 4500, 'Pix para Jose A Pereira'],
    ['Seu Pix de R$ 80,00 para Mercado Bom Preço Ltda foi realizado', 'd', 8000, 'Pix para Mercado Bom Preço'],
    ['Pagamento via Pix realizado no valor de R$ 60,00 para Posto Shell', 'd', 6000, 'Pix para Posto Shell'],
    ['Pix enviado: R$ 12', 'd', 1200, 'Pix enviado'],
    ['Pix enviado\nValor: R$ 45,00\nPara: ANA SOUZA', 'd', 4500, 'Pix para Ana Souza'],
    ['Pix recebido! Você recebeu um Pix de R$ 150,00 de Carlos Lima.', 'r', 15000, 'Pix de Carlos Lima'],
    ['Ana Souza enviou um Pix de R$ 30,00 para você', 'r', 3000, 'Pix de Ana Souza'],
  ]) { const l = V.lerAviso(t); assert.deepEqual([l.ok, l.t, l.v, l.nome, l.ac, l.cat], [true, tipo, v, nome, 'corrente', 'pix'], t); }
});

test('compra: crédito, débito e sem dizer qual', () => {
  for (const [t, v, nome, ac] of [
    ['Compra aprovada no cartão de crédito final 1234: R$ 89,90 em AMAZON BR em 24/12 às 10h', 8990, 'Amazon Br', 'cartao'],
    ['Compra no débito de R$ 18,40 aprovada em UBER *TRIP', 1840, 'Uber', 'corrente'],
    ['Compra aprovada no ITAUCARD final 1234 - PADARIA ZE valor RS 43,00 em 20/12, as 12h03.', 4300, 'Padaria Ze', null],
    ['Compra aprovada R$ 20,00 NETFLIX. Limite disponível R$ 3.000,00', 2000, 'Netflix', null],
    ['Compra aprovada no crédito: R$ 89,90 em AMAZON', 8990, 'Amazon', 'cartao'],
    ['Compra aprovada no débito: PADARIA ZE, R$ 9,00', 900, 'Compra no cartão', 'corrente'],
  ]) { const l = V.lerAviso(t); assert.deepEqual([l.ok, l.v, l.nome, l.ac], [true, v, nome, ac], t); }
});

test('o que não é pagamento não entra nem incomoda', () => {
  for (const t of ['', 'Compra recusada de R$ 50,00 em LOJA', 'Pix não realizado: R$ 50,00 para Ana', 'Seu código Pix é 123456', 'Pix no crédito: aproveite até R$ 5.000,00', 'Fatura fechada: R$ 900,00', 'Compra com 50% de desconto'])
    assert.equal(V.lerAviso(t), null, t);
});

test('o que deixa dúvida vira pergunta, nunca lançamento', () => {
  for (const t of ['Pix agendado para 28/12: R$ 100,00 para Ana', 'Ana pediu um Pix de R$ 20,00', 'Pix devolvido R$ 30,00 de Ana', 'Compra de R$ 300,00 em 3x aprovada em MAGALU', 'Compra cancelada R$ 30,00 em LOJA', 'Compra aprovada US$ 10.00 em STEAM', 'Pix enviado para Ana Souza', 'Pix R$ 40,00 Ana', 'Pix enviado R$ 40,00 e tarifa R$ 2,00'])
    assert.equal(V.lerAviso(t)?.ok, false, t);
  const p = C.planejar(estado(), [aviso('a', 'Pix agendado para 28/12: R$ 100,00 para Ana')]);
  assert.deepEqual([p.novos.length, p.vistos, p.duvidas[0].v, p.duvidas[0].texto], [0, [], 10000, 'Pix agendado para 28/12: R$ 100,00 para Ana']);
});

test('Pix lança na corrente, na categoria Pix, e segue a sua correção', () => {
  const st = estado(), p = passo(st, [aviso('a', 'Pix enviado: R$ 45,00 para ANA SOUZA')]);
  assert.deepEqual([p.novos[0].t, p.novos[0].ac, p.novos[0].cat, p.novos[0].d, p.novos[0].av], ['d', 'corrente', 'pix', '2026-12-20', 'Itaú']);
  assert.equal(R.saldos(st, '2026-12-20').corrente, 95500);
  st.tx[0] = { ...st.tx[0], cat: 'lazer', desc: 'Cinema com a Ana' };
  assert.equal(C.planejar(st, [aviso('b', 'Pix enviado: R$ 30,00 para ANA SOUZA')]).novos[0].cat, 'lazer');
});

test('a mesma compra pelo Apple Pay e pelo aviso entra uma vez, em qualquer ordem', () => {
  const A = apple('a', 'R$ 45,90', 'Padaria do Zé', '12:00:02'), B = aviso('b', 'Compra aprovada no crédito: R$ 45,90 em PADARIA ZE LTDA', '12:00:05');
  for (const cs of [[A, B], [B, A]]) { const st = estado(), p = passo(st, cs); assert.deepEqual(p.novos.map(x => x.desc), ['Padaria do Zé']); assert.equal(passo(st, cs).novos.length, 0); }
  for (const [um, dois] of [[A, B], [B, A]]) { const st = estado(); passo(st, [um]); const p = passo(st, [um, dois]); assert.equal(p.novos.length, 0); assert.equal(st.tx.length, 1); st.tx = []; assert.equal(passo(st, [um, dois]).novos.length, 0, 'voltou o que foi excluído'); }
});

test('duas compras iguais de verdade continuam duas', () => {
  const st = estado(), t = 'Compra aprovada no crédito: R$ 10,00 em BAR';
  assert.equal(passo(st, [apple('a', '10,00', 'Bar', '12:00:00'), aviso('b', t, '12:00:04'), apple('c', '10,00', 'Bar', '12:05:00'), aviso('d', t, '12:05:03')]).novos.length, 2);
  assert.equal(passo(estado(), [apple('a', '10,00', 'Bar', '12:00:00'), aviso('b', t, '13:00:00')]).novos.length, 2); // uma hora depois é outra
  assert.equal(passo(estado(), [apple('a', '10,00', 'Bar'), aviso('b', 'Pix enviado: R$ 10,00 para Ana')]).novos.length, 2); // Pix não é Apple Pay
});

test('cartão do Apple Pay ainda sem conta: o aviso espera junto', () => {
  const st = estado({}), cs = [apple('a', '10,00', 'Bar'), aviso('b', 'Compra aprovada no crédito: R$ 10,00 em BAR')];
  assert.deepEqual([passo(st, cs).novos.length, st.cfg.caixa.vistos], [0, []]);
  st.cfg.caixa.cartoes.itau = 'cartao';
  assert.equal(passo(st, cs).novos.length, 1);
});

test('aviso em dúvida que você ignorou não apaga a compra do Apple Pay', () => {
  const st = estado(), B = aviso('b', 'Compra de R$ 300,00 em 3x aprovada em MAGALU');
  st.cfg.caixa.vistos = ['b'];
  assert.equal(passo(st, [B, apple('a', '300,00', 'Magalu')]).novos.length, 1);
});

test('Apple Pay sem valor não reclama quando o aviso já conta a compra', () => {
  const p = passo(estado(), [apple('a', '', 'Bar'), aviso('b', 'Compra aprovada no crédito: R$ 10,00 em BAR', '12:00:03')]);
  assert.deepEqual([p.novos.length, p.semValor.length], [1, 0]);
});

test('compra sem crédito ou débito no texto: pergunta uma vez por banco', () => {
  const st = estado({}), cs = [aviso('a', 'Compra aprovada: R$ 20,00 em NETFLIX')], p = passo(st, cs);
  assert.deepEqual([p.novos.length, p.espera[0].k, p.espera[0].v], [0, 'avisos itau', 2000]);
  st.cfg.caixa.cartoes[p.espera[0].k] = 'cartao';
  assert.deepEqual(passo(st, cs).novos.map(x => [x.ac, x.cat]), [['cartao', 'assinaturas']]);
});

test('não repete o que você lançou à mão, e o extrato reconhece depois', () => {
  const st = estado(), m = R.montarTx(st, { d: '2026-12-20', t: 'd', v: 4500, ac: 'corrente', desc: 'Presente', cat: 'compras' }); st.tx.push(m);
  const p = passo(st, [aviso('a', 'Pix enviado: R$ 45,00 para Ana'), aviso('b', 'Pix enviado: R$ 45,00 para Ana', '18:00:00')]);
  assert.deepEqual([p.casados.map(x => x.desc), p.novos.length], [['Presente'], 1]);
  const plano = E.planejar(st, { banco: 'itau-cc', conta: 'corrente', saldos: [], linhas: [1, 2].map(() => ({ d: '2026-12-20', tipo: 'PIX ENVIADO', desc: 'ANA', v: -4500 })) });
  assert.deepEqual(plano.itens.map(i => i.grupo), ['lancado', 'lancado']);
});

test('conta fixa paga por Pix conta como lançada', () => {
  const st = estado(); st.cfg.fixas = [{ id: 'f', nome: 'Aluguel', v: 100000, dia: 20, ac: 'corrente', cat: 'casa', desde: '2026-12' }];
  passo(st, [aviso('a', 'Pix enviado: R$ 1.000,00 para IMOBILIARIA CENTRAL')]);
  assert.ok(M.candidata(st, st.cfg.fixas[0], '2026-12') || M.vincular(st, '2026-12-20').length);
});

test('Pix agendado: já vem com nome e dia, e o aviso do dia não repete', () => {
  const st = estado(), q = C.planejar(st, [aviso('a', 'Pix agendado para 28/12: R$ 100,00 para CARLOS LIMA')]).duvidas[0];
  assert.deepEqual([q.nome, q.dia, q.pix], ['Pix para Carlos Lima', '2026-12-28', true]);
  assert.equal(C.planejar(st, [aviso('b', 'Pix agendado para 05/01: R$ 1,00 para Ana')]).duvidas[0].dia, '2027-01-05');
  assert.equal(C.planejar(st, [aviso('c', 'Pix agendado para 31/02: R$ 1,00 para Ana')]).duvidas[0].dia, null);
  st.tx.push(R.montarTx(st, { d: q.dia, t: 'd', v: q.v, ac: 'corrente', desc: q.nome, cat: 'pix' }));
  const p = passo(st, [aviso('d', 'Pix enviado: R$ 100,00 para CARLOS LIMA', '09:00:00', '2026-12-28')]);
  assert.deepEqual([p.novos.length, p.casados.length], [0, 1]);
});

test('frases que faziam errar: Pix no crédito, lembrete de senha, artigo no nome', () => {
  for (const [t, por, v] of [
    ['Pix no crédito realizado: R$ 300,00 para Ana', /crédito/, 30000],
    ['Pix enviado: R$ 45,00 para Ana. Nunca informe sua senha', /outro assunto/, 4500],
    ['Pix enviado: R$ 45,00 para LOJA DO DESCONTO', /outro assunto/, 4500],
    ['Comprovante Pix disponível: R$ 45,00 para Ana', /Não ficou claro/, 4500],
    ['Pix programado: R$ 80,00 para Ana amanhã', /agendado/, 8000],
  ]) { const l = V.lerAviso(t); assert.deepEqual([l?.ok, l?.v], [false, v], t); assert.match(l.por, por); }
  for (const t of ['Limite do Pix alterado para R$ 5.000,00', 'Cadastre sua chave Pix e concorra a R$ 1.000,00', 'Seu token Pix é 1234. Não compartilhe']) assert.equal(V.lerAviso(t), null, t);
  for (const [t, nome] of [['Você enviou R$ 45,00 por Pix para o Mercado Central', 'Pix para Mercado Central'], ['Pix recebido Valor: R$ 20,00 De: ANA SOUZA', 'Pix de Ana Souza'], ['Pagamento Pix de R$ 14,00 feito para LANCHONETE', 'Pix para Lanchonete']]) assert.deepEqual([V.lerAviso(t).ok, V.lerAviso(t).nome], [true, nome], t);
});

test('dois atalhos pegaram a mesma notificação: entra uma vez', () => {
  const t = 'Compra com Pix: você fez um Pix de R$ 45,00 para LOJA', st = estado(), cs = [aviso('a', t, '12:00:00'), aviso('b', t, '12:00:03')];
  assert.equal(passo(st, cs).novos.length, 1); assert.equal(passo(st, cs).novos.length, 0);
  assert.equal(passo(estado(), [aviso('a', t, '12:00:00'), aviso('b', t, '12:05:00')]).novos.length, 2);
});

test('compra sem valor que já esperava some quando o aviso do banco chega', () => {
  const st = estado(), A = apple('a', '', 'Bar'), p1 = passo(st, [A]); st.cfg.caixa.semValor = p1.faltam;
  assert.equal(p1.faltam.length, 1);
  const p = passo(st, [A, aviso('b', 'Compra aprovada no crédito: R$ 10,00 em BAR', '12:00:03')]);
  assert.deepEqual([p.novos.length, p.faltam.length], [1, 0]);
});

test('aviso não vira compra sem valor, e o que você já resolveu não volta com a planilha vazia', () => {
  const st = estado(), cs = [aviso('a', 'Pix enviado: R$ 45,00 para Ana')];
  assert.equal(passo(st, cs).semValor.length, 0); passo(st, []); st.tx = [];
  assert.equal(passo(st, cs).novos.length, 0);
});
