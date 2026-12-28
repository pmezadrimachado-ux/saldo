// Os caminhos principais das telas (js/app.js), tocando nos botões como no iPhone.
// Depois de cada um, o teste confere a tela e também o que ficou gravado.
import { readFile } from 'node:fs/promises';
import { CFG, NAVEGADOR, abrirApp, appCom, aviso, digitar, expect, gasto, gravado, lancar, noNavegador, reabrir, saldoNaTela } from './apoio.mjs';

const toca = (p, act, mais = '') => p.locator(`[data-act="${act}"]${mais}:visible`).first().click();
const enviar = (p, nome, txt) => p.locator('#fImp').setInputFiles({ name: nome, mimeType: 'application/json', buffer: Buffer.from(txt) });
const porId = xs => [...xs].sort((a, b) => (a.id < b.id ? -1 : 1));

noNavegador('primeiro uso: cadastro, primeiro gasto e tudo continua lá ao reabrir', async ({ ctx }) => {
  const p = await abrirApp(ctx);
  await toca(p, 'ob', '[data-p="1"]');
  await p.locator('#oCor').fill('100000');
  await toca(p, 'ob', '[data-p="2"]');
  await toca(p, 'obCartao');
  await toca(p, 'ob', '[data-p="3"]');
  await expect(p.locator('#cErr')).toContainText('Escolha o dia'); // sem os dois dias, não avança
  await p.locator('#cFecha').selectOption('10');
  await p.locator('#cVence').selectOption('17');
  await p.locator('#cAnt').fill('20000');
  await toca(p, 'ob', '[data-p="3"]');
  await toca(p, 'obFim');
  await saldoNaTela(p, 'R$ 800,00'); // 1.000 na corrente menos 200 da fatura
  await lancar(p, { v: 2550, desc: 'Padaria' });
  await saldoNaTela(p, 'R$ 774,50');
  await reabrir(p);
  await saldoNaTela(p, 'R$ 774,50');
  const g = await gravado(p);
  expect(g.cfg).toMatchObject({ ini: { corrente: 100000 }, cartao: { fecha: 10, vence: 17 }, faturasIni: { '2026-12': 20000 } });
  expect(g.tx).toHaveLength(1);
  expect(g.tx[0]).toMatchObject({ d: '2026-12-15', t: 'd', v: 2550, desc: 'Padaria', cat: 'mercado', ac: 'corrente' });
});

noNavegador('cartão: a compra vai para a fatura certa e pagar a fatura não conta como gasto', async ({ ctx }) => {
  const p = await appCom(ctx, { cfg: CFG, tx: [] });
  await lancar(p, { v: 5000, desc: 'Farmácia', ac: 'cartao' });
  await saldoNaTela(p, 'R$ 750,00');
  await aviso(p, 'na fatura de janeiro'); // já passou do fechamento, dia 10
  await toca(p, 'pagar', '[data-k="2026-12"]');
  await aviso(p, 'Fatura de dezembro paga');
  await saldoNaTela(p, 'R$ 750,00');
  await expect(p.locator('.par [data-ac="corrente"]')).toContainText(/800,00/);
  await reabrir(p);
  await expect(p.locator('[data-act="pagar"]')).toHaveCount(0);
  const { tx } = await gravado(p);
  expect(tx.find(x => x.t === 'd')).toMatchObject({ v: 5000, ac: 'cartao', comp: '2027-01' });
  expect(tx.find(x => x.t === 't')).toMatchObject({ v: 20000, de: 'corrente', para: 'cartao', comp: '2026-12' });
});

noNavegador('receita: entra no saldo e fica gravada', async ({ ctx }) => {
  const p = await appCom(ctx, { cfg: CFG, tx: [] });
  await p.locator('#plus').click();
  await p.locator('[data-act="tipo"][data-t="r"]').click();
  await digitar(p, 30000);
  await p.locator('#sCats [data-c="salario"]').click();
  await p.locator('#sSave').click();
  await saldoNaTela(p, 'R$ 1.100,00');
  expect((await gravado(p)).tx[0]).toMatchObject({ t: 'r', v: 30000, cat: 'salario', ac: 'corrente' });
});

