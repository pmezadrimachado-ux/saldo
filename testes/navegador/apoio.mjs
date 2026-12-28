// Apoio dos testes que abrem o Saldo num navegador de verdade.
// NAVEGADOR=webkit usa o motor do Safari; sem nada, usa o Chromium.
import { test } from 'node:test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as navegadores from 'playwright';
import { expect } from 'playwright/test';

export { expect };
export const NAVEGADOR = process.env.NAVEGADOR || 'chromium';
export const AGORA = '2026-12-15T12:00:00-03:00'; // o "hoje" de todos os testes
const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

async function servir() {
  const s = createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/vazio') { res.setHeader('content-type', 'text/html'); return res.end('<!DOCTYPE html><title>vazio</title>'); }
    try {
      const f = join(RAIZ, normalize(p === '/' ? '/index.html' : p));
      const corpo = await readFile(f);
      res.setHeader('content-type', TIPOS[extname(f)] || 'application/octet-stream'); res.end(corpo);
    } catch { res.statusCode = 404; res.end(); }
  });
  await new Promise(ok => s.listen(0, ok));
  return { porta: s.address().port, fechar: () => { s.closeAllConnections(); return new Promise(ok => s.close(ok)); } };
}

// Cada teste ganha um "iPhone" novo, sem nenhum dado. Um erro que o app não tratou reprova o teste,
// mesmo que a tela pareça certa. O que for esperado entra em aceitos.
export function noNavegador(nome, corpo, { endereco = 'localhost', offline = false, pula = false } = {}) {
  test(nome, { skip: pula, timeout: 90000 }, async () => {
    const site = await servir(), nav = await navegadores[NAVEGADOR].launch();
    try {
      const ctx = await nav.newContext({
        viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce',
        baseURL: `http://${endereco}:${site.porta}`, serviceWorkers: offline ? 'allow' : 'block', acceptDownloads: true,
      });
      ctx.setDefaultTimeout(15000);
      await ctx.clock.setFixedTime(new Date(AGORA));
      await ctx.route(u => u.hostname !== endereco, r => r.abort()); // nada sai para a internet
      const erros = [], aceitos = [];
      const anota = t => { if (!aceitos.some(a => a.test(t))) erros.push(t); };
      ctx.on('page', p => {
        p.on('pageerror', e => anota(String(e)));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g/.test(m.text() + m.location().url)) anota(m.text()); });
      });
      await corpo({ ctx, site, aceitos });
      expect(erros, 'erros que o app não tratou').toEqual([]);
    } finally { await nav.close(); await site.fechar(); }
  });
}

// ---------- só o banco, sem o app ----------
export async function janelaDoBanco(ctx) {
  const p = await ctx.newPage();
  await p.goto('/vazio');
  await p.evaluate(async () => { window.DB = await import('/js/db.js'); window.CP = await import('/js/copias.js'); });
  return p;
}

// ---------- o app ----------
export const CFG = {
  v: 1, criado: '2026-12-01', pixOk: true, reembolsoOk: true, ini: { corrente: 100000, reserva: 0, vale: 0 },
  cartao: { fecha: 10, vence: 17, limite: null }, faturasIni: { '2026-12': 20000 }, reserva: false, vale: false, ultimaConta: 'corrente', ultimoBackup: null,
};
export const gasto = (id, v, mais = {}) => ({ id, criado: 1, d: '2026-12-14', t: 'd', v, desc: 'Mercado ' + id, cat: 'mercado', ac: 'corrente', ...mais });

// Abre o app com estes dados já gravados no aparelho.
export async function appCom(ctx, st) {
  const p = await janelaDoBanco(ctx);
  await p.evaluate(s => DB.substituir(s), st);
  await p.close();
  return abrirApp(ctx);
}
export async function abrirApp(ctx) {
  const p = await ctx.newPage();
  await p.goto('/');
  await expect(p.locator('#view > *').first()).toBeVisible();
  return p;
}
export async function reabrir(p) { await p.goto('/'); await expect(p.locator('#saldoV')).toBeVisible(); }

// O que está gravado de verdade, lido direto do banco do aparelho.
export const gravado = p => p.evaluate(() => new Promise((ok, erro) => {
  const r = indexedDB.open('saldo');
  r.onerror = () => erro(r.error);
  r.onsuccess = () => {
    const db = r.result, t = db.transaction(['cfg', 'tx']), c = t.objectStore('cfg').get('cfg'), x = t.objectStore('tx').getAll();
    t.oncomplete = () => { db.close(); ok({ cfg: c.result ?? null, tx: x.result }); };
  };
}));
export const saldoNaTela = (p, txt) => expect(p.locator('#saldoV')).toHaveText(txt);
export const aviso = (p, txt) => expect(p.locator('#toast.on')).toContainText(txt);
export async function digitar(p, centavos) { for (const n of String(centavos)) await p.locator(`#keys [data-k="${n}"]`).click(); }

// Um gasto pelo caminho normal: +, valor, categoria, conta, Salvar.
export async function lancar(p, { v, desc, cat = 'mercado', ac = 'corrente' }) {
  await p.locator('#plus').click();
  await digitar(p, v);
  if (desc) await p.locator('#sDesc').fill(desc);
  await p.locator(`#sCats [data-c="${cat}"]`).click();
  await p.locator(`#sAcc [data-a="${ac}"]`).click();
  await p.locator('#sSave').click();
  await expect(p.locator('#sheet')).not.toHaveClass(/\bon\b/);
}
