// Service worker do Saldo: guarda o app no aparelho para abrir sem internet.
// A cada versão nova, mude VERSAO. O app avisa e atualiza com um toque.
const VERSAO = 'saldo-4.26';
const FONTES = 'saldo-fontes';
const PDFJS = 'saldo-pdfjs-6.5.438'; // leitor de PDF: baixado só na 1ª importação
const APP = [
  './',
  'index.html',
  'css/app.css',
  'js/app.js',
  'js/regras.js',
  'js/categorias.js',
  'js/db.js',
  'js/juntar.js',
  'js/extrato.js',
  'js/carteira.js',
  'js/avisos.js',
  'js/mes.js',
  'js/analise.js',
  'js/frente.js',
  'js/cena.js',
  'js/ceu.js',
  'js/busca.js',
  'js/pergunta.js',
  'js/entradas.js',
  'js/parcelas.js',
  'js/copias.js',
  'js/conferir.js',
  'js/planilha.js',
  'manifest.webmanifest',
  'icons/favicon.svg',
  'icons/favicon-32.png',
  'icons/apple-touch-icon.png',
  'icons/saldo-icone-192.png',
  'icons/saldo-icone-512.png',
  'icons/saldo-icone-maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(APP.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSAO && k !== FONTES && k !== PDFJS) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data === 'atualizar') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fonte Manrope: usa a guardada e renova por trás.
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTES).then(async c => {
      const hit = await c.match(req);
      const rede = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || rede;
    }));
    return;
  }

  if (url.origin !== location.origin) return;
  const base = new URL('./', self.registration.scope).pathname;
  const rel = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : null;
  // Leitor de PDF: guardado na primeira vez que for usado.
  if (rel && rel.startsWith('vendor/pdfjs/')) {
    e.respondWith(caches.open(PDFJS).then(async c => (await c.match(req, { ignoreSearch: true })) || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  // Só o app; o protótipo e o resto do site seguem pela rede.
  if (rel === null || (rel !== '' && !APP.includes(rel))) return;
  e.respondWith(caches.match(rel === '' ? './' : rel, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
