// As paisagens do Saldo. Só desenho: recebe números prontos e devolve SVG.
// A altura é sempre proporcional ao valor. Só o primeiro plano (morro escuro e pinheiros dele) é enfeite.
const f1 = n => n.toFixed(1);
// As cores do céu chegam prontas em variáveis (--c0, --tras...), no elemento .cena: mudar a hora não redesenha nada.
export const curva = p => p.map(([x, y], i) => { if (!i) return `M${f1(x)} ${f1(y)}`; const [a, b] = p[i - 1], m = (a + x) / 2; return `C${f1(m)} ${f1(b)} ${f1(m)} ${f1(y)} ${f1(x)} ${f1(y)}`; }).join('');
const pinho = (x, y, h, c) => `<path transform="translate(${f1(x)} ${f1(y)}) scale(${(h / 40).toFixed(2)})" style="fill:${c}" d="M0-42 9-26H5L13-13H7L16 0H2V5H-2V0H-16L-7-13H-13L-5-26H-9Z"/>`;
let serie = 0; // cada desenho tem o seu degradê: na troca, o antigo e o novo ficam juntos na tela
const NUVEM = 'M13 24h74a13 13 0 0 0-8-24 21 21 0 0 0-38-5 16 16 0 0 0-26 8 11 11 0 0 0-2 21Z';

// Estrelas espalhadas ao acaso, sempre no mesmo lugar, longe umas das outras e fora dos textos.
// txt: áreas de texto [x0, y0, x1, y1], com x em fração da largura e y em px.
const guardadas = {};
function estrelas(W, H, txt) {
  const k = [W, H, txt].join(); if (guardadas[k]) return guardadas[k];
  let s = 77; const ac = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const livre = (x, y) => !txt.some(([a, b, c, d]) => x > a * W - 5 && x < c * W + 5 && y > b - 5 && y < d + 5), alto = H * .58, ps = [];
  let vale = 0; for (let i = 0; i < 400; i++) vale += livre(ac() * W, ac() * alto);
  const n = Math.round(W * alto * vale / 400 / 2600);
  for (let i = 0; i < n; i++) {
    let m = null, md = -1; // de alguns lugares sorteados, fica o mais distante das outras
    for (let j = 0, v = 0; j < 60 && v < 5; j++) { const x = 4 + ac() * (W - 8), y = 5 + ac() * (alto - 5); if (!livre(x, y)) continue; v++; const d = Math.min(...ps.map(p => Math.hypot(p[0] - x, p[1] - y)), 999); if (d > md) { md = d; m = [x, y]; } }
    if (m) ps.push(m);
  }
  return guardadas[k] = ps.map(([x, y]) => { const g = ac() ** 3; return `<circle class="est" cx="${f1(x)}" cy="${f1(y)}" r="${(.55 + g * 1.15).toFixed(2)}" fill="#fff" opacity="${(.35 + ac() * .3 + g * .3).toFixed(2)}"/>`; }).join('');
}
function fundo(W, H, id, txt = [], astro = '', ny = .4) {
  const st = (k, o) => `<stop offset="${o}" style="stop-color:var(--${k})"/>`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${st('c0', 0)}${st('c1', .55)}${st('c2', .92)}</linearGradient><linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1">${st('m0', 0)}${st('m1', 1)}</linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/><g style="opacity:var(--est)">${estrelas(W, H, txt)}</g>${astro}`
    + `<g class="nuv" style="fill:var(--nuv);opacity:var(--no)">${H < 200 ? `<path transform="translate(${W * .72 | 0} 12) scale(.6)" d="${NUVEM}"/>` : `<path transform="translate(${W * .55 | 0} ${H * ny | 0}) scale(.86)" d="${NUVEM}"/><path transform="translate(6 ${H * .53 | 0}) scale(.58)" d="${NUVEM}"/>`}</g>`;
}
const chao = (W, H, livre = false) => `<path style="fill:var(--chao)" d="M0 ${H - 40}C${W * .16} ${H - 60} ${W * .3} ${H - 54} ${W * .46} ${H - 38}S${W * .82} ${H - 62} ${W} ${H - 42}V${H}H0Z"/>${[[.04, 24], [.105, 38], [.17, 28], [.8, 40], [.87, 28], [.94, 44]].filter(([x]) => !livre || x > .5).map(([x, h]) => pinho(x * W, H - 42, h, 'var(--chao)')).join('')}`;

