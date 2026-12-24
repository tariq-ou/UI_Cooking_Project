/*
 * Lets the app open on a phone without the Mac. The browser runs this next to the pages.
 * scripts/add-offline.mjs puts a line above it with BUILD: the version, files and fonts of this build.
 *
 * Two rules keep it safe:
 * - An error from the Mac never removes anything that is saved.
 * - A new version is only used once all of it is saved.
 *
 * The recipes themselves are not here, but in src/app/services/saved-recipes.ts.
 */
const SITE = `site-${BUILD.version}`;
const FONTS = 'fonts';
const PHOTOS = 'photos';
let savingPhotos = Promise.resolve();

self.addEventListener('install', event => event.waitUntil(saveSite()));
self.addEventListener('activate', event => event.waitUntil(removeOldSites()));

self.addEventListener('message', event => {
  if (event.data?.useNow) self.skipWaiting();
  if (event.data?.photos) {
    // One at a time, or an older list could remove a photo that a newer one just saved.
    savingPhotos = savingPhotos.then(() => savePhotos(event.data.photos)).catch(() => {});
    event.waitUntil(savingPhotos);
  }
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.pathname.startsWith('/api/') || url.pathname.startsWith('/swagger')) return;

  if (request.mode === 'navigate') event.respondWith(saved(SITE, '/index.html', request));
  else if (BUILD.fonts.includes(url.href)) event.respondWith(saved(FONTS, url.href, request));
  else if (url.origin !== location.origin) return;
  else if (BUILD.files.includes(url.pathname)) event.respondWith(saved(SITE, url.pathname, request));
  else if (/^\/(images|rating)\//.test(url.pathname)) event.respondWith(saved(PHOTOS, url.pathname, request));
});

async function saved(cacheName, address, request) {
  const cache = await caches.open(cacheName);
  return await cache.match(address) ?? fetch(request);
}

/** Fails if any file is missing, and the browser then keeps using the version it has. */
async function saveSite() {
  const site = await caches.open(SITE);
  await site.addAll(BUILD.files.map(file => new Request(file, { cache: 'reload' })));

  // The app works without its own fonts, so don't fail because of them.
  const fonts = await caches.open(FONTS);
  await Promise.allSettled(BUILD.fonts.map(async font => await fonts.match(font) ?? fonts.add(font)));
}

async function removeOldSites() {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith('site-') && name !== SITE).map(name => caches.delete(name)));
  await self.clients.claim();
}

/** Saves the photos that are missing, then removes those that no recipe uses any more. */
async function savePhotos(addresses) {
  const photos = await caches.open(PHOTOS);
  for (const address of addresses) {
    if (await photos.match(address)) continue;
    try {
      const answer = await fetch(address);
      if (answer.ok && answer.headers.get('content-type')?.startsWith('image/')) await photos.put(address, answer);
    } catch {
      return; // The Mac can't be reached. The app asks again the next time it refreshes.
    }
  }
  for (const { url } of await photos.keys()) {
    if (!addresses.includes(new URL(url).pathname)) await photos.delete(url);
  }
}
