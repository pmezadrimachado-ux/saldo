"""Formatos de S para o estilo G1. Cada S é um contorno preenchido, gerado de uma linha central com espessura variável."""
import math, re, sys
from glass import MODES, PINHO, CREME, INK, DEEP, VERDE, MINT

def parse(sp):
    n = [float(v) for v in re.findall(r'-?\d+\.?\d*', sp)]
    p0 = (n[0], n[1]); segs = []
    for i in range(2, len(n), 6):
        c = n[i:i+6]; segs.append((p0, (c[0], c[1]), (c[2], c[3]), (c[4], c[5]))); p0 = (c[4], c[5])
    return segs

def bez(s, t):
    (a, b, c, d) = s; u = 1 - t
    x = u**3*a[0] + 3*u*u*t*b[0] + 3*u*t*t*c[0] + t**3*d[0]
    y = u**3*a[1] + 3*u*u*t*b[1] + 3*u*t*t*c[1] + t**3*d[1]
    dx = 3*u*u*(b[0]-a[0]) + 6*u*t*(c[0]-b[0]) + 3*t*t*(d[0]-c[0])
    dy = 3*u*u*(b[1]-a[1]) + 6*u*t*(c[1]-b[1]) + 3*t*t*(d[1]-c[1])
    L = math.hypot(dx, dy) or 1
    return x, y, dx/L, dy/L

def centerline(sp, ext=6, k=36):
    segs = parse(sp); pts = []
    for s in segs:
        for i in range(k):
            pts.append(bez(s, i / k))
    pts.append(bez(segs[-1], 1))
    x0, y0, tx0, ty0 = pts[0]; x1, y1, tx1, ty1 = pts[-1]
    pre = [(x0 - tx0*ext*(1 - i/12), y0 - ty0*ext*(1 - i/12), tx0, ty0) for i in range(12)]
    post = [(x1 + tx1*ext*(i/12), y1 + ty1*ext*(i/12), tx1, ty1) for i in range(1, 13)]
    return pre + pts + post, (x0, y0, tx0, ty0), (x1, y1, tx1, ty1)

def trim(edge, P, ang, outward, from_start=True):
    d = (math.cos(math.radians(ang)), -math.sin(math.radians(ang)))
    m = (-d[1], d[0])
    if m[0]*outward[0] + m[1]*outward[1] < 0:
        m = (-m[0], -m[1])
    side = lambda e: (e[0]-P[0])*m[0] + (e[1]-P[1])*m[1]
    seq = edge if from_start else edge[::-1]
    i = 0
    while i < len(seq) and side(seq[i]) > 0:
        i += 1
    if i == 0:
        out = seq
    else:
        a, b = seq[i-1], seq[i]; sa, sb = side(a), side(b); t = sa / (sa - sb)
        out = [(a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t)] + seq[i:]
    return out if from_start else out[::-1]

