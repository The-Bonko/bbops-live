// Growing blocks behind the home: flat pastel squares and rectangles, white and light grey among them, follow the pointer
// as a line, close together, with now and then a small one beside it. Along the line their size swells and shrinks like a
// slow sine with a little noise in it, and their colours walk gradually through the palette, so neighbours sit close.
// They stand straight: each stretches wide or tall with a sine's pace while it is sharp, now and then far, with a thin
// line round it, its own colour a little darker; then it sinks into a soft layer below where it bleeds, and stays a long time.
// Plain 2D canvas: the sharp ones at screen size, the soft layer at a quarter.
// window.GrowingBlocks = { stroke(x0, y0, x1, y1, radius, rgb), frame(paper), clear(), canvas }.
{
const cv = BgKit.canvas('blocks'), g = cv.getContext('2d', { alpha: false });
const soft = document.createElement('canvas'), s = soft.getContext('2d'), tmp = document.createElement('canvas'), q = tmp.getContext('2d');
const DPR = Math.min(devicePixelRatio || 1, 1.5), SOFT = 1 / 4, GROW = 1.4, SHARP = 3.2, FADE = 1.2, GAP = 10;
// a colour softened toward white by k
const mixw = (c, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) + (255 - parseInt(c.slice(i, i + 2), 16)) * k).toString(16).padStart(2, '0')).join('');
let from = null, ratio = 0, run = 0, hue = Math.random() * 8, W = 0, H = 0, sw = 0, sh = 0, t = 0, acc = 0, count = 0, frameNo = 0, blocks = [];
// a quick 1D noise along the row of blocks, so each size differs a little from the last
const seed = Math.random() * 100, hash = (n) => { const x = Math.sin(n * 127.1 + seed) * 43758.5453; return x - Math.floor(x); };
const noise1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };
function size() {
  const [w, h] = BgKit.sizeOf(cv), r = Math.max(0.5, DPR * BgKit.detail); if (w === W && h === H && r === ratio) return; W = w; H = h; ratio = r; cv.width = Math.round(W * r); cv.height = Math.round(H * r); g.setTransform(r, 0, 0, r, 0, 0);
  sw = soft.width = tmp.width = Math.max(8, Math.round(W * SOFT)); sh = soft.height = tmp.height = Math.max(8, Math.round(H * SOFT)); s.clearRect(0, 0, sw, sh);
}
// the palette as one loop that colours walk along: f in [0, 8) picks between two neighbouring pastels
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
// the palette of Slosh, at full strength: lime, white, a bright blue, indigo and lilac, with contrast between neighbours
const LOOP = ['#DDFF75', '#F4F0F2', '#3B5BFF', '#2B3175', '#BD91D2', '#F4F0F2', '#3B5BFF', '#DDFF75'].map(rgb);
// the colour at f as numbers, and as css; the line round a block is its own colour, multiplied over itself at half
const mixAt = (f) => { const n = LOOP.length, i = Math.floor(((f % n) + n) % n), u = ((f % n) + n) % n - i, a = LOOP[i], b = LOOP[(i + 1) % n]; return a.map((v, k) => v + (b[k] - v) * u); };
const css = (c) => `rgb(${c.map(Math.round).join(',')})`, darker = (c) => c.map((v) => v * (0.5 + 0.5 * v / 255));
// a block sits straight, centred on its point, and stretches in x and in y; it is one flat colour, and a thin
// line of the same colour, multiplied over itself at half, runs round it just outside its edge
const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, u));
function draw(c, b, k, alpha) {
  const e = ease((t - b.born) / GROW), w = b.w * (1 + b.ex * e) * k, h = b.h * (1 + b.ey * e) * k, x = b.x * k - w / 2, y = b.y * k - h / 2;
  c.globalAlpha = alpha; c.fillStyle = b.c; c.fillRect(x, y, w, h);
  const lw = Math.max(0.5, 1.5 * k); c.strokeStyle = b.line; c.lineWidth = lw; c.strokeRect(x - lw / 2, y - lw / 2, w + lw, h + lw); c.globalAlpha = 1;
}
// one block at (x, y), at a share of the size the line has here
function lay(x, y, share) {
  // the size along the line: a slow sine, with a little noise riding on it
  const wave = 0.5 + 0.5 * Math.sin(run / 260), base = (20 + wave * 70 + (noise1(count * 0.7) - 0.5) * 26) * share * Math.min(1, Math.max(0.4, W / 1000)),   // (smaller on a phone)
    square = noise1(count * 0.23 + 40) < 0.6;
  const a = square ? 1 : 0.55 + noise1(count * 0.37 + 80) * 1.3;
  // which way it grows comes in runs along the line: some stretch wide, some tall; now and then one stretches far
  const wide = noise1(count * 0.12 + 60) < 0.5, far = hash(count * 3.1) < 0.12, most = far ? 3 + hash(count * 5.7) * 3 : 0.5 + noise1(count * 0.41 + 5) * 1.2, least = hash(count * 2.3) * 0.25;
  const col = mixAt(hue + (hash(count * 0.9 + share) - 0.5) * 0.6);
  blocks.push({ x, y, w: base * a, h: base, ex: wide ? most : least, ey: wide ? least : most,
    c: css(col), line: css(darker(col)), born: t, baked: false });
  if (blocks.length > 420) { const old = blocks.shift(); if (!old.baked) draw(s, old, SOFT, 0.95); }
}
window.GrowingBlocks = {
  canvas: cv,
  stroke(x0, y0, x1, y1) {
    const L = Math.hypot(x1 - x0, y1 - y0); run += L; hue += L / 900;
    // a block every GAP along the way, so a fast stroke lays several in one frame; now and then a small one beside it
    for (let d = GAP - acc; d <= L; d += GAP) {
      const f = L ? d / L : 1, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f; count++;
      lay(x, y, 1);
      if (hash(count * 7.3) < 0.35) { const r = 30 + hash(count * 4.1) * 60, an = hash(count * 8.9) * Math.PI * 2; lay(x + Math.cos(an) * r, y + Math.sin(an) * r, 0.3 + hash(count * 2.9) * 0.3); }
    }
    acc = (acc + L) % GAP;
  },

  // start from the picture the last background left: it lies under the soft layer, and the blocks grow over it
  seed(img) { from = document.createElement('canvas'); from.width = img.width; from.height = img.height; from.getContext('2d').drawImage(img, 0, 0); },
  clear() { blocks = []; W = 0; from = null; },
  frame(paper = [0.925, 0.886, 0.922]) {
    size(); t += 1 / 60; frameNo++;
    // the soft layer bleeds slowly, and it stays: it pales over minutes, not seconds
    // (a little every frame, not more every third: a blur in steps shows as a tremble)
    q.clearRect(0, 0, sw, sh); q.filter = 'blur(0.35px)'; q.drawImage(soft, 0, 0); q.filter = 'none'; s.clearRect(0, 0, sw, sh); s.globalAlpha = 0.99977; s.drawImage(tmp, 0, 0); s.globalAlpha = 1;
    g.fillStyle = `rgb(${paper.map((v) => Math.round(v * 255)).join(',')})`; g.fillRect(0, 0, W, H);
    g.imageSmoothingQuality = 'high'; if (from) g.drawImage(from, 0, 0, W, H); g.drawImage(soft, 0, 0, W, H);
    blocks = blocks.filter((b) => {
      const age = t - b.born;
      if (age > SHARP && !b.baked) { draw(s, b, SOFT, 0.95); b.baked = true; }
      const a = age < 0.12 ? age / 0.12 : age > SHARP ? 1 - (age - SHARP) / FADE : 1;
      if (a <= 0) return false; draw(g, b, 1, a * 0.95); return true;
    });
  },
};
}
