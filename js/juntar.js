// Junta o que duas janelas mudaram nas configurações, a partir do que as duas tinham lido.
// O que só uma mudou, vale o dela. O que as duas mudaram no mesmo lugar, vale o de quem grava agora.
// Funções puras, sem tela e sem banco.
const objeto = x => !!x && typeof x === 'object' && !Array.isArray(x);
export function igual(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => igual(x, b[i]));
  if (!objeto(a) || !objeto(b)) return false;
  const ka = Object.keys(a).filter(k => a[k] !== undefined), kb = Object.keys(b).filter(k => b[k] !== undefined);
  return ka.length === kb.length && ka.every(k => Object.hasOwn(b, k) && igual(a[k], b[k]));
}
const comId = xs => xs.every(x => objeto(x) && x.id !== undefined), simples = xs => xs.every(x => x === null || typeof x !== 'object');

export function juntar(base, meu, deles) {
  if (igual(meu, base)) return deles;
  if (igual(deles, base) || igual(meu, deles)) return meu;
  if (objeto(meu) && objeto(deles)) {
    const b = objeto(base) ? base : {}, r = {}, de = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
    for (const k of new Set([...Object.keys(deles), ...Object.keys(meu)])) { const v = juntar(de(b, k), de(meu, k), de(deles, k)); if (v !== undefined) r[k] = v; }
    return r;
  }
  if (Array.isArray(meu) && Array.isArray(deles)) {
    const b = Array.isArray(base) ? base : [];
    if (simples([...b, ...meu, ...deles])) { // dias marcados, ids já vistos
      const sb = new Set(b), sm = new Set(meu), sd = new Set(deles), r = [...deles.filter(x => sm.has(x) || !sb.has(x)), ...meu.filter(x => !sb.has(x) && !sd.has(x))];
      return meu.every((x, i) => !i || meu[i - 1] <= x) && deles.every((x, i) => !i || deles[i - 1] <= x) ? r.sort() : r;
    }
    if (comId([...b, ...meu, ...deles])) { // contas fixas, entradas, compras sem valor
      const mapa = xs => new Map(xs.map(x => [x.id, x])), mb = mapa(b), mm = mapa(meu), md = mapa(deles), r = [];
      for (const x of deles) { if (mm.has(x.id)) r.push(juntar(mb.get(x.id), mm.get(x.id), x)); else if (!mb.has(x.id)) r.push(x); }
      for (const x of meu) if (!md.has(x.id) && (!mb.has(x.id) || !igual(x, mb.get(x.id)))) r.push(x); // novo aqui, ou editado aqui e excluído lá
      return r;
    }
  }
  return meu;
}
