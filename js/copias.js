// Cópias automáticas: guardadas antes de atualizar, restaurar ou apagar.
// Ficam num banco separado, para não mexer no banco principal. Somem junto com o app:
// quem protege contra perder o iPhone é o backup em arquivo.
const NOME = 'saldo-copias', MAX = 5, PRAZO = 7 * 864e5; // a cópia de "apagar tudo" some em 7 dias

function com(modo, f) {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(NOME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('copias', { keyPath: 'id' });
    r.onerror = () => erro(r.error);
    r.onsuccess = () => {
      const db = r.result, t = db.transaction('copias', modo), q = f(t.objectStore('copias'));
      t.oncomplete = () => { db.close(); ok(q?.result); };
      t.onerror = t.onabort = () => { db.close(); erro(t.error || new Error('Gravação cancelada')); };
    };
  });
}
const resumo = ({ id, quando, motivo, versao, tx }) => ({ id, quando, motivo, versao, n: tx.length });
export const vencida = (c, agora) => c.motivo === 'apagar' && agora - c.quando > PRAZO;
export const sobrando = (cs, agora) => { const v = cs.filter(c => vencida(c, agora)), r = cs.filter(c => !vencida(c, agora)).sort((a, b) => b.id - a.id); return [...v, ...r.slice(MAX)].map(c => c.id); };

export async function listar(agora = Date.now()) {
  const cs = (await com('readonly', s => s.getAll())).map(resumo), fora = sobrando(cs, agora);
  if (fora.length) await apagar(fora);
  return cs.filter(c => !fora.includes(c.id)).sort((a, b) => b.id - a.id);
}
export async function guardar(st, motivo, versao, agora = Date.now()) {
  const ult = (await listar(agora))[0], id = Math.max(agora, (ult?.id || 0) + 1);
  await com('readwrite', s => s.add({ id, quando: agora, motivo, versao, cfg: st.cfg, tx: st.tx }));
  await listar(agora);
  return id;
}
export const pegar = id => com('readonly', s => s.get(id));
export const apagar = ids => com('readwrite', s => { for (const id of ids) s.delete(id); });