// Onde cada dia e cada valor caem no desenho.
export function escala(r, W, H, alto) {
  // um mês muito caro não pode achatar a sua montanha: acima de 1,45 vez, a névoa para de subir
  const perto = Math.max(r.gasto, r.normal ? r.normal.at(-1) : r.gasto * 1.5, r.fecha || 0, 5000), max = Math.max(perto, Math.min(r.alta?.at(-1) || 0, perto * 1.45)) * 1.03, base = H - 50;
  return { X: i => (r.total > 1 ? i / (r.total - 1) * W : 0), Y: v => base - Math.min(v / max, 1) * alto, base };
}
// Altura do contorno entre dois dias (a mesma curva do desenho): a bandeira anda em cima da montanha.
export function noContorno(ys, f) {
  const i = Math.max(0, Math.min(ys.length - 1, Math.floor(f))), b = ys[i + 1]; if (b === undefined) return ys[i];
  let a = 0, z = 1, t = .5; for (let k = 0; k < 14; k++) { t = (a + z) / 2; if (1.5 * t - 1.5 * t * t + t ** 3 < f - i) a = t; else z = t; }
  return ys[i] + (b - ys[i]) * (3 * t * t - 2 * t ** 3);
}
// Onde o sol ou a lua está agora. p: de 0 (nascendo, à esquerda) a 1 (se pondo, à direita).
// Fica entre o texto do saldo e o alto da serra. Nas pontas, some atrás dela.
export const RAIO = 31;
export function astro(r, W, H, alto, { p, lua }, topo = 173) {
  const { X, Y } = escala(r, W, H, alto), n = r.dia - 1, px = X(n), q = Math.abs(2 * p - 1);
  const serra = x => { const i = Math.max(0, Math.min(r.total - 1, Math.round(x / W * (r.total - 1)))), eu = i <= n ? r.atual[i] : r.gasto * Math.max(0, 1 - (x - px) / 60); return Y(Math.max(eu, (r.alta || r.normal)?.[i] || 0)); };
  const ini = RAIO + 5, x = ini + p * (W - 2 * ini), s = [-24, -12, 0, 12, 24].reduce((a, d) => a + serra(x + d), 0) / 5 - 6, k = Math.max(0, (q - .92) / .08);
  return { x, y: Math.max(topo, topo + (s - topo) * q ** 2) + (Math.max(...[-24, 0, 24].map(d => serra(x + d))) - s + RAIO + 8) * k * k * (3 - 2 * k), lua };
}
// A parte clara da lua. No hemisfério sul, a crescente é clara do lado esquerdo.
function luaClara({ f }, sul) {
  const R = RAIO, c = Math.cos(f * 2 * Math.PI), cresce = f < .5, esq = cresce === sul, rx = f1(Math.abs(c) * R), d = esq ? 0 : 1;
  return `M0 ${-R}A${R} ${R} 0 0 ${d} 0 ${R}A${rx} ${R} 0 0 ${(c > 0) === esq ? 1 : 0} 0 ${-R}Z`;
}
function desenhaAstro(a, id) {
  const halo = (r, o) => `<circle r="${r}" style="fill:var(--sol)" opacity="${o}"/>`, grd = `<radialGradient id="${id}g"><stop offset="0" style="stop-color:var(--sol)" stop-opacity=".5"/><stop offset=".45" style="stop-color:var(--sol)" stop-opacity=".16"/><stop offset="1" style="stop-color:var(--sol)" stop-opacity="0"/></radialGradient>`;
  const luz = `<radialGradient id="${id}l" class="raio" gradientUnits="userSpaceOnUse" cx="${f1(a.x)}" cy="${f1(a.y)}" r="230"><stop offset=".12" style="stop-color:var(--luz)"/><stop offset="1" style="stop-color:var(--luz)" stop-opacity="0"/></radialGradient>`;
  const corpo = a.lua ? `<circle r="105" fill="url(#${id}g)" opacity="${(.18 + .42 * a.fase.luz).toFixed(2)}"/><circle r="${RAIO}" fill="#294F6B"/><clipPath id="${id}k"><path d="${luaClara(a.fase, a.sul)}"/></clipPath><g clip-path="url(#${id}k)"><circle r="${RAIO + 1}" style="fill:var(--sol)"/><g fill="#C9C4A2" opacity=".5"><circle cx="-10" cy="-9" r="7"/><circle cx="9" cy="-14" r="3.6"/><circle cx="12" cy="6" r="8.5"/><circle cx="-7" cy="13" r="4.6"/><circle cx="-19" cy="4" r="3"/></g></g>`
    : `<circle r="150" fill="url(#${id}g)"/>${halo(RAIO + 11, .22)}${halo(RAIO, 1)}`;
  return `<defs>${grd}${luz}</defs><g class="astro" data-lua="${a.lua ? 1 : 0}" style="transform:translate(${f1(a.x)}px,${f1(a.y)}px)">${corpo}</g>`;
}
// Montanha da frente: o que você gastou, dia por dia. A de trás: o seu normal.
export function montanha(r, { W, H, alto, de = 1, txt, prev = false, astro: ast = null }) {
  const id = 'p' + ++serie, { X, Y, base } = escala(r, W, H, alto), n = r.dia, px = X(n - 1), t = r.gasto;
  const eu = [[-1, base], ...r.atual.map((v, i) => [X(i), Y(v)]), ...[[17, .8], [37, .52], [62, .3], [94, .1]].map(([d, k]) => [px + d, Y(t * k)]), [px + 135, base + 30]];
  const tras = r.normal?.map((v, i) => [X(i), Y(v)]);
  const mata = [.12, .2, .28, .37, .46, .54, .63, .71, .8].map((k, i) => { const d = Math.round(k * (n - 1)); return d > 0 && r.atual[d] > t * .08 ? pinho(X(d), Y(r.atual[d]) + 10 + i % 3 * 8, 15 + i * 5 % 13, i % 2 ? '#0F4A2F' : '#1B6A43') : ''; }).join('');
  return `<svg class="pais" width="100%" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${fundo(W, H, id, txt, ast ? desenhaAstro(ast, id) : '')}
    ${r.alta ? `<path d="${curva(r.alta.map((v, i) => [X(i), Y(v)]))}V${H}H0Z" style="fill:var(--nev)"/><path d="${curva(r.baixa.map((v, i) => [X(i), Y(v)]))}V${H}H0Z" style="fill:var(--tras)"/>` : tras ? `<path d="${curva(tras)}V${H}H0Z" style="fill:var(--tras)"/><path d="${curva(tras.map(([x, y]) => [x, y + 34]))}V${H}H0Z" style="fill:var(--nev)" opacity=".55"/>` : ''}
    ${t > 0 ? `<g class="mont" style="--de:${de.toFixed(3)};transform-origin:0 ${base}px"><path d="${curva(eu)}V${H}H-1Z" fill="url(#${id}m)"/>${ast ? `<path d="${curva(eu)}" fill="none" stroke="url(#${id}l)" stroke-width="3" style="opacity:var(--lo)"/>` : ''}${mata}</g>` : ''}${prev && r.prev && n < r.total ? `<path class="prev"  d="${curva(r.prev.slice(n - 1).map((v, i) => [X(n - 1 + i), Y(v)]))}"/>` : ''}${chao(W, H, px < W * .3)}</svg>`;
}
// Um pico por mês. O escolhido vem para a frente, em verde.
export function picos(ms, sel, media, { W, H, alto, de = 1, txt }) {
  const id = 'p' + ++serie, n = ms.length, l = W / n, base = H - 50, max = Math.max(...ms.map(m => m.saiu), media || 0, 1), Y = v => base - v / max * alto;
  const pico = (m, i) => { const x = (i + .5) * l, a = Math.min(l, 110), y = Y(m.saiu), h = base - y, on = m.mes === sel;
    return `<path d="${curva([[x - a * 1.15, base + 30], [x - a * .55, base - h * .4], [x, y], [x + a * .5, base - h * .46], [x + a * 1.15, base + 30]])}V${H}H${f1(x - a * 1.15)}Z" ${on ? `class="mont" fill="url(#${id}m)"` : `style="fill:var(--${i % 2 ? 'tras' : 'nev'})"${m.cheio ? '' : ' opacity=".6"'}`} ${on ? `style="--de:${de};transform-origin:0 ${base}px"` : ''}/>`; };
  const i = ms.findIndex(m => m.mes === sel);
  return { svg: `<svg class="pais" width="100%" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${fundo(W, H, id, txt)}${ms.map((m, k) => (k === i ? '' : pico(m, k))).join('')}${i >= 0 ? pico(ms[i], i) : ''}${chao(W, H)}</svg>`, x: v => (v + .5) / n * 100, Y };
}
// Faixa das outras telas: só enfeite.
export const faixa = (W, H, txt = [[0, 36, .72, 86]], id = 'p' + ++serie) => `<svg class="pais" width="100%" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${fundo(W, H, id, txt)}<path style="fill:var(--tras)" d="M0 ${H - 26}C${W * .2} ${H - 34} ${W * .5} ${H - 30} ${W * .66} ${H - 62}S${W * .9} ${H - 78} ${W} ${H - 58}V${H}H0Z"/><path fill="url(#${id}m)" d="M${W * .4} ${H}C${W * .6} ${H - 12} ${W * .72} ${H - 46} ${W * .84} ${H - 42}S${W * .96} ${H - 30} ${W} ${H - 30}V${H}Z"/>${[[.7, 20], [.78, 30], [.86, 24], [.94, 34]].map(([x, h]) => pinho(x * W, H - 14, h, '#0F4A2F')).join('')}</svg>`;

