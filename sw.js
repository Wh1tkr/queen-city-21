/* Queen City 21 offline helper.
   The game page always comes from the network when there is one, so a new version shows up right away;
   the cached copy is only used offline. Code follows the same policy so it stays in step with the page.
   Pictures, sounds and fonts come from the cache at once and are
   refreshed in the background. Requests to the table service and other sites are left alone. */
const CACHE = 'qc21-shell-v25-manor';
const CORE = ['./', 'chip-art.js', 'session-guard.js', 'journey.js', 'daily.js', 'club.js', 'journey-ui.js', 'journey-ui.css', 'casino-room.js', 'skyship-deck.js', 'haunted-manor.js', 'table-scene.js', 'table-scene.css', 'table-2d.css', 'vendor/three.module.min.js', 'vendor/qc21-post.js', 'vendor/qc21-trees.js'];
const SHELL = [
  'snd/jessica-reactions-v1.mp3', 'snd/roger-reactions-v1.mp3', 'snd/jessica-jokes-v1.mp3', 'snd/roger-jokes-v1.mp3', 'snd/floor-v1.mp3', 'snd/skyship-wind-v1.mp3', 'snd/manor-storm-v1.mp3', 'snd/manor-thunder-v1.mp3',
  'img/worlds/casino.png', 'img/worlds/orbital.png', 'img/worlds/grove.png',
  'img/worlds/abyss.png', 'img/worlds/volcanic.png', 'img/worlds/christmas.png', 'img/worlds/skyship.png',
  'img/worlds/casino-exterior-v3.webp', 'img/worlds/casino-back-bar-v1.webp',
  'img/worlds/grove-front.webp', 'img/worlds/abyss-front.webp', 'img/worlds/volcanic-front.webp', 'img/worlds/skyship-front.webp',
  'img/worlds/grove-hd.webp', 'img/worlds/abyss-hd.webp', 'img/worlds/volcanic-hd.webp', 'img/worlds/skyship-hd.webp',
  'img/worlds/casino-preview.webp', 'img/worlds/orbital-preview.webp', 'img/worlds/grove-preview.webp',
  'img/worlds/abyss-preview.webp', 'img/worlds/volcanic-preview.webp', 'img/worlds/christmas-preview.webp', 'img/worlds/skyship-preview.webp', 'img/worlds/manor-preview.webp',
  'img/worlds/manor-garden.webp', 'img/worlds/manor-eyes.webp', 'img/worlds/manor-portrait-lady.webp', 'img/worlds/manor-portrait-gentleman.webp', 'img/worlds/manor-portrait-child.webp', 'img/worlds/manor-ghost-lady.webp', 'img/worlds/manor-ghost-child.webp', 'img/worlds/manor-ghost-butler.webp', 'img/worlds/manor-ghost-wraith.webp', 'img/worlds/manor-ghost-face.webp',
  'img/materials/wooden_floor_01_diff_1k.jpg', 'img/materials/wooden_floor_01_nor_gl_1k.jpg', 'img/materials/wooden_floor_01_rough_1k.jpg',
  'img/materials/stone_wall_diff_1k.jpg', 'img/materials/stone_wall_nor_gl_1k.jpg', 'img/materials/stone_wall_rough_1k.jpg',
  'img/materials/dark_wood_diff_1k.jpg', 'img/materials/dark_wood_nor_gl_1k.jpg', 'img/materials/dark_wood_rough_1k.jpg',
  'img/materials/marble_01_diff_1k.jpg', 'img/materials/marble_01_nor_gl_1k.jpg', 'img/materials/marble_01_rough_1k.jpg',
  'img/materials/brown_mud_leaves_01_diff_1k.webp', 'img/materials/brown_mud_leaves_01_nor_gl_1k.webp', 'img/materials/brown_mud_leaves_01_rough_1k.webp',
  'img/materials/rock_ground_diff_1k.webp', 'img/materials/rock_ground_nor_gl_1k.webp', 'img/materials/rock_ground_rough_1k.webp',
  'img/materials/bark_brown_02_diff_1k.webp', 'img/materials/bark_brown_02_nor_gl_1k.webp', 'img/materials/bark_brown_02_rough_1k.webp',
  'img/materials/wood_planks_diff_1k.webp', 'img/materials/wood_planks_nor_gl_1k.webp', 'img/materials/wood_planks_rough_1k.webp',
  'img/materials/table/caban_grey_1k.webp', 'img/materials/table/caban_nor_gl_1k.webp', 'img/materials/table/leather_white_grey_1k.webp', 'img/materials/table/leather_white_nor_gl_1k.webp', 'img/materials/table/leather_white_rough_512.webp', 'img/materials/table/rough_linen_grey_512.webp', 'img/materials/table/rough_linen_nor_gl_1k.webp', 'img/materials/table/scuba_suede_grey_512.webp', 'img/materials/table/scuba_suede_nor_gl_1k.webp', 'img/materials/table/velour_velvet_grey_512.webp', 'img/materials/table/velour_velvet_nor_gl_1k.webp', 'img/materials/table/wood_table_001_nor_gl_1k.webp', 'img/materials/table/wood_table_001_rough_512.webp', 'img/materials/table/wood_table_001_tint_1k.webp',
  'manifest.json', 'favicon-32.png', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
  'fonts/inter-latin.woff2', 'fonts/cinzel-latin.woff2',
  'cards/court-engraving.webp', 'cards/linen-stock.webp', 'cards/linen-back-classic.webp',
  'img/baize.webp', 'img/felt-n.webp', 'img/wood-n.webp', 'img/shoe.webp', 'img/discard.webp', 'img/rack.webp', 'img/terrace-wide.webp', 'img/terrace-tall.webp',
  'img/c1.webp', 'img/c5.webp', 'img/c25.webp', 'img/c100.webp', 'img/c500.webp', 'img/c1000.webp', 'img/chip-inlays.webp', 'img/badge.webp', 'img/studio-scenes.webp',
  'cards/linen-back-bridge.webp', 'cards/linen-back-blue.webp', 'cards/linen-back-black.webp', 'cards/linen-back-green.webp',
  'cards/worn-back.webp', 'cards/worn-face.webp', 'cards/gold-back.webp', 'cards/modern-back.webp',
  'img/train/lesson1.webp', 'img/train/lesson2.webp', 'img/train/lesson3.webp', 'img/train/lesson4.webp', 'img/train/lesson5.webp', 'img/train/lesson6.webp',
  'cards/back-riverboat.webp', 'cards/back-peacock.webp', 'cards/back-celestial.webp', 'cards/back-botanical.webp', 'cards/back-koi.webp', 'cards/back-glass.webp', 'img/club/dealer-emerald.webp', 'img/club/dealer-tuxedo.webp', 'img/club/dealer-riverboat.webp', 'img/club/dealer-evening.webp'
];

