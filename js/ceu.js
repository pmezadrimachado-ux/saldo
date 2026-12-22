// O céu do Saldo: que horas o sol nasce e se põe, a fase da lua e as cores de cada minuto.
// Funções puras, sem tela. Não pede localização: usa só o fuso horário do aparelho.
const rad = Math.PI / 180, sen = g => Math.sin(g * rad), cos = g => Math.cos(g * rad);

// ---------- sol ----------
// Uma cidade por fuso. Dentro do mesmo fuso, o horário real pode variar cerca de meia hora.
const LUGAR = { 'America/Sao_Paulo': [-23.5, -46.6], 'America/Bahia': [-13, -38.5], 'America/Fortaleza': [-3.7, -38.5], 'America/Recife': [-8, -34.9], 'America/Maceio': [-9.7, -35.7], 'America/Belem': [-1.5, -48.5], 'America/Araguaina': [-10.2, -48.3], 'America/Santarem': [-2.4, -54.7], 'America/Manaus': [-3.1, -60], 'America/Cuiaba': [-15.6, -56.1], 'America/Campo_Grande': [-20.4, -54.6], 'America/Porto_Velho': [-8.8, -63.9], 'America/Boa_Vista': [2.8, -60.7], 'America/Rio_Branco': [-10, -67.8], 'America/Noronha': [-3.9, -32.4] };
export const lugar = (d = new Date(), fuso = Intl.DateTimeFormat().resolvedOptions().timeZone) => LUGAR[fuso] || [0, -d.getTimezoneOffset() / 4]; // fora do Brasil: 6h às 18h, mais ou menos
// Minutos do dia em que o sol nasce e se põe.
export function sol(d, [lat, lon] = lugar(d)) {
  const n = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5), B = 360 / 365 * (n - 81);
  const eq = 9.87 * sen(2 * B) - 7.53 * cos(B) - 1.5 * sen(B), dec = 23.44 * sen(360 / 365.25 * (n + 284.6));
  const h = Math.acos(Math.max(-1, Math.min(1, (cos(90.833) - sen(lat) * sen(dec)) / (cos(lat) * cos(dec))))) / rad * 4, meio = 720 - 4 * lon - eq - d.getTimezoneOffset();
  return { nasce: Math.round(meio - h), poe: Math.round(meio + h) };
}

// ---------- lua ----------
// f: de 0 (nova) a 1 (nova de novo), com 0,5 na cheia. luz: quanto do disco está claro.
export function lua(d) {
  const t = (d.getTime() / 864e5 + 2440587.5 - 2451545) / 36525, D = 297.8502 + 445267.1115 * t, M = 357.5291 + 35999.0503 * t, L = 134.9634 + 477198.8676 * t;
  const e = D + 6.289 * sen(L) - 2.1 * sen(M) + 1.274 * sen(2 * D - L) + .658 * sen(2 * D) + .214 * sen(2 * L) + .11 * sen(D), a = ((e % 360) + 360) % 360;
  return { f: a / 360, luz: (1 - cos(a)) / 2 };
}