// Pinheiro com a altura do gasto do dia.
export function pinheiro(h, hoje) {
  if (h <= 0) return '<svg width="18" height="11" viewBox="0 0 20 12"><path d="M10 12V5M10 7C4 7 3 3 3 1c5 0 7 2 7 6Zm0 0c6 0 7-4 7-6-5 0-7 2-7 6Z" stroke="#5E9B62" stroke-width="1.6" fill="#9CCB8E"/></svg>';
  const w = Math.min(42, 14 + h * .42), m = w / 2, tr = Math.min(12, h * .22), n = Math.max(1, Math.min(5, Math.round(h / 24))), a = (h - tr * .6) / (n * .62 + .38), cs = hoje ? ['#EF6A4D', '#C94A31'] : ['#2F8A56', '#1E6B45'];
  return `<svg width="${f1(w)}" height="${f1(h)}" viewBox="0 0 ${f1(w)} ${f1(h)}"><path d="M${f1(m - 2)} ${f1(h - tr)}h4v${f1(tr)}h-4z" fill="#7A5228"/>${Array.from({ length: n }, (_, i) => { const y = h - tr * .6 - a - i * a * .62, r = m * (1 - i * .5 / n), Q = f1(Math.max(0, y)); return `<path d="M${f1(m)} ${Q}L${f1(m + r)} ${f1(y + a)}H${f1(m - r)}Z" fill="${cs[0]}"/><path d="M${f1(m)} ${Q}L${f1(m + r)} ${f1(y + a)}H${f1(m)}Z" fill="${cs[1]}"/>`; }).join('')}</svg>`;
}
// Categorias: gastou mais que o normal vira morro, gastou menos vira lago.
// piso: a diferença que já ocupa a altura toda. Sem ele, um erro pequeno pareceria uma serra.
export function relevo(cs, W, min = 92, piso = 1) { // cs: [{ e, nome, dif, rot }]
  const id = 'r' + ++serie, n = cs.length, l = Math.max(min, W / n), w = n * l, sobe = Math.max(0, ...cs.map(c => c.dif)), desce = Math.max(0, ...cs.map(c => -c.dif)), k = 88 / Math.max(sobe, desce, piso);
  const z = Math.max(cs[0].e ? 72 : 44, sobe * k + (cs[0].e ? 62 : 36)), fim = z + desce * k + 34, pts = [[0, z]], a = Math.min(l * .5, 56);
  cs.forEach((c, i) => { const x = (i + .5) * l; pts.push([x - a, z], [x, z - c.dif * k], [x + a, z]); }); pts.push([w, z]);
  const p = curva(pts);
  return { w, h: fim, svg: `<svg width="100%" height="${f1(fim)}" viewBox="0 0 ${f1(w)} ${f1(fim)}" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="${id}c"><rect width="${f1(w)}" height="${f1(z)}"/></clipPath><clipPath id="${id}b"><rect y="${f1(z)}" width="${f1(w)}" height="${f1(fim - z)}"/></clipPath></defs>
    <path d="M0 ${f1(z)}H${f1(w)}V${f1(fim)}H0Z" style="fill:var(--terra)"/><path d="${p}V${f1(z)}H0Z" fill="#E8573A" clip-path="url(#${id}c)"/><path d="${p}V${f1(z)}H0Z" fill="#2E9BB5" clip-path="url(#${id}b)"/><path d="M0 ${f1(z)}H${f1(w)}" style="stroke:var(--grama)" stroke-width="4"/>
    ${cs.map((c, i) => { const x = f1((i + .5) * l), y = c.dif > 0 ? z - c.dif * k : z; return `${c.e ? `<text x="${x}" y="${f1(y - 34)}" text-anchor="middle" font-size="25">${c.e}</text>` : ''}<text x="${x}" y="${f1(y - 11)}" text-anchor="middle" class="rt">${c.rot}</text><text x="${x}" y="${f1(fim - 11)}" text-anchor="middle" class="rn">${c.nome}</text>`; }).join('')}</svg>` };
}
// Serra pequena de uma categoria: um morro por mês, com a altura do gasto e o valor escrito. sel: o mês escolhido.
// Mês em andamento ou sem registro completo fica claro e tracejado.
export function serrinha(ms, sel, W = 340, H = 156) { // ms: [{ v, rot, nome, meio }]
  const l = W / ms.length, base = H - 28, k = (base - 24) / Math.max(...ms.map(m => m.v), 1), a = Math.min(l * .48, 46);
  return `<svg class="serrinha" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M0 ${base}H${W}V${H}H0Z" style="fill:var(--terra)"/>${ms.map((m, i) => { const x = (i + .5) * l, h = Math.max(0, m.v) * k, y = base - h;
    return `${h ? `<path class="morro ${i === sel ? 'on' : ''} ${m.meio ? 'meio' : ''}" d="M${f1(x - a)} ${base}C${f1(x - a * .42)} ${base} ${f1(x - a * .4)} ${f1(y)} ${f1(x)} ${f1(y)}S${f1(x + a * .42)} ${base} ${f1(x + a)} ${base}Z"/>` : ''}<text x="${f1(x)}" y="${f1(y - 7)}" text-anchor="middle" class="rn">${m.rot}</text><text x="${f1(x)}" y="${H - 8}" text-anchor="middle" class="rn ${i === sel ? 'on' : ''}">${m.nome}</text>`; }).join('')}<path d="M0 ${base}H${W}" style="stroke:var(--grama);stroke-width:2.5"/></svg>`;
}
// O dinheiro da corrente descendo um degrau a cada conta.
export function descida(vs, W, H = 124) {
  const mx = Math.max(...vs, 1), mn = Math.min(0, ...vs), Y = v => 42 + (mx - v) / (mx - mn) * (H - 52), l = W / vs.length;
  let d = `M0 ${f1(Y(vs[0]))}`; vs.forEach((v, i) => { d += `H${f1(i * l + l * .7)}`; if (i < vs.length - 1) d += `L${f1((i + 1) * l)} ${f1(Y(vs[i + 1]))}`; }); d += `H${W}`;
  return `<svg class="pais" width="100%" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${pinho(20, Y(vs[0]) - 3, 34, 'var(--grama)')}<path d="${d}V${H}H0Z" style="fill:var(--solo)"/><path d="${d}" stroke="#FFC64B" stroke-width="5" fill="none" stroke-linejoin="round"/>${mn < 0 ? `<path d="M0 ${f1(Y(0))}H${W}" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 5"/>` : ''}</svg>`;
}

