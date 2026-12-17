"""Logo final do Saldo: G1 (S creme sobre Pinho, vidro discreto) com o S2 (estilo Apple)."""
import os, sys, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shapes
from shapes import outline, SF, glass_fill
from glass import PINHO, CREME, INK, DEEP2

shapes.centerline.__defaults__ = (6, 120)  # finer sampling for the final outline
def s2(height=62):
    d = outline(SF, W=16.5, contrast=.22, cut=(8, 8), height=height)
    return d

D = s2()
D_MASK = s2(52)   # maskable: S inside the 80% safe circle

def svgdoc(body, size=1024, vb='0 0 100 100'):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="{vb}">{body}</svg>\n'

def flat(d, rounded=False):
    rx = ' rx="22.37"' if rounded else ''
    return (f'<defs><linearGradient id="bg" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#2F8A5A"/><stop offset="1" stop-color="#14502F"/></linearGradient>'
            f'<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E4ECE2"/></linearGradient></defs>'
            f'<rect width="100" height="100"{rx} fill="url(#bg)"/><path d="{d}" fill="url(#s)"/>')

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
files = {
 'saldo-icone.svg': svgdoc(glass_fill('i', D)),
 'saldo-icone-maskable.svg': svgdoc(glass_fill('i', D_MASK)),
 'saldo-icone-simples.svg': svgdoc(flat(D)),
 'favicon.svg': svgdoc(flat(D, True), 32),
 'saldo-simbolo-pinho.svg': svgdoc(f'<path d="{D}" fill="{PINHO}"/>', 512, '18 18 64 64'),
 'saldo-simbolo-creme.svg': svgdoc(f'<path d="{D}" fill="{CREME}"/>', 512, '18 18 64 64'),
 'saldo-simbolo-preto.svg': svgdoc(f'<path d="{D}" fill="{INK}"/>', 512, '18 18 64 64'),
}
for n, c in files.items():
    open(os.path.join(OUT, n), 'w', encoding='utf-8', newline='\n').write(c)

BROWSER = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
tmp = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'render')
os.makedirs(tmp, exist_ok=True)
def png(svgname, size, outname):
    src = open(os.path.join(OUT, svgname), encoding='utf-8').read()
    src = src.replace('width="1024" height="1024"', f'width="{size}" height="{size}"').replace('width="32" height="32"', f'width="{size}" height="{size}"')
    html = os.path.join(tmp, outname + '.html')
    open(html, 'w', encoding='utf-8').write(f'<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden">{src}</body></html>')
    out = os.path.join(OUT, outname)
    subprocess.run([BROWSER, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
                    '--default-background-color=00000000', f'--window-size={size},{size}', f'--screenshot={out}', 'file:///' + html.replace('\\', '/')],
                   check=True, capture_output=True, timeout=60)
    return out

PNGS = [('saldo-icone.svg', 1024, 'saldo-icone-1024.png'), ('saldo-icone.svg', 512, 'saldo-icone-512.png'),
        ('saldo-icone.svg', 192, 'saldo-icone-192.png'), ('saldo-icone.svg', 180, 'apple-touch-icon.png'),
        ('saldo-icone-maskable.svg', 512, 'saldo-icone-maskable-512.png'),
        ('favicon.svg', 32, 'favicon-32.png'), ('favicon.svg', 16, 'favicon-16.png')]
if __name__ == '__main__':
    from PIL import Image
    for svg, size, name in PNGS:
        p = png(svg, size, name)
        im = Image.open(p); print(name, im.size, im.mode)