self.addEventListener('install', e => {
  // Install a complete game shell; decorative assets are best effort.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'reload'})))
    .then(() => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('qc21-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const scope = () => new URL(self.registration.scope);
const isGame = url => url.pathname === scope().pathname || url.pathname === scope().pathname + 'index.html';
// Icons and the manifest are linked as name?v=2; the version only defeats old browser caches, so store them by plain name.
const assetKey = url => [...url.searchParams.keys()].every(k => k === 'v') ? url.origin + url.pathname : null;

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(scope().pathname)) return;
  if (req.mode === 'navigate' || isGame(url)) {
    // The update check asks for the page with ?v=…; let it go straight to the network.
    if (req.mode !== 'navigate' && url.search) return;
    const game = isGame(url);
    e.respondWith(fetch(req).then(res => {
      if (game && res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then(c => c.put('./', copy)));
      }
      return res;
    }).catch(() => (game ? caches.match('./') : caches.match(req)).then(hit => hit || Response.error())));
    return;
  }
  // Video is streamed with range requests, which a cached whole response
  // cannot answer in Safari; the bar clip simply waits for a connection.
  if (/\.mp4$/.test(url.pathname)) return;
  const key = assetKey(url);
  if (!key) return;
  if (/\.(?:m?js|css)$/.test(url.pathname)) {
    e.respondWith(caches.open(CACHE).then(c => fetch(req, {cache: 'no-cache'}).then(res => {
      if (res.ok) e.waitUntil(c.put(key, res.clone()));
      return res;
    }).catch(() => c.match(key).then(hit => hit || Response.error()))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key);
    const fresh = fetch(req).then(async res => {
      if (res.ok && res.status === 200) await c.put(key, res.clone());
      return res;
    });
    if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
    return fresh;
  }));
});
