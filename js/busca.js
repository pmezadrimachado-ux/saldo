// Busca nos lançamentos: por nome, categoria ou valor, e nomes parecidos
// quando nada bate. Funções puras, sem tela.
import { norm, cat } from './categorias.js';

// "45,30", "45.30", "R$ 1.234,5" ou "45". Devolve um teste de centavos, ou null se não é um valor.
export function valorBuscado(q) {
  let s = norm(q).replace(/^r\$\s*/, '');
  if (!/^\d[\d.]*(,\d{0,2})?$/.test(s)) return null;
  if (!s.includes(',') && /\.\d{1,2}$/.test(s) && !/\.\d{3}/.test(s)) s = s.replace('.', ','); // teclado com ponto
  const [int, dec] = s.replace(/\./g, '').split(',');
  return v => { const a = Math.abs(v), c = String(a % 100).padStart(2, '0'); return Math.floor(a / 100) === Number(int) && c.startsWith(dec || ''); };
}

const PRONTO = new WeakMap(); // o texto de cada lançamento é preparado uma vez, não a cada letra
function texto(x) {
  const c = x.desc + ' ' + cat(x.cat)[1], p = PRONTO.get(x); if (p?.c === c) return p.t;
  const t = norm(c); PRONTO.set(x, { c, t }); return t;
}
const teste = q => { const n = norm(q), v = valorBuscado(q); return x => !n || texto(x).includes(n) || !!v?.(x.v); };
export const bate = (q, x) => teste(q)(x);

// Letras trocadas, a mais ou a menos entre duas palavras (para de contar acima de lim).
export function distancia(a, b, lim = 2) {
  if (Math.abs(a.length - b.length) > lim) return lim + 1;
  let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const l = [i];
    for (let j = 1; j <= b.length; j++) {
      l[j] = Math.min(p[j] + 1, l[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) l[j] = Math.min(l[j], p2[j - 2] + 1);
    }
    p2 = p; p = l;
  }
  return p[b.length];
}
// Palavra de 4 letras ou mais aceita 1 erro; de 8 ou mais, 2. Curtas têm de ser exatas.
const palavras = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
export function parecido(q, x) {
  const qs = palavras(q), ps = palavras(texto(x));
  return qs.length > 0 && qs.every(a => { const lim = a.length >= 8 ? 2 : a.length >= 4 ? 1 : 0; return ps.some(b => b.startsWith(a) || (lim > 0 && !/^\d+$/.test(a) && distancia(a, b, lim) <= lim)); });
}
// Os que batem ou, se nenhum bater, os parecidos.
export function buscar(q, xs) {
  const ok = xs.filter(teste(q));
  if (ok.length || norm(q).length < 4) return { xs: ok, parecidos: false };
  const p = xs.filter(x => parecido(q, x));
  return { xs: p, parecidos: p.length > 0 };
}