// Semana: a clareira onde ficam os 7 pinheiros.
export function clareira(W, H, txt) {
  const id = 'p' + ++serie, p = f => (W * f).toFixed(1);
  return `<svg class="pais" width="100%" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${fundo(W, H + 60, id, txt, '', .47)}<path style="fill:var(--nev)" d="M0 ${H - 150}C${p(.18)} ${H - 236} ${p(.3)} ${H - 214} ${p(.46)} ${H - 158}S${p(.8)} ${H - 262} ${W} ${H - 180}V${H}H0Z"/><path style="fill:var(--tras)" d="M0 ${H - 92}C${p(.24)} ${H - 150} ${p(.4)} ${H - 96} ${p(.6)} ${H - 126}S${p(.88)} ${H - 160} ${W} ${H - 108}V${H}H0Z"/><path fill="url(#${id}m)" d="M0 ${H - 26}C${p(.3)} ${H - 38} ${p(.7)} ${H - 38} ${W} ${H - 26}V${H}H0Z"/></svg>`;
}
// Um bosque por lugar: cada árvore é uma vez.
export function bosque(n, W) {
  const l = Math.min(25, (W - 4) / n), H = 34;
  return `<svg width="100%" height="${H + 6}" viewBox="0 0 ${W} ${H + 6}" preserveAspectRatio="xMinYMax meet" aria-hidden="true">${Array.from({ length: n }, (_, i) => pinho(l * (i + .5) + 2, H - 1, 28, i % 2 ? '#2F8A56' : '#55A966')).join('')}<path d="M3 ${H + 3}H${W - 3}" style="stroke:var(--terra)" stroke-width="5" stroke-linecap="round"/></svg>`;
}
