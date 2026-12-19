// 01. Versão e arquivos do cache
const VERSION = 'v41.0';
const CACHE_NAME = `splitrao-recovery-${VERSION}-rev2`;
// A revisão do módulo evita reutilizar a URL antiga enquanto o worker anterior ainda controla a página.
const APP_ASSET = `./js/app.js?v=${VERSION}&rev=1`;
const ASSETS = [
  './',
  './index.html',
  './aviso-ponte.css',
  './conversor.html',
  './css/style.css',
  './css/ocean.css?rev=3',
  APP_ASSET,
  './js/environment.js',
  './js/firebase-session.js',
  './js/monetario.js',
  './js/offline.js?rev=2',
  './js/offline.js?rev=3',
  './js/offline.js?rev=6',
  './js/offline.js?rev=7',
  './js/finance-sync.js?rev=2',
  './js/finance-sync.js?rev=3',
  './js/finance-conflict.js?rev=3',
  './js/finance-conflict.js?rev=4',
  './js/convites.js?rev=4',
  './js/convites.js?rev=5',
  './js/convites.js?rev=6',
  './js/convites.js?rev=9',
  './js/group-photos.js',
  './js/content-safety.js',
  './js/visitante.js?rev=2',
  './js/diagnostico.js',
  './js/cambio.js',
  './js/pix.js',
  './js/pix-qr.js',
  './licenses/pix-qr-LICENSE.txt',
  './js/estatisticas.js',
  './js/estatisticas.js?rev=1',
  './js/categorias-learning.js?rev=2',
  './js/i18n.js',
  './js/i18n.js?rev=13',
  './js/i18n.js?rev=14',
  './js/i18n.js?rev=15',
  './js/i18n.js?rev=16',
  './js/i18n.js?rev=17',
  './js/i18n.js?rev=18',
  './js/i18n.js?rev=19',
  './js/i18n.js?rev=20',
  './js/i18n.js?rev=21',
  './js/i18n.js?rev=22',
  './js/i18n.js?rev=23',
  './js/i18n.js?rev=37',
  './js/ocean-display.js',
  './js/icons.js',
  './js/icons.js?rev=2',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js',
  './js/category-catalog.js?rev=2',
  './js/category-words.js',
  './js/splitwise-converter.js?rev=2',
  './manifest.json'
];
const assets = new Set([...ASSETS, './img/icon-192.png', './img/icon-512.png']
  .map(path => new URL(path, self.registration.scope).href));
const pages = new Set(['./', './index.html', './conversor.html']
  .map(path => new URL(path, self.registration.scope).href));
const languagePages = new Set(['pt', 'en', 'es'].map(path => new URL(path, self.registration.scope).href));

// 02. Instalação e limpeza de versões antigas
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' }))).then(()=>Promise.allSettled([cache.add('./img/icon-192.png'),cache.add('./img/icon-512.png')])))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('splitrao-recovery-') && k !== CACHE_NAME).map(k => caches.delete(k)));
    const cache = await caches.open(CACHE_NAME);
    const previous = await cache.keys();
    await Promise.all(previous.filter(request => !assets.has(request.url)).map(request => cache.delete(request)));
    await self.clients.claim();
  })());
});

// 03. Cache prioritário para o SDK fixo. A rede atualiza o app e os demais recursos.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const sdk = url.origin === "https://www.gstatic.com" && url.pathname.startsWith("/firebasejs/10.12.2/");
  const documentUrl = url.origin + url.pathname;
  if (event.request.mode === 'navigate' && languagePages.has(documentUrl)) {
    // A URL original fica no navegador. O documento offline vem da mesma base.
    event.respondWith(fetch(event.request).catch(() => caches.open(CACHE_NAME).then(cache =>
      cache.match(new URL('./', self.registration.scope).href)).then(response => response || Response.error())));
    return;
  }
  const cacheKey = event.request.mode === 'navigate' && pages.has(documentUrl) ? documentUrl : url.href;
  if (!sdk && !assets.has(cacheKey)) return;

  const app = url.origin === location.origin && url.pathname.endsWith('/js/app.js');
  if (sdk) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache => {
      const salvo = await cache.match(event.request);
      if (salvo) return salvo;
      const resposta = await fetch(event.request);
      if (resposta.ok) await cache.put(event.request, resposta.clone()).catch(() => {});
      return resposta;
    }));
    return;
  }
  event.respondWith(
    fetch(event.request, app ? { cache: 'no-cache' } : undefined)
      .then((response) => {
        if (response?.status === 200) {
          const clone = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, clone)).catch(() => {}));
        }
        return response;
      })
      .catch(() => caches.open(CACHE_NAME).then(cache => cache.match(cacheKey)).then(r=>r || Response.error()))
  );
});
