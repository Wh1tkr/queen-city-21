/* Queen City 21 chip artwork. One inlay and insert design follows each chip
   through the 2D table, wallet, dealer tray, movement and real 3D renderer.
   Artwork has no dependency on game state, random deals or loaded web fonts. */
(function () {
  'use strict';
  const DEN = [1, 5, 25, 100, 500, 1000];
  const COLORS = ['#ece8de', '#c62828', '#1f7a3a', '#191919', '#5b2a86', '#dfa225'];
  const TAU = Math.PI * 2;
  const faces = new Map(), edges = new Map(), sheets = new Map(), previews = new Map();
  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function keep(cache, key, create, limit) {
    if (cache.has(key)) { const v = cache.get(key); cache.delete(key); cache.set(key, v); return v; }
    const value = create(); cache.set(key, value);
    while (cache.size > limit) {
      const oldest = cache.keys().next().value, retired = cache.get(oldest);
      if (typeof retired === 'string' && retired.startsWith('blob:')) URL.revokeObjectURL(retired);
      cache.delete(oldest);
    }
    return value;
  }
  function imageURL(c) {
    // Large inline PNG values can exceed a browser's CSS custom-property limit.
    // A local object URL keeps CSS small; bounded cache eviction releases it.
    const data = atob(c.toDataURL('image/png').split(',')[1]);
    const bytes = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
  }
  function options(value, input = {}) {
    const d = DEN.includes(+value) ? +value : 1;
    return { value: d, color: /^#[0-9a-f]{6}$/i.test(input.color) ? input.color.toLowerCase() : COLORS[DEN.indexOf(d)],
      style: ['photo', 'ceramic', 'gilded', 'neon', 'obsidian', 'deco', 'pearl', 'grove', 'tide', 'ember', 'lodge', 'skyship', 'manor'].includes(input.style) ? input.style : 'photo',
      edge: ['classic', 'wide', 'fine', 'solid'].includes(input.edge) ? input.edge : 'classic', lighting: input.lighting !== false };
  }
  const keyOf = o => [o.value, o.color, o.style, o.edge, +o.lighting].join('|');
  function mix(a, b, f) {
    const rgb = s => s.slice(1).match(/../g).map(v => parseInt(v, 16));
    const x = rgb(a), y = rgb(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * f).toString(16).padStart(2, '0')).join('');
  }
  function luminance(c) { const a = c.slice(1).match(/../g).map(v => parseInt(v, 16) / 255); return a[0] * .2126 + a[1] * .7152 + a[2] * .0722; }
  function palette(o) {
    const dark = o.style === 'obsidian', neon = o.style === 'neon', gilt = o.style === 'gilded' || o.style === 'deco', pearl = o.style === 'pearl';
    const base = dark ? '#262c32' : neon ? mix(o.color, '#102028', .72) : pearl ? mix(o.color, '#f4efe6', .16) : o.color;
    const accent = dark || neon ? mix(o.color, '#f7faf4', .28) : gilt ? '#d9bf80' : pearl ? '#f7f1ea' : '#f1eddf';
    const secondary = o.value === 1 ? '#264c75' : o.value === 1000 ? '#704d30' : mix(o.color, '#f2d49c', .53);
    const paper = dark ? '#171e25' : neon ? '#142329' : o.style === 'ceramic' || pearl ? '#f6f3e9' : o.style === 'deco' ? '#16191d' : '#eee8d9';
    const ink = dark || neon ? '#f1f0e5' : o.style === 'deco' ? '#e8cf8c' : '#222c32';
    const world = WORLD[o.style];
    if (world) return world(o);
    return { base, accent, secondary, paper, ink, line: gilt ? '#b99a54' : dark ? '#8396a2' : neon ? accent : pearl ? mix(o.color, '#8a7f86', .45) : mix(o.color, '#172329', .52) };
  }
  // World collections: each 3D world's own chips. The clay keeps its
  // denomination colour; inserts, inlay and lettering follow the world.
  const WORLD = {
    // Everdawn Grove: clay over warm birch, a jade leaf wreath and brass lettering.
    grove: o => ({ base: mix(o.color, '#3c4a2c', .18), accent: '#e4d7a6', secondary: '#7fb58a', paper: '#e8d6b0', ink: '#2d3a26', line: '#8e7a45' }),
    // Ocean Observatory: sea-glass inlay, pale foam inserts and deep-water ink.
    tide: o => ({ base: mix(o.color, '#0f4656', .2), accent: '#d6f3ee', secondary: '#58b9c4', paper: '#dff1ee', ink: '#123c4a', line: '#4f9aa6' }),
    // Ember Citadel: basalt-dark clay, copper inserts and glowing fissures.
    ember: o => ({ base: mix(o.color, '#1b1214', .42), accent: '#e1a06a', secondary: '#ff7a2e', paper: '#231a1b', ink: '#ffd7ad', line: '#c4733e' }),
    // Christmas Lodge: cream inserts, pine green accents, holly and snow.
    lodge: o => ({ base: o.color, accent: '#f6efdc', secondary: '#2f6b45', paper: '#f7f1e1', ink: '#3b2a22', line: '#b2873f' }),
    // Skyship Deck: sun-warmed clay, brass inserts, a sky-blue chart paper and a compass rose.
    skyship: o => ({ base: mix(o.color, '#5a3a22', .12), accent: '#e8c98a', secondary: '#2d4f73', paper: '#efe3c8', ink: '#2a2f45', line: '#a77b3c' }),
    // Haunted Manor: smoke-darkened clay, bone inserts, tarnished gilt, a
    // candle flames beside the value.
    manor: o => ({ base: mix(o.color, '#1a1016', .34), accent: '#e6dcc6', secondary: '#6a1424', paper: '#ece3cf', ink: '#2a1418', line: '#a8844a' })
  };
  function leaf(x, a, r, len, w, color, tilt = 0) {
    x.save(); x.rotate(a); x.translate(r, 0); x.rotate(tilt); x.fillStyle = color; x.beginPath();
    x.moveTo(0, -len / 2); x.quadraticCurveTo(w, 0, 0, len / 2); x.quadraticCurveTo(-w, 0, 0, -len / 2); x.fill(); x.restore();
  }
  function worldInlay(x, o) {
    if (o.style === 'grove') {
      // Birch rings, with a leafy branch on each side clear of the lettering.
      for (let i = 0; i < 5; i++) circle(x, 40 + i * 24, null, '#a0845244', 1.4);
      for (const side of [0, Math.PI]) {
        x.save(); x.rotate(side); x.strokeStyle = '#7a6a3e'; x.lineWidth = 2;
        x.beginPath(); x.arc(0, 0, 134, -.62, .62); x.stroke();
        for (let i = -4; i <= 4; i++) {
          const a = i * .14, out = (i + 4) % 2;
          leaf(x, a, out ? 142 : 126, 28, 10, out ? '#4f8a5e' : '#79b07a', out ? .55 : -.55);
        }
        x.restore();
      }
    } else if (o.style === 'tide') {
      // Sea glass: a cool sheen, three wave lines and rising bubbles.
      x.save(); circle(x, 149); x.clip();
      const sheen = x.createLinearGradient(0, -150, 0, 150);
      sheen.addColorStop(0, '#bfeee955'); sheen.addColorStop(1, '#5fb6c444'); circle(x, 150, sheen);
      x.strokeStyle = '#4f9aa666'; x.lineWidth = 2;
      x.lineWidth = 2.6; x.strokeStyle = '#3f8b98aa';
      for (const y of [-96, 96, 114]) { x.beginPath(); for (let t = -150; t <= 150; t += 6) x.lineTo(t, y + Math.sin(t / 14) * 5); x.stroke(); }
      x.fillStyle = '#ffffff66';
      for (const [bx, by, br] of [[-96, -40, 6], [-108, -72, 4], [-88, -98, 3], [100, -30, 5], [112, -62, 3]]) { x.beginPath(); x.arc(bx, by, br, 0, TAU); x.fill(); }
      x.restore();
      circle(x, 143, null, '#9fd9d6', 1.8);
    } else if (o.style === 'ember') {
      // Basalt with molten cracks that glow from the rim toward the value.
      x.save(); circle(x, 149); x.clip();
      const glow = x.createRadialGradient(0, 0, 40, 0, 0, 150); glow.addColorStop(0, '#00000000'); glow.addColorStop(1, '#ff5a1a38'); circle(x, 150, glow);
      let n = 977 + o.value;
      const rand = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
      for (let i = 0; i < 9; i++) {
        let a = i * TAU / 9 + rand() * .3, r = 150;
        x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        while (r > 96) { r -= 10 + rand() * 9; a += (rand() - .5) * .22; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        x.strokeStyle = '#ff8a3c'; x.lineWidth = 2.2; x.shadowColor = '#ff5a1a'; x.shadowBlur = 8; x.stroke();
      }
      x.restore();
      circle(x, 143, null, '#c4733e', 1.6);
    } else if (o.style === 'lodge') {
      // Holly sprigs on each side, clear of the lettering, and four snowflakes.
      for (const side of [0, Math.PI]) {
        x.save(); x.rotate(side);
        leaf(x, -.2, 130, 30, 11, '#2f6b45'); leaf(x, .2, 130, 30, 11, '#3d8256'); leaf(x, 0, 140, 26, 10, '#285c3b');
        x.fillStyle = '#c0282d';
        for (const [bx, by] of [[122, 0], [129, 7], [129, -7]]) { x.beginPath(); x.arc(bx, by, 5, 0, TAU); x.fill(); }
        x.restore();
      }
      x.strokeStyle = '#7f9fb4'; x.lineWidth = 1.6;
      for (const a of [-.62, .62, Math.PI - .62, Math.PI + .62]) {
        x.save(); x.rotate(a); x.translate(104, 0);
        for (let k = 0; k < 3; k++) { x.rotate(TAU / 6); x.beginPath(); x.moveTo(-8, 0); x.lineTo(8, 0); x.stroke(); }
        x.restore();
      }
      circle(x, 143, null, '#b2873f', 1.4);
    } else if (o.style === 'manor') {
      // A gothic quatrefoil frame and two candle flames beside the value.
      x.save(); circle(x, 149); x.clip();
      const dusk = x.createRadialGradient(0, 0, 40, 0, 0, 150);
      dusk.addColorStop(0, '#6a142400'); dusk.addColorStop(1, '#6a142438'); circle(x, 150, dusk);
      x.strokeStyle = '#a8844a90'; x.lineWidth = 2.2;
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4; x.beginPath(); x.arc(Math.cos(a) * 34, Math.sin(a) * 34, 96, a - .9, a + .9); x.stroke(); }
      x.restore();
      for (const side of [-1, 1]) {
        x.save(); x.translate(side * 112, 40);
        x.fillStyle = '#e6dcc6'; x.fillRect(-5, -8, 10, 26);
        const f = x.createRadialGradient(0, -18, 0, 0, -18, 14); f.addColorStop(0, '#fff2c0'); f.addColorStop(.6, '#f0a640c0'); f.addColorStop(1, '#f0a64000');
        x.fillStyle = f; x.beginPath(); x.ellipse(0, -18, 7, 13, 0, 0, TAU); x.fill(); x.restore();
      }
      x.fillStyle = '#a8844a';
      for (let i = 0; i < 24; i++) { const a = i * TAU / 24; x.beginPath(); x.arc(Math.cos(a) * 143, Math.sin(a) * 143, 2.2, 0, TAU); x.fill(); }
      circle(x, 135, null, '#a8844a', 1.4);
    } else if (o.style === 'skyship') {
      // A navigator's compass rose behind the value, a riveted brass ring
      // and two small clouds either side, clear of the lettering.
      x.save(); circle(x, 149); x.clip();
      const sky = x.createLinearGradient(0, -150, 0, 150);
      sky.addColorStop(0, '#9cc3e033'); sky.addColorStop(1, '#f2b98a33'); circle(x, 150, sky);
      x.fillStyle = '#a77b3c40';
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? 92 : 138;
        x.save(); x.rotate(i * TAU / 8 - Math.PI / 2);
        x.beginPath(); x.moveTo(r, 0); x.lineTo(0, 13); x.lineTo(0, -13); x.closePath(); x.fill(); x.restore();
      }
      x.restore();
      x.fillStyle = '#b48a48';
      for (let i = 0; i < 24; i++) { const a = i * TAU / 24; x.beginPath(); x.arc(Math.cos(a) * 143, Math.sin(a) * 143, 2.6, 0, TAU); x.fill(); }
      x.fillStyle = '#ffffffb0';
      for (const side of [-1, 1]) {
        for (const [cx, cy, cr] of [[-14, 0, 11], [0, -6, 14], [14, 0, 10]]) { x.beginPath(); x.arc(side * 112 + cx, 58 + cy, cr, 0, TAU); x.fill(); }
      }
      circle(x, 135, null, '#a77b3c', 1.4);
    }
  }
  function segments(input = {}) {
    const o = options(input.value || 1, input), p = palette(o), out = [];
    if (o.edge === 'solid') return out;
    const count = o.edge === 'wide' ? 4 : o.edge === 'fine' ? 12 : 6;
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count;
      if (o.edge === 'classic') {
        out.push({ center: a - .115, width: .095, color: p.accent }, { center: a, width: .095, color: p.secondary }, { center: a + .115, width: .095, color: p.accent });
      } else if (o.edge === 'wide') {
        out.push({ center: a - .13, width: .23, color: p.accent }, { center: a + .13, width: .23, color: p.secondary });
      } else out.push({ center: a, width: .075, color: p.accent });
    }
    return out;
  }
  function circle(x, r, fill, stroke, width = 1) {
    x.beginPath(); x.arc(0, 0, r, 0, TAU); if (fill) { x.fillStyle = fill; x.fill(); }
    if (stroke) { x.strokeStyle = stroke; x.lineWidth = width; x.stroke(); }
  }
  function grain(x, size, seed, strength) {
    const tile = canvas(96), t = tile.getContext('2d'), pixels = t.createImageData(96, 96);
    let n = seed >>> 0;
    for (let i = 0; i < pixels.data.length; i += 4) {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      const v = n >>> 24; pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v > 127 ? 255 : 0;
      pixels.data[i + 3] = Math.abs(v - 127) * strength;
    }
    t.putImageData(pixels, 0, 0);
    // Grain is decoration. WebKit can refuse a pattern when canvas memory runs short
    // (seen on a busy iPhone simulator), and that must never stop the game starting.
    let pattern = null;
    try { pattern = x.createPattern(tile, 'repeat'); } catch (e) { pattern = null; }
    if (!pattern) return;
    x.fillStyle = pattern; x.fillRect(-size / 2, -size / 2, size, size);
  }
  function arcText(x, text, r, centre, spacing, bottom = false) {
    const a = centre - (text.length - 1) * spacing / 2;
    for (let i = 0; i < text.length; i++) {
      const theta = bottom ? centre + (text.length - 1) * spacing / 2 - i * spacing : a + i * spacing;
      x.save(); x.translate(Math.cos(theta) * r, Math.sin(theta) * r); x.rotate(theta + (bottom ? -Math.PI / 2 : Math.PI / 2));
      x.fillText(text[i], 0, 0); x.restore();
    }
  }
  function crown(x, y, color) {
    x.save(); x.translate(0, y); x.fillStyle = color; x.beginPath();
    x.moveTo(-24, 8); x.lineTo(-29, -13); x.lineTo(-13, -4); x.lineTo(0, -23); x.lineTo(13, -4); x.lineTo(29, -13); x.lineTo(24, 8); x.closePath(); x.fill();
    x.fillRect(-23, 12, 46, 4); x.restore();
  }
  function faceCanvas(value, input) {
    const o = options(value, input), key = keyOf(o);
    return keep(faces, key, () => {
      const c = canvas(512), x = c.getContext('2d'), p = palette(o), r = 256;
      x.translate(256, 256); x.save(); circle(x, r, p.base); x.clip();
      // Inserted clay reaches the actual edge; every side band uses these same angles.
      for (const s of segments(o)) {
        x.save(); x.rotate(s.center); x.fillStyle = s.color;
        x.fillRect(173, -Math.tan(s.width / 2) * r, 85, Math.tan(s.width / 2) * r * 2); x.restore();
      }
      grain(x, 512, 1781 + o.value, o.style === 'ceramic' || o.style === 'pearl' || o.style === 'tide' || o.style === 'lodge' || o.style === 'skyship' || o.style === 'manor' ? .055 : .13);
      x.restore();
      circle(x, 253, null, '#10182048', 2);
      circle(x, 248, null, '#fff7e932', 2);
      circle(x, 182, null, '#0d1c283b', 2.4);
      circle(x, 178, null, '#fffce03b', 1.2);
      // Small molded pips are a material detail, kept out of the clean denomination label.
      x.fillStyle = '#0d172023';
      for (let i = 0; i < 60; i++) { const a = i * TAU / 60; x.beginPath(); x.arc(Math.cos(a) * 195, Math.sin(a) * 195, 1.6, 0, TAU); x.fill(); }
      circle(x, 164, '#10161e3d'); circle(x, 160, p.paper, '#ffffff70', 1.6);
      x.save(); circle(x, 158); x.clip(); grain(x, 512, 7919 + o.value, .055); x.restore();
      circle(x, 150, null, p.line, o.style === 'gilded' ? 2.7 : 1.5);
      if (o.style === 'ceramic') circle(x, 143, null, mix(o.color, '#f6f2e8', .64), 2);
      if (o.style === 'deco') {
        // Art deco: a gold sunburst fan behind the value and stepped double rings.
        x.save(); circle(x, 149); x.clip();
        for (let i = 0; i < 36; i++) {
          x.save(); x.rotate(i * TAU / 36); x.fillStyle = i % 2 ? '#c9a44c2e' : '#e8cf8c1c';
          x.beginPath(); x.moveTo(0, 0); x.lineTo(150, -13); x.lineTo(150, 13); x.closePath(); x.fill(); x.restore();
        }
        x.restore();
        circle(x, 143, null, '#c9a44c', 1.4); circle(x, 137, null, '#c9a44c99', 1);
        x.fillStyle = '#d9bd74';
        for (let i = 0; i < 4; i++) {
          x.save(); x.rotate(i * TAU / 4 + TAU / 8); x.beginPath();
          x.moveTo(0, -205); x.lineTo(9, -192); x.lineTo(0, -179); x.lineTo(-9, -192); x.closePath(); x.fill(); x.restore();
        }
      }
      if (o.style === 'pearl') {
        // Mother of pearl: a soft iridescent inlay with growth rings.
        x.save(); circle(x, 149); x.clip();
        const sheen = x.createLinearGradient(-150, -150, 150, 150);
        sheen.addColorStop(0, '#f6d9e866'); sheen.addColorStop(.35, '#d7f0ee55'); sheen.addColorStop(.62, '#f3ecd466'); sheen.addColorStop(1, '#d9dcf466');
        circle(x, 150, sheen);
        for (let i = 0; i < 9; i++) circle(x, 30 + i * 14, null, i % 2 ? '#ffffff38' : '#b8a9c022', 1.2);
        x.restore();
        circle(x, 143, null, mix(o.color, '#f7f1ea', .55), 2.2);
      }
      worldInlay(x, o);
      if (o.style === 'neon') {
        x.strokeStyle = p.accent; x.lineWidth = 2;
        for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * TAU / 8); x.beginPath(); x.moveTo(202, -8); x.lineTo(217, -8); x.lineTo(226, 0); x.lineTo(234, 0); x.stroke(); x.restore(); }
      }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = p.ink;
      x.font = '600 20px Georgia, serif'; arcText(x, 'QUEEN CITY', 126, -Math.PI / 2, .139);
      x.font = '600 15px Arial, sans-serif'; arcText(x, 'TWENTY ONE', 126, Math.PI / 2, .12, true);
      crown(x, -55, p.line);
      const label = o.value === 1000 ? '1K' : String(o.value), size = label.length > 2 ? 116 : 140;
      x.fillStyle = p.ink; x.font = 'bold ' + size + 'px Georgia, serif'; x.fillText(label, 0, 35);
      if (o.lighting) {
        const light = x.createLinearGradient(-170, -230, 170, 240); light.addColorStop(0, '#ffffff20'); light.addColorStop(.45, '#ffffff00'); light.addColorStop(1, '#000b172c');
        circle(x, 255, light);
        x.beginPath(); x.arc(0, 0, 253, Math.PI * 1.03, Math.PI * 1.81); x.strokeStyle = '#fff9e68a'; x.lineWidth = 2.3; x.stroke();
      }
      return c;
    }, 18);
  }
  function edgeCanvas(value, input) {
    const o = options(value, input), key = keyOf(o);
    return keep(edges, key, () => {
      const c = canvas(1024, 128), x = c.getContext('2d', { willReadFrequently: true }), p = palette(o);
      x.fillStyle = p.base; x.fillRect(0, 0, 1024, 128);
      for (const s of segments(o)) for (let wrap = -1; wrap <= 1; wrap++) {
        x.fillStyle = s.color; x.fillRect((s.center / TAU + wrap - s.width / TAU / 2) * 1024, 0, s.width / TAU * 1024, 128);
      }
      x.save(); x.translate(512, 64); grain(x, 1024, 5227 + o.value, .1); x.restore();
      // Narrow mold seams and bevels, with no thick black separator painted on the side.
      x.fillStyle = '#08151c2a'; x.fillRect(0, 0, 1024, 4); x.fillRect(0, 124, 1024, 4);
      x.fillStyle = '#fff9e51f'; x.fillRect(0, 5, 1024, 3); x.fillRect(0, 118, 1024, 2);
      if (o.lighting) {
        const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#ffffff30'); g.addColorStop(.2, '#ffffff00'); g.addColorStop(.85, '#07131a20'); g.addColorStop(1, '#000a1445'); x.fillStyle = g; x.fillRect(0, 0, 1024, 128);
      }
      return c;
    }, 12);
  }
  function oneChip(x, value, o, cx, cy, diameter, ratio, thickness, rotation = 0) {
    const face = faceCanvas(value, o), side = edgeCanvas(value, o), rx = diameter / 2, ry = rx * ratio;
    // Unwrap the visible half-cylinder through perspective, so edge spots line up
    // with the face rather than turning into straight repeated CSS stripes.
    const width = Math.ceil(diameter), height = Math.ceil(2 * ry + thickness + 2);
    const band = canvas(width, height), bx = band.getContext('2d');
    const pixels = bx.createImageData(width, height), source = side.getContext('2d').getImageData(0, 0, 1024, 128).data;
    for (let col = 0; col < width; col++) {
      const dx = Math.min(1, Math.max(-1, (col + .5 - rx) / rx));
      const a = Math.acos(dx), front = ry + Math.sqrt(Math.max(0, 1 - dx * dx)) * ry;
      const u = Math.floor(((((a - rotation) / TAU) % 1 + 1) % 1) * 1024);
      for (let row = Math.max(0, Math.floor(front - 1)); row < Math.min(height, Math.ceil(front + thickness)); row++) {
        const v = Math.max(0, Math.min(127, Math.floor((row - front) / thickness * 128)));
        const from = (v * 1024 + u) * 4, to = (row * width + col) * 4;
        pixels.data[to] = source[from]; pixels.data[to + 1] = source[from + 1]; pixels.data[to + 2] = source[from + 2]; pixels.data[to + 3] = source[from + 3];
      }
    }
    bx.putImageData(pixels, 0, 0); x.drawImage(band, cx - rx, cy - ry);
    x.save(); x.translate(cx, cy); x.scale(1, ratio); x.rotate(rotation); x.drawImage(face, -rx, -rx, diameter, diameter); x.restore();
    x.beginPath(); x.ellipse(cx, cy + thickness, rx - .5, ry, 0, 0, Math.PI); x.strokeStyle = '#07141b50'; x.lineWidth = .65; x.stroke();
  }
  function spriteURL(look = {}) {
    const opt = value => options(value, { color: look.chipColors?.[value], style: look.chipStyle, edge: look.chipEdge, lighting: true });
    const key = DEN.map(d => keyOf(opt(d))).join(';');
    return keep(sheets, key, () => {
      const cell = 192, c = canvas(cell * 6, cell * 7), x = c.getContext('2d');
      for (let col = 0; col < DEN.length; col++) {
        const d = DEN[col], o = opt(d);
        // Composite each physical chip once. Stacking reuses a small tile,
        // instead of unwrapping the same half-cylinder for every layer.
        const walletTile = canvas(cell), singleTile = canvas(cell);
        oneChip(walletTile.getContext('2d'), d, o, 96, 96, 177, .67, 177 * .075);
        oneChip(singleTile.getContext('2d'), d, o, 96, 96, 184, .89, 184 * .075);
        for (let row = 0; row < 6; row++) {
          x.save(); x.translate(col * cell, row * cell); x.beginPath(); x.rect(0, 0, cell, cell); x.clip();
          const count = row < 5 ? row + 1 : 1, diameter = row === 5 ? 184 : 177, ratio = row === 5 ? .89 : .67, thickness = diameter * .075;
          const bottom = row === 5 ? 184 : 186, cy = bottom - diameter / 2 * ratio - thickness;
          for (let k = 0; k < count; k++) x.drawImage(row === 5 ? singleTile : walletTile, k ? Math.sin(k * 1.9) * .8 : 0, cy - 96 - k * (thickness - .8));
          x.restore();
        }
        // Keep the inventory clip contract: the last chip starts at 76%,
        // and each additional chip exposes another 1.88% of this cell.
        x.save(); x.translate(col * cell, 6 * cell); x.beginPath(); x.rect(0, 0, cell, cell); x.clip();
        const side = edgeCanvas(d, o), pitch = cell * .0188, front = cell * .76;
        for (let k = 39; k >= 0; k--) {
          const y = front - k * pitch;
          x.drawImage(side, 0, 0, 512, 128, 7, y, 178, pitch + .3);
          const gl = x.createLinearGradient(7, y, 185, y); gl.addColorStop(0, '#02101b4d'); gl.addColorStop(.3, '#fff6dd18'); gl.addColorStop(1, '#02101b55'); x.fillStyle = gl; x.fillRect(7, y, 178, pitch);
          x.fillStyle = '#08101848'; x.fillRect(7, y + pitch - .5, 178, .5);
        }
        // The front inlay makes a short roll still read as a physical chip.
        x.drawImage(faceCanvas(d, o), 7, front + pitch - 1, 178, 39);
        x.restore();
      }
      return imageURL(c);
    }, 2);
  }
  function faceURL(value, input) {
    const o = options(value, input), key = keyOf(o);
    return keep(previews, key, () => imageURL(faceCanvas(value, o)), 12);
  }
  let lastLook = '';
  function apply(elements, look = {}) {
    const k = [look.chipStyle, look.chipEdge, ...DEN.map(d => look.chipColors?.[d] || COLORS[DEN.indexOf(d)])].join('|');
    // Color sliders do not retain unbounded canvases or object URLs. Both the table
    // and the independent Maker container receive the same current artwork.
    for (const el of elements.filter(Boolean)) {
      if (el.dataset.chipArtKey === k) continue;
      el.style.setProperty('--qc-chip-sheet', 'url("' + spriteURL(look) + '")');
      for (const d of DEN) el.style.setProperty('--qc-face-' + d, 'url("' + faceURL(d, { color: look.chipColors?.[d], style: look.chipStyle, edge: look.chipEdge }) + '")');
      el.dataset.chipArtKey = k; el.dataset.chipArt = '1';
    }
    lastLook = k;
  }
  window.QCChipArt = Object.freeze({ faceCanvas, edgeCanvas, spriteURL, faceURL, segments, apply,
    cacheInfo: () => ({ faces: faces.size, edges: edges.size, sheets: sheets.size, previews: previews.size, look: lastLook }) });
})();
