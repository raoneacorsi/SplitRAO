// 01. Versão e arquivos do cache
const CACHE_NAME = 'splitrao-v38.4';
const ASSETS = [
  './',
  './index.html',
  './conversor.html',
  './style.css',
  './app.js?v=38.4',
  './offline.js',
  './convites.js',
  './visitante.js',
  './diagnostico.js',
  './cambio.js',
  './pix.js',
  './pix-qr.js',
  './pix-qr-LICENSE.txt',
  './estatisticas.js',
  './categorias-learning.js',
  './i18n.js',
  './icons.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js',
  './categorias-keywords.js',
  './manifest.json'
];

// 02. Instalação e limpeza de versões antigas
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS).then(()=>Promise.allSettled([cache.add('./icon-192.png'),cache.add('./icon-512.png')])))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('splitrao-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// 03. Cache prioritário para app versionado e SDK fixo; rede prioritária nos demais recursos.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const fotoGoogle = event.request.destination === 'image' && url.protocol === 'https:' && /^(?:[a-z0-9-]+\.)?googleusercontent\.com$/.test(url.hostname);
  if (!fotoGoogle && url.origin !== location.origin && !(url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/10.12.2/'))) return;

  const versionado = url.origin === location.origin && url.pathname.endsWith("/app.js") && url.searchParams.get("v") === "38.4";
  const sdk = url.origin === "https://www.gstatic.com" && url.pathname.startsWith("/firebasejs/10.12.2/");
  if (versionado || sdk) {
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
    fetch(event.request)
      .then((response) => {
        if (response && (response.status === 200 || (fotoGoogle && response.type === 'opaque'))) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then(r=>r || Response.error()))
  );
});