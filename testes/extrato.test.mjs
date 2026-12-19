// Testes da importação de extrato, com um extrato inventado no formato do Itaú.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/extrato.js';
import * as R from '../js/regras.js';

// Monta as páginas como o leitor de PDF entrega: pedaços de texto com x e y.
// linhas: [data, tipo, descrição (com \n para quebra), valor, saldo]
function pagina(linhas, { titulo = false, rodape = false } = {}) {
  const it = [], add = (x, y, s) => it.push({ x, y, s });
  let y = 780;
  if (titulo) { add(39.7, 536.7, 'Extrato conta corrente'); add(39.7, 452.7, 'Lançamentos'); y = 419; }
  add(39.7, y, 'Data'); add(99.9, y, 'Lançamentos'); add(256.2, y, 'Descrição'); add(416.3, y, 'Valor (R$)'); add(500.1, y, 'Saldo (R$)');
  y -= 27;
  for (const [d, tipo, desc, valor, saldo] of linhas) {
    add(39.7, y, d);
    if (tipo) add(99.9, y - 1.5, tipo);
    const partes = (desc || '').split('\n').filter(Boolean);
    partes.forEach((p, i) => add(256.2, y - 1.5 - i * 15.7, p));
    if (valor) add(430, y - 0.7, valor);
    if (saldo) add(513, y - 0.7, saldo);
    y -= 26 + Math.max(0, partes.length - 1) * 15.7;
  }
  if (rodape) { add(39.7, y - 40, 'Posição consolidada'); add(39.7, y - 60, 'saldo total disponível'); add(500, y - 60, 'R$ 1.000,00'); }
  return it;
}
const P1 = pagina([
  ['18/12/2026', '', '', '', '1.000,00'],
  ['18/12/2026', 'COMPRA DÉBITO', 'GRUPO MADERO', '-150,70'],
  ['18/12/2026', 'COMPRA DÉBITO', 'LOJA DE PRESENTES', '-100,00'],
  ['18/12/2026', 'PIX ENVIADO', 'FULANO DE TAL\nSILVA', '-50,00'],
  ['18/12/2026', 'SALÁRIO', 'EMPRESA S.A', '800,00'],
  ['17/12/2026', '', '', '', '500,70'],
], { titulo: true });
const P2 = pagina([
  ['17/12/2026', 'PAGAMENTO DE FATURA', 'FATURA PAGA CARTAO', '-99,30'],
  ['16/12/2026', '', '', '', '600,00'],
  ['16/12/2026', 'COMPRA DÉBITO', 'MP *PARQUINHO2', '-8,00'],
  ['16/12/2026', 'COMPRA DÉBITO', 'MP *PARQUINHO2', '-8,00'],
  ['16/12/2026', 'COMPRA DÉBITO', 'UBER UBER *TRIP HELP.U', '-24,00'],
  ['15/12/2026', '', '', '', '640,00'],
], { rodape: true });

const estado = () => ({ cfg: { criado: '2026-12-17', ini: { corrente: 50070 }, cartao: { fecha: 3, vence: 10 }, faturasIni: {} }, tx: [] });
const lanca = (st, d, t, v, desc, cat) => { const x = R.montarTx(st, { d, t, v, ac: 'corrente', desc, cat }); st.tx.push(x); return x; };

test('lê as linhas, junta descrições quebradas e para no fim da tabela', () => {
  const L = E.linhasItau([P1, P2]);
  assert.ok(L.ok);
  assert.equal(L.linhas.length, 8);
  assert.equal(L.saldos.length, 4);
  assert.deepEqual(L.linhas[2], { d: '2026-12-18', tipo: 'PIX ENVIADO', desc: 'FULANO DE TAL SILVA', v: -5000 });
  assert.equal(L.linhas[3].v, 80000);
  assert.ok(!L.linhas.some(l => /consolidada|disponível/.test(l.desc)));
});

