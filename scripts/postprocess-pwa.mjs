import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../apps/mobile/dist');
const basePath = (process.env.EXPO_PUBLIC_BASE_PATH ?? '').replace(/\/+$/, '');

if (!fs.existsSync(distDir)) {
  console.error('[PWA] Diretório dist não encontrado:', distDir);
  process.exit(1);
}

// 1. Copia index.html para 404.html (fallback SPA para /room/join no GitHub Pages)
const indexHtmlPath = path.join(distDir, 'index.html');
const fallbackHtmlPath = path.join(distDir, '404.html');
if (fs.existsSync(indexHtmlPath)) {
  fs.copyFileSync(indexHtmlPath, fallbackHtmlPath);
}

// 2. Coleta todos os arquivos estáticos para pré-cache offline
const IGNORE_FILES = new Set(['sw.js', 'metadata.json', '404.html']);
const urls = [];

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (!IGNORE_FILES.has(entry.name)) {
      const rel = path.relative(distDir, full).replace(/\\/g, '/');
      urls.push(`${basePath}/${rel}`);
    }
  }
}

walk(distDir);
if (!urls.includes(`${basePath}/`)) {
  urls.unshift(`${basePath}/`);
}

// 3. Gera sw.js (Cache-First para assets estáticos, Network-First para navegação)
const cacheVersion = `naroda-pwa-${Date.now()}`;
const swContent = `/* Service Worker offline-first gerado automaticamente para o NaRoda-App */
const CACHE_NAME = '${cacheVersion}';
const PRECACHE_URLS = ${JSON.stringify(urls, null, 2)};
const INDEX_FALLBACK = '${basePath}/index.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('naroda-pwa-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.pathname.includes('/api/') || url.pathname.includes('/socket.io')) {
    return;
  }
  if (url.origin !== self.location.origin) {
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match(INDEX_FALLBACK)))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(INDEX_FALLBACK));
    })
  );
});
`;

fs.writeFileSync(path.join(distDir, 'sw.js'), swContent, 'utf8');
console.log(`[PWA] 404.html e sw.js gerados com ${urls.length} assets pré-cacheados (basePath="${basePath}").`);
