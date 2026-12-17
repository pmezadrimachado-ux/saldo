// Armazenamento no aparelho (IndexedDB). Dois depósitos:
//   cfg: um registro só, com as configurações e saldos iniciais
//   tx:  um registro por lançamento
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

export async function carregar() {
  const db = await abrir();
  const t = db.transaction(['cfg', 'tx'], 'readonly');
  const get = (s, op) => new Promise((ok, erro) => { const r = op(t.objectStore(s)); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
  const [cfg, tx] = await Promise.all([get('cfg', s => s.get('cfg')), get('tx', s => s.getAll())]);
  return { cfg: cfg || null, tx: tx || [] };
}

export async function salvarCfg(cfg) {
  const db = await abrir();
  const t = db.transaction('cfg', 'readwrite');
  t.objectStore('cfg').put(cfg, 'cfg');
  return fim(t);
}

// Grava e apaga lançamentos numa operação só: ou tudo, ou nada.
export async function gravar({ put = [], del = [], cfg = null } = {}) {
  const db = await abrir();
  const t = db.transaction(['cfg', 'tx'], 'readwrite');
  const s = t.objectStore('tx');
  for (const x of put) s.put(x);
  for (const id of del) s.delete(id);
  if (cfg) t.objectStore('cfg').put(cfg, 'cfg');
  return fim(t);
}

// Troca tudo (importar backup ou apagar tudo).
export async function substituir(st) {
  const db = await abrir();
  const t = db.transaction(['cfg', 'tx'], 'readwrite');
  t.objectStore('tx').clear();
  t.objectStore('cfg').clear();
  if (st) {
    t.objectStore('cfg').put(st.cfg, 'cfg');
    for (const x of st.tx) t.objectStore('tx').put(x);
  }
  return fim(t);
}

// Pede ao navegador para não apagar os dados quando faltar espaço.
export async function pedirPersistencia() {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch { return null; }
}