test('confere a leitura com os saldos de cada dia', () => {
  const L = E.linhasItau([P1, P2]);
  assert.deepEqual(E.conferir(L.linhas, L.saldos), { ok: true, dias: 4, erros: [] });
  const quebrado = L.linhas.filter(l => l.desc !== 'GRUPO MADERO');
  assert.equal(E.conferir(quebrado, L.saldos).ok, false);
});

test('recusa PDF que não é extrato do Itaú', () => {
  assert.equal(E.linhasItau([[{ x: 10, y: 10, s: 'Fatura do cartão' }]]).ok, false);
});

test('nomes do banco ficam legíveis', () => {
  assert.equal(E.limparNome('MP *LOJINHAFA'), 'Lojinhafa');
  assert.equal(E.limparNome('UBER UBER *TRIP HELP.U'), 'Uber');
  assert.equal(E.limparNome('PAO DE ACUCAR-1234'), 'Pao de Acucar');
  assert.equal(E.limparNome('DROGARIA EXEMPLO 043'), 'Drogaria Exemplo');
  assert.equal(E.limparNome('LANCHES 64'), 'Lanches 64');
  assert.equal(E.limparNome('EMPRESA EXEMPLO S.A'), 'Empresa Exemplo');
});

test('o que você já lançou à mão não duplica, mesmo com outro nome', () => {
  const st = estado();
  const mae = lanca(st, '2026-12-18', 'd', 10000, 'Presente Mãe', 'compras');
  lanca(st, '2026-12-17', 'r', 80000, 'Salário', 'salario'); // 1 dia de diferença também vale
  const p = E.planejar(st, E.linhasItau([P1, P2]));
  const g = k => p.itens.filter(i => i.grupo === k);
  assert.equal(g('lancado').length, 2);
  assert.equal(g('lancado').find(i => i.l.v === -10000).match.id, mae.id);
  assert.deepEqual(g('novo').map(i => i.dados.desc), ['Grupo Madero', 'Pix para Fulano de Tal Silva']);
  assert.equal(g('novo')[0].dados.cat, 'restaurante');
  assert.equal(g('anterior').length, 4); // 17/12 e antes: já estavam no saldo inicial
});

test('linhas iguais no mesmo dia continuam separadas', () => {
  const p = E.planejar(estado(), E.linhasItau([P1, P2]));
  const kids = p.itens.filter(i => /PARQUINHO2/.test(i.l.desc));
  assert.equal(kids.length, 2);
  assert.notEqual(kids[0].key, kids[1].key);
});

test('importar: o anterior não muda o saldo, o novo muda, e o saldo bate com o banco', () => {
  const st = estado();
  lanca(st, '2026-12-18', 'd', 10000, 'Presente Mãe', 'compras');
  lanca(st, '2026-12-18', 'r', 80000, 'Salário', 'salario');
  const L = E.linhasItau([P1, P2]);
  const p = E.planejar(st, L);
  const antes = R.saldos(st).corrente;
  const ex = E.executar(st, p, { novos: new Set(p.itens.filter(i => i.grupo === 'novo').map(i => i.key)), forcar: new Set(), anteriores: true });
  const ids = new Set(ex.put.map(x => x.id));
  const st2 = { cfg: st.cfg, tx: [...st.tx.filter(x => !ids.has(x.id)), ...ex.put] };
  assert.equal(R.saldos(st2).corrente, antes - 15070 - 5000);
  assert.deepEqual(E.conciliar(st2, L), { d: '2026-12-18', banco: 100000, saldo: 100000, dif: 0, agora: false });
  // o pagamento de fatura anterior não mexe na fatura do Saldo
  assert.equal(R.saldos(st2).cartao, 0);
  const fat = st2.tx.find(x => x.cat === 'fatura');
  assert.ok(fat.pre && fat.t === 't' && fat.para === 'cartao');
  // os lançados à mão ganham o texto do banco e a marca da importação
  assert.match(st2.tx.find(x => x.desc === 'Presente Mãe').ext, /LOJA DE PRESENTES/);
  // os anteriores entram nos relatórios
  assert.equal(R.gastosPorCategoria(st2, '2026-12').transporte, 2400);
  // importar de novo: tudo já importado
  const p2 = E.planejar(st2, L);
  assert.ok(p2.itens.every(i => i.grupo === 'importado'));
});