def outline(sp, W=16, contrast=0.0, cap='butt', cut=None, nib=None, skew=0, height=62, ext=None, xs=1.0):
    ext = ext if ext is not None else (0 if cap == 'round' else W)
    pts, st, en = centerline(sp, ext=ext)
    L, R = [], []
    for x, y, tx, ty in pts:
        if nib is not None:
            phi = math.atan2(-ty, tx); w = W * (nib[1] + (1 - nib[1]) * abs(math.sin(phi - math.radians(nib[0]))))
        else:
            w = W * (1 - contrast * abs(tx) ** 4)
        nx, ny = -ty, tx
        L.append((x + nx*w/2, y + ny*w/2)); R.append((x - nx*w/2, y - ny*w/2))
    if cap == 'round':
        cs, ce = [], []
        r0 = W / 2; x, y, tx, ty = st; nx, ny = -ty, tx
        for i in range(21):
            th = math.pi * (1 - i / 20)
            cs.append((x + r0*(nx*math.cos(th) - tx*math.sin(th)), y + r0*(ny*math.cos(th) - ty*math.sin(th))))
        x, y, tx, ty = en; nx, ny = -ty, tx
        for i in range(21):
            th = math.pi * i / 20
            ce.append((x + r0*(nx*math.cos(th) + tx*math.sin(th)), y + r0*(ny*math.cos(th) + ty*math.sin(th))))
        poly = L[len(L)-len(L):] + ce + R[::-1] + cs
        poly = L + ce + R[::-1] + cs
    else:
        a0 = cut[0] if cut else math.degrees(math.atan2(-(-st[2]), -st[3])) if False else None
        # start terminal
        if cut is None:
            ang_s = math.degrees(math.atan2(st[2], st[3]))  # perpendicular to the tangent
            ang_e = math.degrees(math.atan2(en[2], en[3]))
        else:
            ang_s, ang_e = cut
        P = (st[0], st[1]); out = (-st[2], -st[3])
        L = trim(L, P, ang_s, out, True); R = trim(R, P, ang_s, out, True)
        P = (en[0], en[1]); out = (en[2], en[3])
        L = trim(L, P, ang_e, out, False); R = trim(R, P, ang_e, out, False)
        poly = L + R[::-1]
    if xs != 1.0:
        poly = [(x * xs, y) for x, y in poly]
    if skew:
        k = math.tan(math.radians(skew)); poly = [(x + (50 - y) * k, y) for x, y in poly]
    xs_ = [p[0] for p in poly]; ys_ = [p[1] for p in poly]
    sc = height / (max(ys_) - min(ys_))
    cx = (max(xs_) + min(xs_)) / 2; cy = (max(ys_) + min(ys_)) / 2
    poly = [((x - cx) * sc + 50, (y - cy) * sc + 50) for x, y in poly]
    return 'M' + 'L'.join(f'{x:.2f} {y:.2f}' for x, y in poly) + 'Z'

G1 = 'M71.5 39C69 27 60 20 50 20C39 20 31 26 31 34.5C31 43 39 47 50 50C61 53 69 57 69 65.5C69 74 61 80 50 80C40 80 31 73 28.5 61'
SF = 'M69 31C66 23.5 59 20 50.5 20C40 20 33 25.5 33 33.5C33 41.5 39.5 45.5 50 48.5C61.5 51.5 68.5 56.5 68.5 65.5C68.5 74.5 60.5 80.5 49.5 80.5C39.5 80.5 32 76 29 67'

SHAPES = [
 ('g1', 'S1 · Atual do G1', 'O S que está no G1: largo, peso uniforme, pontas cortadas em ângulo reto.',
  outline(G1, W=17, height=61.6)),
 ('sf', 'S2 · Estilo Apple', 'Inspirado no S da San Francisco, a fonte do iPhone: curvas um pouco mais estreitas, partes horizontais mais finas e pontas cortadas quase na horizontal.',
  outline(SF, W=16.5, contrast=.22, cut=(8, 8), height=62)),
 ('sfr', 'S3 · Apple arredondado', 'Como a versão arredondada da fonte da Apple (SF Rounded): mesmo desenho, com pontas redondas. Mais amigável.',
  outline(SF, W=16.5, contrast=.15, cap='round', height=62)),
 ('cond', 'S4 · Condensado', 'Mais alto e estreito, como os números grandes do relógio da tela de bloqueio. Elegante e firme.',
  outline(SF, W=15, contrast=.25, cut=(4, 4), height=66, xs=.82)),
 ('ital', 'S5 · Inclinado', 'O estilo Apple, inclinado para a frente. Sugere movimento, dinheiro andando.',
  outline(SF, W=16.5, contrast=.22, cut=(8, 8), height=62, skew=11)),
 ('cal', 'S6 · Caligráfico', 'Espessura que varia como uma caneta de ponta chata: grosso na espinha, fino nas curvas. Mais clássico, com cara de assinatura.',
  outline(G1, W=19, nib=(30, .36), height=62)),
]

