// The backgrounds of the home, behind #bg: one at a time, and one button steps through them. Each is a module of its own
// with the same face as paint.js: { stroke(x0, y0, x1, y1, radius, rgb), frame(paper), clear(), canvas }. Only the one
// that shows is drawn. A change is no hard cut: the new one grows on out of the last picture of the old one. Off is not
// white: it stops drawing, and the picture stays.
// window.Backdrop = { list, now, label, set(i), next(), show(on), stroke, press, frame, clear }.
// A click on the page (not on a button or a link) goes to the background that shows, for those that take one.
{
const list = [
  // (an order in which neighbours differ: soft, sharp, soft, sharp ...)
  { key: 'paint', label: 'Wet paint', fx: window.WetPaint },
  { key: 'patterns', label: 'Patterns', fx: window.Patterns },
  { key: 'silk', label: 'Silk', fx: window.Silk },
  { key: 'blocks', label: 'Pastel blocks', fx: window.GrowingBlocks },
  { key: 'gradient', label: 'Pastel waves', fx: window.SoftGradient },
  { key: 'feedback', label: 'Slosh', fx: window.Feedback },
  { key: 'ink', label: 'Ink in water', fx: window.InkWater },
].filter((b) => b.fx);
let now = 0, on = true, paper = [0.925, 0.886, 0.922];
const sync = () => list.forEach((b, i) => { b.fx.canvas.style.visibility = i === now && (on || used) ? '' : 'hidden'; });
// When frames come slowly, the background that shows draws coarser, step by step, and stays so for this visit. A phone
// starts one step down. A frame counts as slow above 24 ms (under about 40 per second), over two seconds of frames.
const STEPS = [1, 0.75, 0.55, 0.4], phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
const level = {}, watch = { last: 0, sum: 0, n: 0, calm: 0 };
function pace() {
  const key = list[now].key, t = performance.now(), dt = t - watch.last; watch.last = t;
  level[key] ??= phone ? 1 : 0;
  if (window.BgKit) BgKit.detail = STEPS[level[key]];
  if (dt > 200 || t < watch.calm) { watch.sum = watch.n = 0; return; }   // (a hidden tab, or just after a change)
  watch.sum += dt; watch.n++;
  if (watch.n >= 60) { watch.slow = watch.sum / watch.n > 24 ? (watch.slow || 0) + 1 : 0; watch.sum = watch.n = 0;
    // two slow seconds in a row before a step, and then the picture is carried over: the coarser one starts from it
    if (watch.slow >= 2 && level[key] < STEPS.length - 1) { const had = used && grab(list[now]); level[key]++; BgKit.detail = STEPS[level[key]]; watch.slow = 0; watch.calm = t + 1500;
      if (had) list[now].fx.seed?.(fade); } }
}
// ---- the change: the new background starts from the picture the old one left (seed), so nothing jumps; one that
// keeps no picture (wet paint) gets the old picture on a canvas above it, which simply fades away
const bg = document.getElementById('bg'), fade = document.createElement('canvas'), fc = fade.getContext('2d');
fade.setAttribute('aria-hidden', 'true');
Object.assign(fade.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', zIndex: '0', visibility: 'hidden', pointerEvents: 'none' });
bg?.parentNode.insertBefore(fade, bg);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let going = 0, used = false;   // frames left of the fade; whether the one that shows has been painted on
function grab(b) {
  // the old one draws once more now, so its picture is there to copy (a WebGL canvas keeps it only until it is shown)
  const c = b.fx.canvas, W = Math.max(8, Math.round((c.clientWidth || innerWidth) / 2)), H = Math.max(8, Math.round((c.clientHeight || innerHeight) / 2));
  try { b.fx.frame(paper); fade.width = W; fade.height = H; fc.drawImage(c, 0, 0, W, H); return true; } catch { return false; }
}
function change(i) {
  const had = used && grab(list[now]); list[now].fx.clear(); now = i; used = had;
  if (!had) return;
  if (list[now].fx.seed) { list[now].fx.seed(fade); return; }
  fade.style.visibility = ''; fade.style.opacity = '1'; going = still ? 1 : 45;
}
function letGo() {
  if (!going) return; going--; fade.style.opacity = String((going / 45) ** 2);
  if (!going) fade.style.visibility = 'hidden';
}
window.Backdrop = !list.length ? null : {
  list,
  get now() { return now; },
  get label() { return list[now].label; },
  // a change: the new one starts from the picture the old one left, if it keeps a picture (seed), and the old picture
  // also lets go on top through a feedback loop
  // another background; it starts from the picture the one before left
  set(i) { i = (i + list.length) % list.length; if (i === now) { sync(); return; } change(i); on = true; sync(); },
  // the next background; after the last one it is off, and returns false. Off draws nothing more, but the picture stays
  // and keeps moving
  next() { if (!on) { on = true; change(0); sync(); return true; } if (now === list.length - 1) { on = false; sync(); return false; } this.set(now + 1); return true; },
  show(v) { on = v; sync(); },
  stroke(...a) { if (on) { list[now].fx.stroke(...a); used = true; } },
  press(x, y) { if (on) { list[now].fx.press?.(x, y); used = true; } },
  frame(p) { if (p) paper = p; if (on || used) { pace(); list[now].fx.frame(paper); } letGo(); },
  clear() { list[now].fx.clear(); used = false; sync(); },
  // whether a background is in sight: when on, and when off but it still holds a picture
  get showing() { return on || used; },
  get detail() { return level[list[now].key] ?? 0; },
};
sync();
addEventListener('pointerdown', (e) => { if (!e.target.closest?.('button, a, input, select, textarea, label, [role=button]')) window.Backdrop?.press(e.clientX, e.clientY); });
}
