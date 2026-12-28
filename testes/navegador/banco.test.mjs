// Gravação e leitura dos dados (js/db.js e js/copias.js) no banco de verdade do navegador.
import { CFG, expect, gasto, janelaDoBanco, noNavegador } from './apoio.mjs';

const ler = p => p.evaluate(() => DB.carregar());
const gravar = (p, o) => p.evaluate(o => DB.gravar(o), o);
const trocar = (p, st, seVazio) => p.evaluate(([s, v]) => DB.substituir(s, v), [st, seVazio]);
// Devolve o nome do erro, ou null se gravou.
const falha = (p, f, arg) => p.evaluate(async ([f, a]) => { try { await (0, eval)(`(${f})`)(a); return null; } catch (e) { return e.name; } }, [f.toString(), arg]);
const ids = r => r.tx.map(x => x.id).sort();

noNavegador('aparelho novo: não há configuração nem lançamento', async ({ ctx }) => {
  expect(await ler(await janelaDoBanco(ctx))).toEqual({ cfg: null, tx: [] });
});

noNavegador('o que foi gravado volta igual depois de fechar e abrir', async ({ ctx }) => {
  const a = await janelaDoBanco(ctx), st = { cfg: CFG, tx: [gasto('a', 123456), gasto('b', 1, { ac: 'cartao', comp: '2027-01', desc: 'Açaí 🍧 "bom"' })] };
  await trocar(a, st); await a.close();
  expect(await ler(await janelaDoBanco(ctx))).toEqual(st);
});

noNavegador('gravar inclui, altera e exclui sem mexer no resto', async ({ ctx }) => {
  const a = await janelaDoBanco(ctx);
  await trocar(a, { cfg: CFG, tx: [gasto('a', 100), gasto('b', 200), gasto('c', 300)] });
  expect(await gravar(a, { put: [gasto('b', 250), gasto('d', 400)], del: ['a'], cfg: { ...CFG, mesDia: 5 } })).toBe(false);
  await a.close();
  const r = await ler(await janelaDoBanco(ctx));
  expect(r.tx).toEqual([gasto('b', 250), gasto('c', 300), gasto('d', 400)]);
  expect(r.cfg).toEqual({ ...CFG, mesDia: 5 });
});

noNavegador('gravação que falha no meio não deixa nada pela metade, e a próxima funciona', async ({ ctx }) => {
  const a = await janelaDoBanco(ctx), st = { cfg: CFG, tx: [gasto('a', 100)] };
  await trocar(a, st);
  // O segundo lançamento não tem id: o banco recusa depois de já ter aceitado o primeiro e a exclusão.
  expect(await falha(a, o => DB.gravar(o), { put: [gasto('b', 200), { v: 1 }], del: ['a'], cfg: { ...CFG, mesDia: 9 } })).toBe('DataError');
  expect(await ler(a)).toEqual(st);
  expect(await falha(a, s => DB.substituir(s), { cfg: CFG, tx: [gasto('z', 1), { v: 1 }] })).toBe('DataError');
  expect(await ler(a)).toEqual(st);
  await gravar(a, { put: [gasto('c', 300)] });
  expect(ids(await ler(a))).toEqual(['a', 'c']);
});

noNavegador('várias gravações seguidas entram todas, na ordem', async ({ ctx }) => {
  const a = await janelaDoBanco(ctx);
  await trocar(a, { cfg: CFG, tx: [] });
  const gravandoNoMeio = await a.evaluate(async x => {
    const ps = Array.from({ length: 30 }, (_, i) => DB.gravar({ put: [{ ...x, id: 't' + i % 10, v: i }] }));
    const g = DB.gravando(); await Promise.all(ps); return [g, DB.gravando()];
  }, gasto('x', 0));
  expect(gravandoNoMeio).toEqual([true, false]);
  expect((await ler(a)).tx.map(x => x.v)).toEqual([20, 21, 22, 23, 24, 25, 26, 27, 28, 29]);
});

noNavegador('trocar tudo não deixa resto dos dados antigos, e o cadastro não passa por cima', async ({ ctx }) => {
  const a = await janelaDoBanco(ctx), novo = { cfg: { ...CFG, mesDia: 3 }, tx: [gasto('n', 5)] };
  await trocar(a, { cfg: CFG, tx: [gasto('a', 100), gasto('b', 200)] });
  await trocar(a, novo);
  expect(await ler(a)).toEqual(novo);
  expect(await falha(a, s => DB.substituir(s, true), { cfg: CFG, tx: [] })).toBe('Trocado');
  expect(await ler(a)).toEqual(novo);
  await trocar(a, null);
  expect(await ler(a)).toEqual({ cfg: null, tx: [] });
});

noNavegador('duas janelas: ficam as mudanças das duas', async ({ ctx }) => {
  const a = await janelaDoBanco(ctx), b = await janelaDoBanco(ctx);
  await trocar(a, { cfg: CFG, tx: [] }); await ler(b);
  await gravar(a, { put: [gasto('a', 100)], cfg: { ...CFG, mesDia: 5 } });
  expect(await b.evaluate(() => DB.mudou())).toBe(1);
  // b ainda não leu o que a gravou; o true avisa que precisa reler
  expect(await gravar(b, { put: [gasto('b', 200)], cfg: { ...CFG, ultimoBackup: '2026-12-15' } })).toBe(true);
  const r = await ler(b);
  expect(ids(r)).toEqual(['a', 'b']);
  expect(r.cfg).toEqual({ ...CFG, mesDia: 5, ultimoBackup: '2026-12-15' });
  expect(await b.evaluate(() => DB.mudou())).toBe(0);
});

noNavegador('duas janelas: quem ficou com dados trocados não grava por cima', async ({ ctx }) => {
  const a = await janelaDoBanco(ctx), b = await janelaDoBanco(ctx), novo = { cfg: { ...CFG, mesDia: 7 }, tx: [gasto('n', 1)] };
  await trocar(a, { cfg: CFG, tx: [gasto('v', 9)] }); await ler(b);
  await trocar(a, novo);
  expect(await b.evaluate(() => DB.mudou())).toBe(2);
  expect(await falha(b, o => DB.gravar(o), { put: [gasto('b', 200)] })).toBe('Trocado');
  expect(await ler(b)).toEqual(novo);
});

noNavegador('ligação automática só vale se o lançamento não mudou', async ({ ctx }) => {
  const a = await janelaDoBanco(ctx), x = gasto('x', 100), y = gasto('y', 200);
  await trocar(a, { cfg: CFG, tx: [x, { ...y, v: 999 }] });
  await gravar(a, { auto: [{ de: x, para: { ...x, fix: 'f' } }, { de: y, para: { ...y, fix: 'f' } }] });
  expect((await ler(a)).tx).toEqual([{ ...x, fix: 'f' }, { ...y, v: 999 }]);
});

noNavegador('cópias automáticas: voltam inteiras e ficam só as 5 mais novas', async ({ ctx }) => {
  const a = await janelaDoBanco(ctx);
  const [lista, ultima] = await a.evaluate(async ([cfg, x]) => {
    for (let i = 1; i <= 7; i++) await CP.guardar({ cfg, tx: Array.from({ length: i }, (_, k) => ({ ...x, id: 'c' + k })) }, 'versao', '4.' + i);
    const l = await CP.listar(); return [l, await CP.pegar(l[0].id)];
  }, [CFG, gasto('x', 100)]);
  expect(lista.map(c => c.n)).toEqual([7, 6, 5, 4, 3]);
  expect(ultima.cfg).toEqual(CFG);
  expect(ultima.tx).toHaveLength(7);
});