def glass_fill(uid, d, bg=None, mode='verde'):
    m = MODES[mode]; u = uid
    f = lambda paint, dx=0, dy=0, extra='': f'<use href="#{u}p" fill="{paint}" {extra}' + (f' transform="translate({dx} {dy})"' if (dx or dy) else '') + '/>'
    s = (f'<defs><path id="{u}p" d="{d}"/>'
         f'<linearGradient id="{u}bg" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="{m["bg1"]}"/><stop offset="1" stop-color="{m["bg2"]}"/></linearGradient>'
         f'<linearGradient id="{u}gl" gradientUnits="userSpaceOnUse" x1="28" y1="14" x2="70" y2="88">'
         f'<stop offset="0" stop-color="{m["glass1"]}" stop-opacity="{m["o1"]}"/><stop offset=".5" stop-color="{m["glass2"]}" stop-opacity="{m["o2"]}"/><stop offset="1" stop-color="{m["glass3"]}" stop-opacity="{m["o3"]}"/></linearGradient>'
         f'<radialGradient id="{u}ha" gradientUnits="userSpaceOnUse" cx="20" cy="14" r="48"><stop offset="0" stop-color="{m["blobA"]}" stop-opacity=".42"/><stop offset="1" stop-color="{m["blobA"]}" stop-opacity="0"/></radialGradient>'
         f'<radialGradient id="{u}hb" gradientUnits="userSpaceOnUse" cx="86" cy="92" r="52"><stop offset="0" stop-color="{m["blobB"]}" stop-opacity=".45"/><stop offset="1" stop-color="{m["blobB"]}" stop-opacity="0"/></radialGradient>'
         f'<filter id="{u}b3" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6"/></filter>'
         f'<filter id="{u}b0" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".35"/></filter>'
         f'<mask id="{u}rt" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">{f("#FFFFFF")}{f("#000000", 1.1, 1.3)}</mask>'
         f'<mask id="{u}rb" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">{f("#FFFFFF")}{f("#000000", -1, -1.1)}</mask>'
         f'</defs>')
    if bg is None:
        s += f'<rect width="100" height="100" fill="url(#{u}bg)"/>'
        s += f'<rect width="100" height="100" fill="url(#{u}ha)"/><rect width="100" height="100" fill="url(#{u}hb)"/>'
    elif bg is not False:
        s += f'<rect width="100" height="100" fill="{bg}"/>'
    s += f'<g filter="url(#{u}b3)" opacity="{m["sh_o"]}">{f(m["shadow"], 0, 3.2)}</g>'
    s += f(f'url(#{u}gl)')
    s += f'<g mask="url(#{u}rt)" filter="url(#{u}b0)">{f("#FFFFFF", extra=f"fill-opacity=\"{m["rim"]}\"")}</g>'
    s += f'<g mask="url(#{u}rb)" filter="url(#{u}b0)">{f("#FFFFFF", extra="fill-opacity=\".18\"")}</g>'
    return s

if __name__ == '__main__':
    out = ['<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#F4F6F2;font:14px system-ui;display:grid;grid-template-columns:repeat(3,auto);gap:28px;padding:24px;justify-content:start}figure{margin:0;display:flex;flex-direction:column;gap:8px}.r{display:flex;gap:10px;align-items:flex-end}svg{display:block}</style>']
    for k, name, desc, d in SHAPES:
        plain = f'<svg width="120" height="120" viewBox="0 0 100 100" style="background:#fff;border-radius:20px"><path d="{d}" fill="{INK}"/><path d="M50 0v100M0 50h100" stroke="red" stroke-width=".3"/></svg>'
        cells = ''.join(f'<svg width="{z}" height="{z}" viewBox="0 0 100 100" style="border-radius:{z*.2237:.1f}px">{glass_fill(f"{k}{z}", d)}</svg>' for z in (200, 60, 32, 16))
        out.append(f'<figure><div class="r">{cells}{plain}</div><figcaption><b>{name}</b></figcaption></figure>')
    open(sys.argv[1], 'w', encoding='utf-8').write(''.join(out)); print('ok')