test('categoria que você já usou para a mesma descrição vence a sugestão', () => {
  const st = estado();
  lanca(st, '2026-12-01', 'd', 999, 'Grupo Madero', 'lazer');
  const p = E.planejar(st, E.linhasItau([P1, P2]));
  assert.equal(p.itens.find(i => i.l.desc === 'GRUPO MADERO').dados.cat, 'lazer');
});

test('extrato de antes do início não oferece ajuste (bug da v4.2)', () => {
  const st = estado();
  st.cfg.criado = '2027-01-10'; // começou no Saldo depois do fim do extrato
  assert.equal(E.conciliar(st, E.linhasItau([P1, P2])), null);
  // e o ajuste errado que a v4.2 criava é reconhecido para ser removido
  const errado = R.montarTx(st, { d: '2026-12-18', t: 'a', v: -11746, ac: 'corrente', cat: 'ajuste', desc: 'Ajuste com o extrato' });
  const certo = R.montarTx(st, { d: '2027-01-11', t: 'a', v: -2, ac: 'corrente', cat: 'ajuste', desc: 'Ajuste com o extrato' });
  st.tx.push(errado, certo);
  assert.deepEqual(E.ajustesErrados(st).map(x => x.id), [errado.id]);
});

test('confere com o saldo de agora do resumo, no dia em que o extrato foi emitido', () => {
  const p1 = [...P1, { x: 412.8, y: 512.7, s: 'Emitido em: 19/12/2026 16:27:00' }];
  const p2 = P2.map(i => (i.s === 'R$ 1.000,00' ? { ...i, s: 'R$ 849,34' } : i));
  const L = E.linhasItau([p1, p2]);
  assert.deepEqual(L.total, { d: '2026-12-19', v: 84934 });
  const st = estado();
  const c = E.conciliar(st, L);
  assert.equal(c.d, '2026-12-19');
  assert.equal(c.agora, true);
  assert.equal(c.banco, 84934);
});

test('estorno vira reembolso e cofrinho vira transferência para a reserva', () => {
  const ctx = { temCartao: true, temReserva: true, catDe: () => null };
  const est = E.paraTx({ d: '2026-12-10', tipo: 'ESTORNO DE COMPRA DÉBITO', desc: 'LOJA X', v: 5000 }, ctx);
  assert.equal(est.t, 'r'); assert.equal(est.cat, 'reembolso');
  const cof = E.paraTx({ d: '2026-12-10', tipo: 'SAÍDA APLICACAO COFRINHOS', desc: '', v: -25000 }, ctx);
  assert.deepEqual([cof.t, cof.de, cof.para, cof.cat], ['t', 'corrente', 'reserva', 'reserva']);
  const sem = E.paraTx({ d: '2026-12-10', tipo: 'SAÍDA APLICACAO COFRINHOS', desc: '', v: -25000 }, { ...ctx, temReserva: false });
  assert.equal(sem.t, 'd');
});

test('estornos importados antes viram Reembolso, e nada mais muda', () => {
  const st = estado();
  const r = (ext, cat, t = 'r') => { const x = R.montarTx(st, { d: '2026-11-10', t, v: 1000, ac: 'corrente', cat, desc: 'X', ext, imp: 'k' + ext }); st.tx.push(x); return x; };
  const a = r('ESTORNO DE COMPRA DÉBITO LOJA X', 'extra');
  const b = r('ESTORNO DE COMPRA DÉBITO UBER UBER *TRIP', 'transporte');
  const c = r('PIX DEVOLVIDO FULANO', 'extra');
  r('PIX RECEBIDO FULANO', 'extra');
  r('ESTORNO DE COMPRA DÉBITO LOJA Y', 'reembolso');
  r('COMPRA DÉBITO LOJA X', 'outros', 'd');
  const up = E.estornosAntigos(st);
  assert.deepEqual(up.map(x => x.id), [a.id, b.id, c.id]);
  assert.ok(up.every(x => x.cat === 'reembolso' && x.v === 1000 && x.desc === 'X'));
});
