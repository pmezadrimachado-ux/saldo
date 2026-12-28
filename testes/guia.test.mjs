import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../js/guia.js';

const ler = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const modos = [true, false].flatMap(novo => [true, false].map(en => ({ novo, en })));

test('horário do lembrete: só hora de verdade, também no backup', () => {
  for (const h of ['00:00', '09:05', '23:59']) assert.ok(G.ehHora(h), h);
  for (const h of ['24:00', '9:05', '12:60', '', null, 21, '<b>']) assert.ok(!G.ehHora(h), String(h));
  assert.deepEqual(G.lembreteDe({ h: '21:00', x: 1 }), { h: '21:00' });
  for (const l of [undefined, null, 'x', {}, { h: '<img>' }]) assert.equal(G.lembreteDe(l), null);
});
test('o passo a passo usa o horário escolhido, e nunca um inválido', () => {
  for (const m of modos) {
    assert.match(G.passosLembrete({ ...m, h: '08:30' }).join(), /08:30/);
    const p = G.passosLembrete({ ...m, h: '<img>' }).join();
    assert.ok(p.includes(G.HORA) && !p.includes('<img>'));
  }
});
test('cada iPhone vê os nomes dele, sem buraco no texto', () => {
  for (const m of modos) {
    const t = [...G.passosLembrete(m), ...G.passosPay(m)].join(' ');
    assert.ok(!t.includes('undefined'));
    assert.equal(t.includes('Time of Day'), m.en); assert.equal(t.includes('Hora do Dia'), !m.en);
    assert.equal(t.includes(m.en ? 'Library' : 'Biblioteca'), m.novo);
    assert.equal(t.includes(m.en ? 'Run Immediately' : 'Executar Imediatamente'), !m.novo);
  }
});
test('os campos do guia são os que a planilha espera', () => {
  const gs = ler('carteira/caixa-de-entrada.gs');
  for (const [k] of G.camposPay({ en: false })) assert.ok(gs.includes(`c.${k})`), k);
});
test('a versão é a mesma no app e no modo sem internet, que guarda todos os módulos', () => {
  const app = ler('js/app.js'), sw = ler('sw.js');
  assert.ok(sw.includes(`'saldo-${app.match(/VERSAO = '([\d.]+)'/)[1]}'`));
  for (const [, m] of app.matchAll(/from '\.\/([\w-]+\.js)'/g)) assert.ok(sw.includes(`'js/${m}'`), m);
});
