'use strict';

const scope = self.registration.scope;
const prefix = 'exetasis-' + scope + '-';
const legacyPrefix = 'eoppep-v2-' + scope + '-';
const cacheName = prefix + 'v5.0-preview';
const contentCacheName = prefix + 'question-parts-v5.0';
const legacyCaches = ['v4.1-11be33c596d23e', 'v4.0-804244124eb260'].map(version => prefix + version);
const packIds = new Set([
  'hvac', 'auto-electric', 'cooking', 'hotel', 'jewelry', 'logistics', 'metal', 'gas',
  'machinery', 'bakery', 'woodworking', 'electric-lifts'
]);
const shell = [
  'index.html', 'style.css', 'specialties.js', 'image-frames.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'
];
const urlFor = file => new URL(file, scope).href;
const shellUrls = new Set(shell.map(urlFor));
const artFile = id => id === 'hvac' ? 'hvac-cover.png' : `art/${id}.png`;
const artUrls = new Set([...packIds].map(id => urlFor(artFile(id))));
const legacyFile = id => id === 'hvac' ? 'questions.js' : `packs/${id}.js`;
const legacyPackUrls = new Set([...packIds].map(id => urlFor(legacyFile(id))));
const partsFor = id => Array.from({ length: 5 }, (_, i) => `packs/${id}-${i + 1}.js`);
const filesFor = id => [`packs/${id}.js`, ...partsFor(id)];

async function findLegacy(url) {
  for (const name of legacyCaches) {
    const saved = await caches.match(url, { cacheName: name });
    if (saved) return saved;
  }
}

async function fallbackPack(id, part) {
  const saved = await findLegacy(urlFor(legacyFile(id)));
  if (!saved || !part) return saved;
  // Rebuild a requested part from a previously downloaded v4.x bank when offline.
  const script = await saved.text();
  const prefix = id === 'hvac' ? 'const BANK=' : `globalThis.exetasisBanks[${JSON.stringify(id)}]=`;
  const start = script.indexOf(prefix);
  if (start < 0) return;
  const questions = JSON.parse(script.slice(start + prefix.length).trim().replace(/;$/, ''));
  const sizes = questions.map(question => question.imgs.reduce((total, image) => total + image.length, 0));
  const total = sizes.reduce((sum, size) => sum + size, 0);
  const images = [];
  let number = 1;
  let consumed = 0;
  for (const [index, question] of questions.entries()) {
    if (number === Number(part)) images.push(question.imgs);
    consumed += sizes[index];
    if (number < 5 && consumed * 5 >= total * number) number++;
    if (number > Number(part)) break;
  }
  const key = JSON.stringify(id + '-' + part);
  return new Response(
    `globalThis.exetasisImages ??= Object.create(null); globalThis.exetasisImages[${key}]=${JSON.stringify(images)};\n`,
    { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } }
  );
}

async function cacheFirst(cache, request, fallback) {
  const saved = await cache.match(request);
  if (saved) return saved;
  let response;
  try { response = await fetch(request); } catch {}
  if (response?.ok) {
    try { await cache.put(request, response.clone()); }
    catch { /* The response still works online if browser storage is full. */ }
    return response;
  }
  return (fallback && await fallback()) || response || Response.error();
}

async function packReady(id) {
  if (await findLegacy(urlFor(legacyFile(id)))) return true;
  const cache = await caches.open(contentCacheName);
  const assets = await Promise.all(filesFor(id).map(file => cache.match(urlFor(file))));
  return assets.every(Boolean);
}

async function downloadPack(id) {
  const packCache = await caches.open(contentCacheName);
  const appCache = await caches.open(cacheName);
  await Promise.all([
    ...filesFor(id).map(file => cacheFirst(packCache, urlFor(file))),
    cacheFirst(appCache, urlFor(artFile(id)))
  ]);
  return packReady(id);
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...shellUrls].map(url => new Request(url, { cache: 'reload' })))
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const keep = new Set([cacheName, contentCacheName, ...legacyCaches]);
    // v5.0 stored specialty art alongside its shell. Carry it into the new shell
    // so an already downloaded specialty can open with its illustration offline.
    for (const name of names.filter(name => name.startsWith(prefix + 'v5.0-'))) {
      const previous = await caches.open(name);
      const current = await caches.open(cacheName);
      for (const request of await previous.keys()) {
        if (!artUrls.has(request.url)) continue;
        const art = await previous.match(request);
        if (art) await current.put(request, art).catch(() => {});
      }
    }
    await Promise.all(names.filter(name => !keep.has(name) &&
      (name.startsWith(prefix) || name.startsWith(legacyPrefix))).map(name => caches.delete(name)));
    await Promise.all(names.filter(name => legacyCaches.includes(name)).map(async name => {
      const cache = await caches.open(name);
      const entries = await cache.keys();
      await Promise.all(entries.filter(request => !legacyPackUrls.has(request.url) && !artUrls.has(request.url))
        .map(request => cache.delete(request)));
    }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const file = request.url.slice(scope.length);
  const match = /^packs\/([a-z-]+?)(?:-([1-5]))?\.js$/.exec(file);
  if (match && packIds.has(match[1])) {
    event.respondWith(caches.open(contentCacheName).then(cache =>
      cacheFirst(cache, request, () => fallbackPack(match[1], match[2]))
    ));
    return;
  }
  const navigate = request.mode === 'navigate';
  const artwork = artUrls.has(request.url);
  if (!navigate && !artwork && !shellUrls.has(request.url)) return;
  event.respondWith(caches.open(cacheName).then(cache =>
    cacheFirst(cache, navigate ? urlFor('index.html') : request,
      artwork ? () => findLegacy(request.url) : null)
  ));
});

self.addEventListener('message', event => {
  const message = event.data;
  const port = event.ports[0];
  if (!port || !packIds.has(message?.id)) return;
  const task = message.type === 'PACK_STATUS' ? packReady : message.type === 'PACK_DOWNLOAD' ? downloadPack : null;
  if (task) event.waitUntil(task(message.id).then(
    ready => port.postMessage({ ready }),
    () => port.postMessage({ ready: false })
  ));
});