noNavegador('editar, excluir e desfazer mudam a tela e o que está gravado', async ({ ctx }) => {
  const p = await appCom(ctx, { cfg: CFG, tx: [gasto('a', 1000), gasto('b', 2000)] });
  await saldoNaTela(p, 'R$ 770,00');
  await p.locator('[data-act="edit"][data-id="a"]').click();
  for (let i = 0; i < 4; i++) await p.locator('#keys [data-k="del"]').click();
  await digitar(p, 4000);
  await p.locator('#sSave').click();
  await aviso(p, 'Lançamento alterado');
  await saldoNaTela(p, 'R$ 740,00');
  await p.locator('[data-act="edit"][data-id="b"]').click();
  await p.locator('#sDel').click();
  await aviso(p, 'Excluído');
  await saldoNaTela(p, 'R$ 760,00');
  expect((await gravado(p)).tx).toMatchObject([{ id: 'a', v: 4000 }]);
  await toca(p, 'undo');
  await aviso(p, 'Lançamento restaurado');
  await reabrir(p);
  await saldoNaTela(p, 'R$ 740,00');
  expect((await gravado(p)).tx).toMatchObject([{ id: 'a', v: 4000 }, gasto('b', 2000)]);
});

noNavegador('se o aparelho não gravar, o app avisa e não perde o que foi digitado', async ({ ctx, aceitos }) => {
  const p = await appCom(ctx, { cfg: CFG, tx: [gasto('a', 1000)] });
  aceitos.push(/QuotaExceededError|sem espaço/);
  await p.evaluate(() => { const put = IDBObjectStore.prototype.put; window.volta = () => { IDBObjectStore.prototype.put = put; }; IDBObjectStore.prototype.put = () => { throw new DOMException('sem espaço', 'QuotaExceededError'); }; });
  await p.locator('#plus').click();
  await digitar(p, 7700);
  await p.locator('#sCats [data-c="mercado"]').click();
  await p.locator('#sAcc [data-a="corrente"]').click();
  await p.locator('#sSave').click();
  await expect(p.locator('#sErr')).toContainText('Não deu para salvar');
  await expect(p.locator('#sAmt')).toHaveText('R$ 77,00');
  expect((await gravado(p)).tx).toHaveLength(1);
  await p.evaluate(() => volta());
  await p.locator('#sSave').click();
  await saldoNaTela(p, 'R$ 713,00');
  expect((await gravado(p)).tx).toHaveLength(2);
});

noNavegador('backup: exportar, apagar tudo e restaurar devolve os mesmos dados', async ({ ctx }) => {
  const tx = [gasto('a', 1000), gasto('b', 2000, { ac: 'cartao', comp: '2027-01' })];
  const p = await appCom(ctx, { cfg: CFG, tx });
  await p.locator('#tabs [data-r="mais"]').click();
  const [arq] = await Promise.all([p.waitForEvent('download'), p.locator('.mrow[data-act="exportar"]').click()]);
  await aviso(p, 'Backup feito');
  const txt = await readFile(await arq.path(), 'utf8');
  await toca(p, 'apagar');
  await p.locator('#apCop').check(); // sem cópia: só o arquivo pode trazer de volta
  await p.locator('#panel [data-act="pok"]').click();
  await expect(p.locator('.ob')).toBeVisible();
  expect(await gravado(p)).toEqual({ cfg: null, tx: [] });
  await enviar(p, arq.suggestedFilename(), txt);
  await aviso(p, 'Backup restaurado');
  await saldoNaTela(p, 'R$ 770,00');
  await reabrir(p);
  const g = await gravado(p);
  expect(porId(g.tx)).toEqual(tx);
  expect(g.cfg).toMatchObject({ ini: CFG.ini, cartao: CFG.cartao, faturasIni: CFG.faturasIni });
});

noNavegador('arquivo que não é backup não muda nada', async ({ ctx }) => {
  const p = await appCom(ctx, { cfg: CFG, tx: [gasto('a', 1000)] }), antes = await gravado(p);
  await enviar(p, 'foto.json', 'isto não é um backup');
  await aviso(p, 'não é um backup');
  await enviar(p, 'ruim.json', JSON.stringify({ app: 'saldo', versao: 1, cfg: CFG, tx: [{ ...gasto('x', 1), v: 'dez' }] }));
  await aviso(p, 'Nada foi importado');
  expect(await gravado(p)).toEqual(antes);
});

noNavegador('apagar tudo por engano: Desfazer traz os dados de volta', async ({ ctx }) => {
  const p = await appCom(ctx, { cfg: CFG, tx: [gasto('a', 1000)] });
  await p.locator('#tabs [data-r="mais"]').click();
  await toca(p, 'apagar');
  await p.locator('#panel [data-act="pok"]').click();
  await aviso(p, 'Tudo apagado');
  await toca(p, 'undo');
  await saldoNaTela(p, 'R$ 790,00');
  expect((await gravado(p)).tx).toEqual([gasto('a', 1000)]);
});

