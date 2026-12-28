// O que o iPhone baixa ao atualizar. Um arquivo esquecido em sw.js deixa o app sem abrir offline,
// e uma versão esquecida faz o iPhone continuar com o app antigo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const raiz = new URL('../', import.meta.url), ler = f => readFileSync(new URL(f, raiz), 'utf8');
const sw = ler('sw.js'), lista = [...sw.match(/const APP = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

test('a versão é a mesma no app e no que o iPhone guarda', () => {
  assert.equal(sw.match(/const VERSAO = 'saldo-([^']+)'/)[1], ler('js/app.js').match(/const VERSAO = '([^']+)'/)[1]);
});
test('todo arquivo do app está na lista que funciona sem internet', () => {
  assert.deepEqual(readdirSync(new URL('js/', raiz)).filter(f => f.endsWith('.js') && !lista.includes('js/' + f)), []);
});
test('todo arquivo da lista existe', () => {
  assert.deepEqual(lista.filter(f => !existsSync(new URL(f, raiz))), []);
});
