'use strict';

const scope = self.registration.scope;
const prefix = 'exetasis-' + scope + '-';
const legacyPrefix = 'eoppep-v2-' + scope + '-';
const cacheName = prefix + 'v5.4-07b9ec2041db0f';
const contentCacheName = prefix + 'question-parts-v5.0';
const legacyCaches = ['v4.1-11be33c596d23e', 'v4.0-804244124eb260'].map(version => prefix + version);
const packIds = new Set([
  'hvac', 'auto-electric', 'cooking', 'hotel', 'jewelry', 'logistics', 'metal', 'gas',
  'machinery', 'bakery', 'woodworking', 'electric-lifts'
]);
const shell = [
  'index.html', 'style.css', 'specialties.js', 'image-frames.js', 'question-data.js', 'cover-motion.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'
];
const urlFor = file => new URL(file, scope).href;
const shellUrls = new Set(shell.map(urlFor));
const extraPages = new Map([
  ['teacher.html', ['teacher.js']],
  ['arcade.html', []]
]);
const extraUrls = new Set([...extraPages].flatMap(([page, scripts]) => [page, ...scripts]).map(urlFor));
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
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const reload = url => new Request(url, { cache: 'reload' });
    await cache.addAll([...shellUrls].map(reload));
    // Refresh optional pages that were available offline in the previous release.
    await Promise.all([...extraPages].map(async ([page, scripts]) => {
      if (await caches.match(urlFor(page))) {
        await cache.addAll([page, ...scripts].map(urlFor).map(reload)).catch(() => {});
      }
    }));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const keep = new Set([cacheName, contentCacheName, ...legacyCaches]);
    // Earlier releases stored specialty art alongside the app. Carry it into the new shell
    // so an already downloaded specialty can open with its illustration offline.
    for (const name of names.filter(name => /^v5\.[0-3]-/.test(name.slice(prefix.length)) && name.startsWith(prefix))) {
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
  const url = new URL(request.url);
  const file = url.pathname.slice(new URL(scope).pathname.length);
  const match = /^packs\/([a-z-]+?)(?:-([1-5]))?\.js$/.exec(file);
  if (match && packIds.has(match[1])) {
    event.respondWith(caches.open(contentCacheName).then(cache =>
      cacheFirst(cache, request, () => fallbackPack(match[1], match[2]))
    ));
    return;
  }
  const navigate = request.mode === 'navigate';
  const artwork = artUrls.has(request.url);
  const page = file === '' ? 'index.html' : file;
  if (navigate && page !== 'index.html' && !extraPages.has(page)) return;
  if (!navigate && !artwork && !shellUrls.has(request.url) && !extraUrls.has(request.url)) return;
  event.respondWith(caches.open(cacheName).then(cache =>
    cacheFirst(cache, navigate ? urlFor(page) : request,
      artwork ? () => findLegacy(request.url) : null)
  ));
});

self.addEventListener('message', event => {
  const message = event.data;
  if (message?.type === 'CACHE_PAGE' && extraPages.has(message.page) && event.source?.url.startsWith(scope)) {
    const files = [message.page, ...extraPages.get(message.page)];
    event.waitUntil(caches.open(cacheName).then(cache =>
      Promise.all(files.map(file => cacheFirst(cache, urlFor(file))))));
    return;
  }
  const port = event.ports[0];
  if (!port || !packIds.has(message?.id)) return;
  const task = message.type === 'PACK_STATUS' ? packReady : message.type === 'PACK_DOWNLOAD' ? downloadPack : null;
  if (task) event.waitUntil(task(message.id).then(
    ready => port.postMessage({ ready }),
    () => port.postMessage({ ready: false })
  ));
});