noNavegador('atualização: dados de uma versão antiga abrem com o mesmo saldo e uma cópia', async ({ ctx }) => {
  const { pixOk, reembolsoOk, ...velha } = CFG;
  const p = await appCom(ctx, { cfg: velha, tx: [gasto('a', 1000), gasto('b', 2000, { desc: 'Pix Maria', cat: 'outros' })] });
  await saldoNaTela(p, 'R$ 770,00');
  expect((await gravado(p)).cfg).toMatchObject({ pixOk: true, reembolsoOk: true, ini: CFG.ini });
  await p.locator('#tabs [data-r="mais"]').click();
  await toca(p, 'copias');
  await expect(p.locator('#panel [data-act="copiaver"]')).toContainText('2 lançamentos');
});

noNavegador('duas janelas do app: o gasto lançado em uma aparece na outra', async ({ ctx }) => {
  const a = await appCom(ctx, { cfg: CFG, tx: [] }), b = await abrirApp(ctx);
  await lancar(a, { v: 1000, desc: 'Na primeira' });
  await saldoNaTela(b, 'R$ 790,00');
  await lancar(b, { v: 500, desc: 'Na segunda' });
  await saldoNaTela(a, 'R$ 785,00');
  expect((await gravado(a)).tx).toHaveLength(2);
});

noNavegador('conta fixa: cadastrar e lançar com um toque', async ({ ctx }) => {
  const p = await appCom(ctx, { cfg: CFG, tx: [] });
  await p.goto('/#fixas');
  await toca(p, 'fixaed');
  await p.locator('#fNome').fill('Internet');
  await p.locator('#aVal').fill('9990');
  await p.locator('#fDia').selectOption('16');
  await p.locator('#fAc').selectOption('corrente');
  await p.locator('#panel [data-act="pok"]').click();
  await aviso(p, 'Internet adicionada');
  await p.goto('/#inicio');
  await toca(p, 'fixa');
  await saldoNaTela(p, 'R$ 700,10');
  const g = await gravado(p);
  expect(g.cfg.fixas).toMatchObject([{ nome: 'Internet', v: 9990, dia: 16, ac: 'corrente' }]);
  expect(g.tx).toMatchObject([{ v: 9990, fix: g.cfg.fixas[0].id, fixm: '2026-12' }]);
});

noNavegador('todas as telas abrem sem erro, com três meses de dados', async ({ ctx }) => {
  const tx = [];
  for (const m of ['2026-10', '2026-11', '2026-12']) for (let d = 1; d <= 14; d++) {
    const id = `${m}-${d}`, dia = `${m}-${String(d).padStart(2, '0')}`;
    tx.push(d % 3 ? gasto(id, 1000 + d * 10, { d: dia }) : gasto(id, 3000, { d: dia, cat: 'delivery', ac: 'cartao', comp: d < 10 ? m : { '2026-10': '2026-11', '2026-11': '2026-12', '2026-12': '2027-01' }[m] }));
  }
  tx.push(gasto('sal', 500000, { d: '2026-12-05', t: 'r', cat: 'salario', desc: 'Salário' }));
  const p = await appCom(ctx, { cfg: { ...CFG, criado: '2026-10-01', orc: { teto: 200000, cats: { mercado: 50000 } } }, tx });
  const h1 = { inicio: '#saldoV', lancamentos: '#res .row', relatorios: '#relC > *', mais: '.brand', orcamentos: 'h1', fixas: 'h1', entradas: 'h1', parcelas: 'h1', categorias: 'h1', conferir: 'h1' };
  for (const [tela, prova] of Object.entries(h1)) {
    await p.goto('/#' + tela);
    await expect(p.locator('#view ' + prova).first(), tela).toBeVisible();
    if (tela === 'relatorios') for (const b of await p.locator('#relSeg button').all()) { await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true'); await expect(p.locator('#relC > *').first()).toBeVisible(); }
    await expect(p.locator('#view'), tela).not.toContainText(/NaN|undefined|\[object/);
  }
});

noNavegador('sem internet: o app instalado abre, com os dados, e grava', async ({ ctx, site }) => {
  const p = await appCom(ctx, { cfg: CFG, tx: [gasto('a', 1000)] });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); // a partir daqui quem entrega o app é o que ficou guardado
  await expect.poll(() => p.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await site.fechar();
  await p.reload();
  await saldoNaTela(p, 'R$ 790,00');
  await lancar(p, { v: 1000 });
  await saldoNaTela(p, 'R$ 780,00');
  expect((await gravado(p)).tx).toHaveLength(2);
}, { endereco: '127.0.0.1', offline: true, pula: NAVEGADOR !== 'chromium' && 'o modo sem internet só é testado no Chromium' });
