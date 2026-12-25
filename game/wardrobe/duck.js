/* Малює качку гравця (кольори + вбрання) у <canvas>. Спільне для гардеробу, сторінки ігор і рейтингів.
   UADuck.canvas(look, px) → Promise<HTMLCanvasElement>
   look = {c:{body,eyes,beak,cheeks,feet}, w:{outfit,neck,glasses,hat,accessory,costume}} */
(function () {
  const ROOT = '/game/wardrobe/';
  const ORDER = ['outfit', 'neck', 'glasses', 'hat', 'accessory', 'costume', 'pet'];
  const PARTS = [[1, 'body', '#fecb03'], [5, 'eyes', '#1e0f07'], [2, 'beak', '#fd8103'], [3, 'cheeks', '#fe891e'], [4, 'feet', '#fd7a04']];
  const img = {}, data = {}, reg = {}, cache = {};
  let MAN = null;
  const load = src => img[src] || (img[src] = new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; }));
  const man = () => MAN || (MAN = fetch(ROOT + 'items.json?v=4').then(r => r.json()));
  const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2; let h = 0, s = 0; if (M !== m) { const d = M - m; s = l > .5 ? d / (2 - M - m) : d / (M + m); h = M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
  function hsl2rgb(h, s, l) { if (!s) return [l * 255, l * 255, l * 255]; const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = t => { t < 0 && (t += 1); t > 1 && (t -= 1); return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255]; }
  async function baseData(name) {
    if (data[name]) return;
    const [a, b] = await Promise.all([load(ROOT + name + '.webp'), load(ROOT + name + '-regions.png')]);
    const c = document.createElement('canvas'); c.width = a.width; c.height = a.height; const x = c.getContext('2d');
    x.drawImage(a, 0, 0); data[name] = x.getImageData(0, 0, c.width, c.height);
    x.clearRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
    const r = new Uint8Array(c.width * c.height); for (let i = 0; i < r.length; i++) r[i] = Math.round(d[i * 4] / 40); reg[name] = r;
  }
  // перефарбована база — повного розміру
  async function paintBase(cv, look) {
    const w = (look && look.w) || {}, col = (look && look.c) || {};
    const name = (w.hat || w.costume) ? 'base-nocrest' : 'base'; await baseData(name);
    const src = data[name], r = reg[name]; cv.width = src.width; cv.height = src.height;
    const x = cv.getContext('2d'), out = x.createImageData(src.width, src.height), s = src.data, o = out.data, map = {};
    PARTS.forEach(([k, key, def]) => { const t = col[key]; if (t && t.toLowerCase() !== def) { const [, rs, rl] = rgb2hsl(...hex2rgb(def)), [th, ts, tl] = rgb2hsl(...hex2rgb(t)); map[k] = { rs, rl, th, ts, tl }; } });
    for (let i = 0, p = 0; i < r.length; i++, p += 4) {
      const m = map[r[i]]; if (!m) { o[p] = s[p]; o[p + 1] = s[p + 1]; o[p + 2] = s[p + 2]; o[p + 3] = s[p + 3]; continue; }
      const [, ps, pl] = rgb2hsl(s[p], s[p + 1], s[p + 2]);
      const L = Math.max(0, Math.min(1, pl + (m.tl - m.rl) * (m.rl < .15 ? 1 : 1 - Math.abs(pl - m.rl)))), S = Math.min(1, m.ts * (m.rs ? ps / m.rs : 1));
      const c = hsl2rgb(m.th, S, L); o[p] = c[0]; o[p + 1] = c[1]; o[p + 2] = c[2]; o[p + 3] = s[p + 3];
    }
    x.putImageData(out, 0, 0);
  }
  async function layersOf(look) {
    const M = await man(), w = (look && look.w) || {}, out = [];
    for (const cat of ORDER) { const id = w[cat]; if (!id) continue; const it = M.items.find(i => i.cat === cat && i.id === id); if (it) out.push(it); }
    return out;
  }
  // готова картинка (база + шари), обрізана до качки і речей, у квадраті px×px
  async function canvas(look, px) {
    const key = JSON.stringify(look || {}) + '|' + px;
    if (cache[key]) return clone(await cache[key]);
    cache[key] = (async () => {
      const M = await man(), full = document.createElement('canvas'); await paintBase(full, look);
      const x = full.getContext('2d');
      for (const it of await layersOf(look)) x.drawImage(await load(ROOT + 'items/' + it.cat + '/' + it.id + '.webp'), it.x, it.y, it.w, it.h);
      // рамка: від верху речей/чубчика до лапок
      const d = x.getImageData(0, 0, full.width, full.height).data; let top = full.height, bot = 0, l = full.width, r = 0;
      for (let y = 0; y < full.height; y += 2) for (let xx = 0; xx < full.width; xx += 2) if (d[(y * full.width + xx) * 4 + 3] > 40) { if (y < top) top = y; if (y > bot) bot = y; if (xx < l) l = xx; if (xx > r) r = xx; }
      const side = Math.max(bot - top, r - l) + 12, cx = (l + r) / 2, cy = (top + bot) / 2;
      const c = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1); c.width = c.height = Math.round(px * dpr);
      c.getContext('2d').drawImage(full, cx - side / 2, cy - side / 2, side, side, 0, 0, c.width, c.height);
      return c;
    })();
    return clone(await cache[key]);
  }
  function clone(c) { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.getContext('2d').drawImage(c, 0, 0); return n; }
  window.UADuck = { canvas, paintBase, layersOf, manifest: man, ROOT, ORDER, PARTS };
})();
