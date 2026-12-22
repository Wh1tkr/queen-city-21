/* Queen City 21 offline helper.
   The game opens from its saved copy at once, and that copy is brought up to date in the background. A new version is
   saved completely before it replaces the old page, so a page never meets another version's code. Only the page, its
   code, the typefaces and the home picture are saved up front; a world's pictures and sounds are saved the first time
   they are used, so nobody downloads eight worlds to play in one.
   The page itself names its code, as file?v=<first 16 digits of its SHA-256> (scripts/stamp_build.py writes them), so
   this file needs no list to maintain and no new name for each release. Keep CACHE as it is: another name would make
   every player download the game again. Requests to the table service and other sites are left alone. */
const CACHE = 'qc21-shell-v25-manor';
const ALWAYS = ['fonts/inter-latin.woff2', 'fonts/cinzel-latin.woff2', 'img/terrace-tall.webp', 'manifest.json'];
// Files earlier versions saved and no version uses any more.
const RETIRED = /\/img\/materials\/[a-z0-9_]+\.jpg$/;

const scope = () => new URL(self.registration.scope);
const home = () => scope().href;
const isGame = url => url.pathname === scope().pathname || url.pathname === scope().pathname + 'index.html';
const isCode = url => /\.(?:m?js|css)$/.test(url.pathname);
const version = url => (/^\?v=([0-9a-f]{16})$/.exec(url.search) || [])[1];
// Icons and the manifest are linked as name?v=2; the version only defeats old browser caches, so store them by plain name.
const assetKey = url => [...url.searchParams.keys()].every(k => k === 'v') ? url.origin + url.pathname : null;
const buildOf = html => (html.match(/const BUILD='([^']+)'/) || [])[1];
const codeOf = html => new Set([...html.matchAll(/"(?:\.\/)?([a-z0-9/._-]+\.(?:js|css)\?v=[0-9a-f]{16})"/g)].map(m => new URL(m[1], home()).href));
const dated = res => Date.parse(res && res.headers.get('date') || '');

// The address of a code file says what must be in it. A copy that does not match, such as an older one still held by a
// server while a release goes out, is never saved.
async function matches(res, wanted) {
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()));
  return [...sum.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('') === wanted;
}
async function fetchCode(href) {
  for (const cache of ['default', 'reload']) {
    const res = await fetch(href, {cache});
    if (res.status === 200 && await matches(res, version(new URL(href)))) return res;
  }
  throw Error('Not the expected version: ' + href);
}

let refreshing = null;
function refresh() {
  return refreshing = refreshing || update().finally(() => { refreshing = null; });
}
async function update() {
  const cache = await caches.open(CACHE);
  const res = await fetch(home(), {cache: 'no-cache'});
  const html = res.status === 200 ? await res.clone().text() : '';
  const build = buildOf(html);
  if (!build) throw Error('No game page');
  const saved = await cache.match(home());
  const before = saved ? await saved.text() : '';
  const code = codeOf(html);
  await Promise.all([...code].map(async href => {
    if (!await cache.match(href)) await cache.put(href, await fetchCode(href));
  }));
  await Promise.all(ALWAYS.map(async name => {
    const href = new URL(name, home()).href;
    if (!await cache.match(href)) await cache.add(href).catch(() => {});
  }));
  // Everything the new page needs is here; only now does it take over.
  if (build !== buildOf(before)) await cache.put(home(), res);
  // A tab still running the previous version may ask for its code once more, so keep one version back.
  const keep = new Set([...code, ...codeOf(before)]);
  for (const req of await cache.keys()) {
    const url = new URL(req.url);
    if (RETIRED.test(url.pathname) || isCode(url) && !keep.has(url.href)) await cache.delete(req);
  }
}

// Pictures and sounds that arrived before this helper took charge.
async function keepFiles(urls) {
  const cache = await caches.open(CACHE);
  for (const href of urls) {
    const url = new URL(href, home());
    if (url.origin !== location.origin || !url.pathname.startsWith(scope().pathname) || isGame(url) || isCode(url) || /\.mp4$/.test(url.pathname)) continue;
    const key = assetKey(url);
    if (!key || await cache.match(key)) continue;
    const res = await fetch(url.href, {cache: 'force-cache'}).catch(() => null);
    if (res && res.status === 200) await cache.put(key, res);
  }
}

self.addEventListener('install', e => e.waitUntil(refresh().then(() => self.skipWaiting())));

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('qc21-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  const {type, urls} = e.data || {};
  if (type === 'keep') e.waitUntil(keepFiles(urls));
  // The page found a newer version: save it, then answer so the page can reload into it.
  if (type === 'refresh') e.waitUntil(refresh().catch(() => {}).then(() => e.ports[0].postMessage('done')));
});

async function openGame(e, url) {
  const cache = await caches.open(CACHE), saved = await cache.match(home());
  const updated = refresh().catch(() => {});
  e.waitUntil(updated);
  // The updater reloads as ?u=… when a plain reload still brought the old version, and an invitation (?join=…) should
  // meet the host's version, so those ask the network first.
  if (saved && !url.searchParams.has('u') && !url.searchParams.has('join')) return saved;
  return fetch(e.request).catch(() => saved || Response.error());
}
async function openCode(e, url) {
  const cache = await caches.open(CACHE);
  if (version(url)) {
    const saved = await cache.match(url.href);
    if (saved) return saved;
    const res = await fetch(e.request);
    if (res.status === 200) { const copy = res.clone(); e.waitUntil(matches(copy, version(url)).then(ok => ok && cache.put(url.href, copy)).catch(() => {})); }
    return res;
  }
  // Without a version in the address (a browser without import maps) the network decides, then the saved page's version.
  return fetch(e.request, {cache: 'no-cache'}).catch(async () => {
    const page = await cache.match(home());
    const same = [...codeOf(page ? await page.text() : '')].find(href => new URL(href).pathname === url.pathname);
    return same && await cache.match(same) || Response.error();
  });
}
async function openAsset(e, key) {
  const cache = await caches.open(CACHE), saved = await cache.match(key);
  if (saved) {
    // Files only change with a release, so look again only at those saved before this version of the game.
    e.waitUntil((async () => {
      if (dated(saved) >= dated(await cache.match(home()))) return;
      const res = await fetch(key, {cache: 'no-cache'});
      if (res.status === 200) await cache.put(key, res);
    })().catch(() => {}));
    return saved;
  }
  const res = await fetch(e.request);
  if (res.status === 200) e.waitUntil(cache.put(key, res.clone()));
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(scope().pathname)) return;
  if (isGame(url)) {
    // The update check asks for the page with ?v=…; let it go straight to the network.
    if (req.mode === 'navigate') e.respondWith(openGame(e, url));
    return;
  }
  // Video is streamed with range requests, which a cached whole response
  // cannot answer in Safari; the bar clip simply waits for a connection.
  if (req.mode === 'navigate' || /\.mp4$/.test(url.pathname)) return;
  if (isCode(url)) return e.respondWith(openCode(e, url));
  const key = assetKey(url);
  if (key) e.respondWith(openAsset(e, key));
});
