"""Rodada 3: o S novo, centralizado, em vidro no estilo Liquid Glass (iOS 26)."""
import sys

DEEP = '#0B2A1C'; DEEP2 = '#14502F'; PINHO = '#1E6B45'; MID = '#2F8A5A'; VERDE = '#5FC48E'; MINT = '#8FD3AC'
TINT = '#E3EFE7'; CREME = '#EFE6D2'; DARK = '#0E1310'; INK = '#14201A'; SAND = '#D9CBA8'

# Centreline of the S, point-symmetric about (50,50): centred by construction.
SP = 'M71.5 39C69 27 60 20 50 20C39 20 31 26 31 34.5C31 43 39 47 50 50C61 53 69 57 69 65.5C69 74 61 80 50 80C40 80 31 73 28.5 61'
TS = 'translate(50 50) scale(.8) translate(-50 -50)'
W = 17

def g(paint, w=W, dx=0, dy=0, extra=''):
    t = f'translate({dx} {dy}) {TS}' if (dx or dy) else TS
    return f'<path d="{SP}" transform="{t}" fill="none" stroke="{paint}" stroke-width="{w}" {extra}/>'

# mode -> palette of the icon
MODES = {
 'verde':  dict(bg1='#2F8A5A', bg2='#14502F', blobA=MINT, blobB=DEEP, glass1='#FFFFFF', glass2=CREME, glass3='#DCEBDF', o1=1, o2=.97, o3=.92, tint=CREME, shadow=DEEP, sh_o=.35, rim=.5),
 'claro':  dict(bg1='#FFFFFF', bg2='#E6EFE8', blobA=MINT, blobB=CREME, glass1=VERDE, glass2=MID, glass3=PINHO, o1=1, o2=1, o3=1, tint=CREME, shadow=PINHO, sh_o=.25, rim=.5),
 'escuro': dict(bg1='#1D2A23', bg2='#07100B', blobA=PINHO, blobB=DARK, glass1=MINT, glass2=VERDE, glass3=MID, o1=1, o2=1, o3=1, tint=VERDE, shadow='#000000', sh_o=.5, rim=.4),
 'transparente': dict(bg1='#FFFFFF', bg2='#FFFFFF', blobA='#FFFFFF', blobB='#FFFFFF', glass1='#FFFFFF', glass2='#FFFFFF', glass3='#FFFFFF', o1=.75, o2=.6, o3=.5, tint='#FFFFFF', shadow='#000000', sh_o=.2, rim=.8, bg_o=.16),
 'tingido': dict(bg1='#173A28', bg2='#0A1A12', blobA=VERDE, blobB=DEEP, glass1=MINT, glass2=MINT, glass3=VERDE, o1=.95, o2=.9, o3=.85, tint=MINT, shadow='#000000', sh_o=.4, rim=.45),
}

def glass(uid, bg=None, mode='verde', layers=False):
    m = MODES[mode]
    u = uid
    d = (f'<defs>'
         f'<linearGradient id="{u}bg" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="{m["bg1"]}"/><stop offset="1" stop-color="{m["bg2"]}"/></linearGradient>'
         f'<linearGradient id="{u}gl" gradientUnits="userSpaceOnUse" x1="28" y1="14" x2="70" y2="88">'
         f'<stop offset="0" stop-color="{m["glass1"]}" stop-opacity="{m["o1"]}"/><stop offset=".5" stop-color="{m["glass2"]}" stop-opacity="{m["o2"]}"/><stop offset="1" stop-color="{m["glass3"]}" stop-opacity="{m["o3"]}"/></linearGradient>'
         f'<filter id="{u}b6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>'
         f'<filter id="{u}b3" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6"/></filter>'
         f'<filter id="{u}b1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.1"/></filter>'
         f'<filter id="{u}b0" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".35"/></filter>'
         f'<mask id="{u}m" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">{g("#FFFFFF")}</mask>'
         f'<mask id="{u}rt" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">{g("#FFFFFF")}{g("#000000", dx=1.5, dy=1.7)}</mask>'
         f'<mask id="{u}rb" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">{g("#FFFFFF")}{g("#000000", dx=-1.2, dy=-1.4)}</mask>'
         f'</defs>')
    s = d
    if bg is not False:
        if bg is None:
            s += f'<rect width="100" height="100" fill="url(#{u}bg)" opacity="{m.get("bg_o", 1)}"/>'
            s += f'<g filter="url(#{u}b6)" opacity=".7"><circle cx="22" cy="18" r="26" fill="{m["blobA"]}" opacity=".55"/><circle cx="84" cy="88" r="30" fill="{m["blobB"]}" opacity=".6"/></g>'
        else:
            s += f'<rect width="100" height="100" fill="{bg}"/>'
    # soft drop shadow, a little below
    s += f'<g filter="url(#{u}b3)" opacity="{m["sh_o"]}">{g(m["shadow"], dy=3.2)}</g>'
    if layers:
        # back layer: solid colour, offset down-right, seen through the front glass
        s += f'<g filter="url(#{u}b1)">{g(VERDE, W, 2.6, 2.6, "stroke-opacity=\".9\"")}</g>'
    # the body: almost solid, with a gentle top-to-bottom shade
    s += g(f'url(#{u}gl)')
    # a touch of glass: thin light edge on top-left, faint one bottom-right
    s += f'<g mask="url(#{u}rt)" filter="url(#{u}b0)">{g("#FFFFFF", extra=f"stroke-opacity=\"{m["rim"]}\"")}</g>'
    s += f'<g mask="url(#{u}rb)" filter="url(#{u}b0)">{g("#FFFFFF", extra="stroke-opacity=\".18\"")}</g>'
    return s

def flat(uid, bg=None, fg=PINHO, base=CREME):
    s = '' if bg is False else f'<rect width="100" height="100" fill="{bg or base}"/>'
    return s + g(fg)

if __name__ == '__main__':
    variants = [('Verde', dict(mode='verde')), ('Claro', dict(mode='claro')), ('Camadas', dict(mode='verde', layers=True)),
                ('Escuro', dict(mode='escuro')), ('Transparente', dict(mode='transparente')), ('Tingido', dict(mode='tingido'))]
    out = ['<!doctype html><meta charset="utf-8"><style>body{margin:0;background:linear-gradient(135deg,#7A9C8A,#2D4A3C 60%,#C9B98F);font:14px system-ui;color:#fff;display:flex;flex-wrap:wrap;gap:20px;padding:20px}figure{margin:0;display:flex;flex-direction:column;gap:6px}.r{display:flex;gap:10px;align-items:flex-end}svg{display:block}</style>']
    for i, (name, kw) in enumerate(variants):
        cells = ''.join(f'<svg width="{z}" height="{z}" viewBox="0 0 100 100" style="border-radius:{z*.2237:.1f}px">{glass(f"v{i}z{z}", **kw)}</svg>' for z in (250, 60, 32, 16))
        out.append(f'<figure><div class="r">{cells}</div><figcaption>{name}</figcaption></figure>')
    open(sys.argv[1], 'w', encoding='utf-8').write(''.join(out))
    print('ok')
