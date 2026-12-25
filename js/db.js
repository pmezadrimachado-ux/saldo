// Armazenamento no aparelho (IndexedDB). Dois depósitos:
//   cfg: as configurações e saldos iniciais ('cfg') e o contador de gravações ('rev')
//   tx:  um registro por lançamento
import { igual, juntar } from './juntar.js';

const NOME = 'saldo', VERSAO = 1;
let dbp = null;

function abrir() {
  if (dbp) return dbp;
  dbp = new Promise((ok, erro) => {
    const r = indexedDB.open(NOME, VERSAO);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('cfg')) db.createObjectStore('cfg');
      if (!db.objectStoreNames.contains('tx')) db.createObjectStore('tx', { keyPath: 'id' });
    };
    r.onsuccess = () => {
      const db = r.result;
      db.onversionchange = () => { db.close(); dbp = null; };
      ok(db);
    };
    r.onerror = () => erro(r.error);
    r.onblocked = () => erro(new Error('O banco de dados está aberto em outra aba.'));
  });
  return dbp;
}

const fim = t => new Promise((ok, erro) => {
  t.oncomplete = () => ok();
  t.onerror = () => erro(t.error);
  t.onabort = () => erro(t.error || new Error('Gravação cancelada'));
});

// Duas janelas podem estar abertas. Cada gravação aumenta um contador no banco (cfg/'rev'):
//   n: quantas gravações houve, e: quantas vezes tudo foi trocado (apagar, restaurar)
// Assim a janela sabe que a outra gravou, e junta as configurações em vez de passar por cima.
let base = null, rev = { n: 0, e: 0 }, sujo = false; // base: de onde saiu o que está na memória; sujo: falta reler
let pend = 0, feitas = 0, fila = Promise.resolve();
const naFila = f => { pend++; const p = fila.then(f).finally(() => { pend--; feitas++; }); fila = p.catch(() => {}); return p; };
export const gravando = () => pend > 0;

let canal = null;
const falar = () => { try { canal?.postMessage(1); } catch (e) { console.warn(e); } };
export function ouvir(f) { // avisa quando outra janela grava
  if (!('BroadcastChannel' in globalThis)) return;
  canal = new BroadcastChannel('saldo-v4'); canal.onmessage = () => f();
}

const pedido = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
// Lê sem mudar nada nesta janela. assumir() confirma que a leitura passou a valer aqui.
export async function ler() {
  const f = feitas, db = await abrir(), t = db.transaction(['cfg', 'tx'], 'readonly'), c = t.objectStore('cfg');
  const [cfg, r, tx] = await Promise.all([pedido(c.get('cfg')), pedido(c.get('rev')), pedido(t.objectStore('tx').getAll())]);
  return { cfg: cfg || null, tx: tx || [], rev: r || { n: 0, e: 0 }, f };
}
export function assumir(r) { // false: esta janela gravou algo depois da leitura
  if (pend || r.f !== feitas) return false;
  base = structuredClone(r.cfg); rev = r.rev; sujo = false;
  return true;
}
export async function carregar() {
  for (;;) { await fila; const r = await ler(); if (assumir(r)) return { cfg: r.cfg, tx: r.tx }; }
}
// 0: nada novo, 1: outra janela gravou, 2: outra janela trocou tudo
export async function mudou() {
  const db = await abrir(), r = (await pedido(db.transaction('cfg', 'readonly').objectStore('cfg').get('rev'))) || { n: 0, e: 0 };
  return r.e !== rev.e ? 2 : sujo || r.n !== rev.n ? 1 : 0;
}
export class Trocado extends Error { constructor() { super('Os dados foram trocados em outra janela'); this.name = 'Trocado'; } }

// Lê o contador e grava na mesma operação: nenhuma outra janela entra no meio.
async function escrever(f) {
  const db = await abrir(), t = db.transaction(['cfg', 'tx'], 'readwrite'), c = t.objectStore('cfg');
  let erro = null, atual, r;
  const passo = g => e => { try { g(e.target.result); } catch (x) { erro = x; t.abort(); } };
  c.get('rev').onsuccess = passo(v => { r = v || { n: 0, e: 0 }; });
  c.get('cfg').onsuccess = passo(v => { atual = v || null; const n = f(t, c, atual, r, passo); c.put(n, 'rev'); r = { antes: r, depois: n }; });
  await fim(t).catch(e => { throw erro || e; });
  falar();
  return r;
}

// Grava e apaga lançamentos numa operação só: ou tudo, ou nada.
// auto: ligações que o app faz sozinho ({ de, para }); só valem se o lançamento não mudou nesse meio-tempo.
// Devolve true se outra janela tinha gravado: falta reler.
export function gravar({ put = [], del = [], auto = [], cfg = null } = {}) {
  const meu = cfg && structuredClone(cfg), era = base; if (meu) base = meu;
  return naFila(async () => {
    let novo = null;
    const r = await escrever((t, c, atual, r, passo) => {
      if (r.e !== rev.e) throw new Trocado();
      const s = t.objectStore('tx');
      for (const x of put) s.put(x);
      for (const id of del) s.delete(id);
      for (const { de, para } of auto) s.get(de.id).onsuccess = passo(v => { if (igual(v, de)) s.put(para); });
      if (meu) { novo = atual && era ? juntar(era, meu, atual) : meu; c.put(novo, 'cfg'); }
      return { n: r.n + 1, e: r.e };
    }).catch(e => { if (base === meu && meu) base = era; throw e; });
    if (r.antes.n !== rev.n || (novo && !igual(novo, meu))) sujo = true;
    rev = r.depois;
    return sujo;
  });
}

// Troca tudo (importar backup ou apagar tudo). seVazio: só se ainda não houver nada (cadastro).
export function substituir(st, seVazio = false) {
  const novo = st && structuredClone({ cfg: st.cfg, tx: st.tx });
  return naFila(async () => {
    const r = await escrever((t, c, atual, r) => {
      if (seVazio && atual) throw new Trocado();
      const s = t.objectStore('tx'); s.clear(); c.clear();
      if (novo) { c.put(novo.cfg, 'cfg'); for (const x of novo.tx) s.put(x); }
      return { n: r.n + 1, e: r.e + 1 };
    });
    rev = r.depois; base = novo ? novo.cfg : null; sujo = false;
  });
}

// Pede ao navegador para não apagar os dados quando faltar espaço.
export async function pedirPersistencia() {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch { return null; }
}