// ---------- cores ----------
const lin = c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), gam = c => (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055);
const rgb = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const lab = h => { const [r, g, b] = rgb(h), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const hex = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(c => Math.round(Math.max(0, Math.min(1, gam(Math.max(0, c)))) * 255).toString(16).padStart(2, '0')).join(''); };
// Mistura como o olho vê (OKLab), para o laranja virar roxo sem passar por cinza.
export const mistura = (a, b, k) => { const x = lab(a), y = lab(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };

// c0, c1, c2: céu do alto ao horizonte · tras, nev: serras do fundo · m0, m1: a sua montanha · luz: brilho no contorno dela
const COR = ['c0', 'c1', 'c2', 'tras', 'nev', 'sol', 'nuv', 'm0', 'm1', 'luz'], NUM = ['no', 'est', 'lo'];
const q = (c0, c1, c2, tras, nev, sol, nuv, no, est, m0, m1, luz, lo, noite = false) => ({ c0, c1, c2, tras, nev, sol, nuv, no, est, m0, m1, luz, lo, noite });
export const NOITE = q('#0B1F3A', '#17415A', '#2F6A6C', '#2E6266', '#1D4A56', '#F4F1D8', '#5B7F96', .16, 1, '#35895A', '#114C33', '#CFEBDD', .55, true);
const DIA = q('#8FD3E8', '#D9F0DC', '#FFE9A8', '#9CC9B4', '#C4E0CB', '#FFD23F', '#FFFFFF', .7, 0, '#3E9A5F', '#14573A', '#E6F5A8', .8);
const MEIO = q('#7FCBEA', '#CDECE8', '#FFF1C4', '#96C8B8', '#C2E2D3', '#FFD93B', '#FFFFFF', .8, 0, '#43A165', '#155C3D', '#F0F9B8', .8);
const TARDE = q('#F7A072', '#FFC98B', '#FFE7B0', '#C98F7B', '#EDC3A0', '#FF6B4A', '#FFF1DE', .7, 0, '#4C935A', '#175238', '#FFC27A', .95);
// Quando cada cor vale. n: minutos a partir do nascer; p: a partir do pôr do sol.
// Entre o céu claro e o escuro há um degrau: no meio dele nem o texto escuro nem o branco se leem bem.
const TEMPOS = [
  ['n', -80, NOITE],
  ['n', -50, q('#1B2F5A', '#46507F', '#A9728A', '#3D5677', '#2F476B', '#F4F1D8', '#8A86A8', .3, .7, '#33805A', '#114A34', '#D9C6DA', .5, true)],
  ['n', -25.01, q('#3A4578', '#7A6795', '#E59A8E', '#5F6488', '#565B83', '#F4F1D8', '#C79FB4', .45, .2, '#37845C', '#134D36', '#F0B9B4', .6, true)],
  ['n', -25, q('#C9B3CF', '#F5BFB8', '#FFD3A0', '#A08FA8', '#C6B0BC', '#FF9A6B', '#FFE4DC', .6, 0, '#3F8E5F', '#155239', '#FFC3A0', .7)],
  ['n', 10, q('#BFCBE0', '#FBD3C2', '#FFD596', '#A9A3AE', '#D6C3BE', '#FF9F55', '#FFF0E6', .7, 0, '#46965F', '#16553A', '#FFD08A', .95)],
  ['n', 70, q('#9DD0E6', '#E2EEDC', '#FFE6A4', '#9FC3B4', '#C9DDCB', '#FFC247', '#FFFFFF', .7, 0, '#429A60', '#15573A', '#FFE59A', .9)],
  ['n', 150, DIA], ['m', 0, MEIO], ['p', -170, DIA],
  ['p', -85, q('#A5CCD8', '#F7E4B8', '#FFD489', '#ACB49A', '#D9CFAE', '#FFB238', '#FFF9EC', .7, 0, '#4B9A5C', '#165639', '#FFE08A', .95)],
  ['p', -30, TARDE], ['p', -5, q('#F0957A', '#FFB67F', '#FFDC9C', '#BF8079', '#E3AE98', '#FF5F45', '#FFE3CF', .7, 0, '#4A8B58', '#165037', '#FFB070', .95)],
  ['p', 11.99, q('#E39186', '#F9A07E', '#FFCB90', '#B77F88', '#D49A97', '#FF5F45', '#FFD3C6', .65, 0, '#428257', '#144C36', '#FFA57A', .8)],
  ['p', 12, q('#513B72', '#A3557B', '#F28E70', '#7A4E76', '#8E587C', '#F4F1D8', '#E59AA0', .5, .1, '#3B7E57', '#134A35', '#FF9E86', .7, true)],
  ['p', 38, q('#28305F', '#5C4F82', '#C5727A', '#50527A', '#4A4873', '#F4F1D8', '#9B86AC', .35, .55, '#367F58', '#124A34', '#E0B9C9', .55, true)],
  ['p', 75, NOITE],
];
// O céu num minuto do dia (0 a 1439).
export function em(min, { nasce, poe }) {
  const T = TEMPOS.map(([k, d, c]) => [k === 'n' ? nasce + d : k === 'p' ? poe + d : (nasce + poe) / 2, c]);
  if (min < T[0][0] || min >= T.at(-1)[0]) return NOITE;
  const i = T.findLastIndex(([t]) => t <= min), [a, x] = T[i], [b, y] = T[i + 1], k = (min - a) / (b - a), o = { noite: x.noite };
  for (const c of COR) o[c] = mistura(x[c], y[c], k); for (const c of NUM) o[c] = +(x[c] + (y[c] - x[c]) * k).toFixed(3);
  return o;
}
export const vars = c => `--topo:${c.c0};--c0:${c.c0};--c1:${c.c1};--c2:${c.c2};--tras:${c.tras};--nev:${c.nev};--sol:${c.sol};--nuv:${c.nuv};--no:${c.no};--est:${c.est};--m0:${c.m0};--m1:${c.m1};--luz:${c.luz};--lo:${c.lo}`;
// O alto do céu claro, atrás do relógio do iPhone no tema escuro: fundo o bastante para a hora, que ali é branca.
export const fundo = c => mistura(c.c0, '#0B2A4A', .68);

// ---------- o caminho ----------
// Onde está no céu, de 0 (nascendo) a 1 (pondo), e se é o sol ou a lua.
export function caminho(min, { nasce, poe }) {
  if (min >= nasce && min < poe) return { p: (min - nasce) / (poe - nasce), lua: false };
  const de = poe + 15, ate = nasce - 15 + 1440, m = min < poe ? min + 1440 : min;
  return { p: Math.max(0, Math.min(1, (m - de) / (ate - de))), lua: true };
}
