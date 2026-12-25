// From a node to a demo. A click on a node opens a card: what it does in one line, the examples that use it (a tap opens
// one), and the nodes it is often used with (a tap goes on to that one). A node that no example uses yet says so and points
// to its nearest kin that is in one, so no route ends nowhere. Meanwhile the examples that use it leave their place and
// circle the node as moons, and go back to exactly where they were when you let go: the tree itself never moves.
// It runs beside home.js and reaches it through window.bbHomeApi (items, byKey, openDemo, view, ...).
(() => {
  const h = window.bbHomeApi; if (!h) return;
  const card = document.createElement('div'); card.className = 'ui'; card.id = 'route'; card.setAttribute('role', 'dialog'); card.hidden = true;
  document.getElementById('stage').append(card);
  const phone = () => h.W <= 600;
  let node = null, moons = [], spin = 0, raf = 0, data = null;

  // what is used with what, counted once from the examples
  function index() {
    if (data) return data;
    const all = [...h.items, ...h.reserve], ex = all.filter((i) => i.demo), uses = {}, co = {};
    for (const e of ex) for (const k of e.ex.u) { (uses[k] ??= []).push(e); for (const j of e.ex.u) if (j !== k) { (co[k] ??= {})[j] = (co[k][j] || 0) + 1; } }
    return (data = { uses, co, nodes: all.filter((i) => !i.demo) });
  }
  const COMMON = new Set(['output', 'cameraview', 'colour', 'text']);   // in nearly every example, so they say little about a node
  function oftenWith(k) {
    const { co, uses } = index(), c = co[k] || {};
    return Object.entries(c).filter(([j]) => !COMMON.has(j) && h.byKey[j]).map(([j, n]) => [j, n / Math.sqrt((uses[j] || []).length || 1)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([j]) => h.byKey[j]);
  }
  function kin(it) {   // a node without an example: the nodes of its family that are in one, the same kind of output first
    const { uses, nodes } = index();
    return nodes.filter((n) => n !== it && n.fam === it.fam && (uses[n.n.k] || []).length).sort((a, b) => (b.n.o === it.n.o) - (a.n.o === it.n.o) || uses[b.n.k].length - uses[a.n.k].length).slice(0, 3);
  }
  const fewest = (a, b) => (a.el.isConnected ? 0 : 1) - (b.el.isConnected ? 0 : 1) || a.ex.u.length - b.ex.u.length;   // on the home first, then the most to the point

  function chip(n) { return `<button class="rn" data-k="${h.esc(n.n.k)}"><i style="background:${h.SHELF[n.fam] || '#999'}"></i>${h.esc(n.n.t)}</button>`; }
  function render(it) {
    const { uses } = index(), used = (uses[it.n.k] || []).slice().sort(fewest), shown = used.slice(0, 3);
    const thumbs = shown.map((e) => `<button class="rx" data-k="${h.esc(e.k)}"><img alt="" src="${h.exSmall(e.ex.k)}" onerror="this.onerror=null;this.src='${h.exPic(e.ex.k)}'"><span>${h.esc(e.ex.t)}</span></button>`).join('');
    const near = used.length ? oftenWith(it.n.k) : kin(it);
    // (on a computer the node itself has grown and says its name and what it does: the card only adds, so nothing is said twice)
    const slim = !phone(); card.classList.toggle('slim', slim);
    card.innerHTML = (slim ? `<button class="rc" aria-label="Close">×</button>` : `<div class="rh"><i style="background:${h.SHELF[it.fam] || '#999'}"></i><b>${h.esc(it.n.t)}</b><span>${h.esc(it.n.g)}</span><button class="rc" aria-label="Close">×</button></div>
      <p>${h.esc(it.n.s || '')}</p>`) + `
      ${used.length ? `<h4>In ${used.length === 1 ? 'one example' : used.length + ' examples'}</h4><div class="rxs">${thumbs}</div>` : '<h4>No example uses it yet</h4>'}
      ${near.length ? `<h4>${used.length ? 'Often with' : 'See its kin at work'}</h4><div class="rns">${near.map(chip).join('')}</div>` : ''}
      <a class="rl" href="${h.LIBRARY}${encodeURIComponent(it.n.k)}.html">All about ${h.esc(it.n.t)} ↗</a>`;
    card.setAttribute('aria-label', it.n.t);
    card.querySelector('.rc').onclick = () => { hide(); h.leaveFam(); };
    card.querySelectorAll('.rx').forEach((b) => { b.onclick = () => openEx(h.byKey[b.dataset.k] || h.reserve.find((r) => r.k === b.dataset.k)); });
    card.querySelectorAll('.rn').forEach((b) => { b.onclick = () => { const n = h.byKey[b.dataset.k]; if (n) h.click(n); }; });
  }
  function openEx(e) {
    if (!e) return;
    if (!e.el.isConnected) {   // an example that waits aside comes in beside the node first
      const i = h.reserve.indexOf(e); if (i >= 0) h.reserve.splice(i, 1);
      e.x = node ? node.x : 0; e.y = node ? node.y : 0; e.vx = e.vy = 0; e.z = .05; e.until = performance.now() + 150000;
      h.world.append(e.el); h.items.push(e); e.ex.u.forEach((k) => h.byKey[k] && h.edges.push([e, h.byKey[k]]));
    }
    hide(true); h.openDemo(e);
  }

  // the card beside the node (a computer) or along the bottom (a phone); the h.view only moves when the node would be out of sight.
  // On a computer it follows the node as it is drawn (its size as it grows, its place as it breathes), top to top, so it
  // never lies over it.
  function place() {
    if (!node || card.hidden) return;
    if (phone()) { card.style.left = card.style.top = ''; return; }
    const s = h.view.s, x = (node.X ?? node.x) * s + h.view.x, y = (node.Y ?? node.y) * s + h.view.y;
    const w = node.el.offsetWidth * node.z * s, nh = node.el.offsetHeight * node.z * s, cw = card.offsetWidth, ch = card.offsetHeight, gap = 12;
    const right = x + w / 2 + gap + cw + 12 < h.W || x - w / 2 - gap - cw < 12;
    card.style.left = Math.round(right ? x + w / 2 + gap : x - w / 2 - gap - cw) + 'px';
    card.style.top = Math.round(h.clamp(y - nh / 2, 12, h.H - ch - 70)) + 'px';
  }
  let tracking = 0;
  function track() { tracking = 0; if (!node || card.hidden) return; if (!raf) place(); tracking = requestAnimationFrame(track); }
  function keepInSight(it) {
    const s = h.view.s, x = it.x * s + h.view.x, y = it.y * s + h.view.y, bottom = phone() ? h.H - card.offsetHeight - 30 : h.H - 80;
    if (x > 30 && x < h.W - 30 && y > 70 && y < bottom) return;
    h.cam = null; h.follow = 0; h.camTo({ x: h.W / 2 - it.x * s, y: (phone() ? bottom / 2 + 20 : h.H / 2) - it.y * s, s }, 700);
  }

  // the examples that use the node circle it, a little larger, and go back to where they were
  function catchMoons(it) {
    letGo();
    const list = h.items.filter((i) => i.demo && it.nb.has(i)).sort(fewest).slice(0, 5);
    moons = list.map((m, i) => ({ m, hx: m.x, hy: m.y, a: i / list.length * Math.PI * 2 - Math.PI / 2, k: 0 }));
    moons.forEach((o) => { o.m.moon = true; });
    spin = performance.now(); if (!raf) raf = requestAnimationFrame(orbit);
  }
  function letGo(now) {
    for (const o of moons) { if (now) { o.m.moon = false; continue; } o.back = performance.now(); o.fx = o.m.x; o.fy = o.m.y; }
    if (now) moons = []; else { moons.forEach((o) => { o.leaving = true; }); if (!raf && moons.length) raf = requestAnimationFrame(orbit); }
  }
  function orbit(t) {
    raf = 0; if (!moons.length) return;
    const R = h.clamp(150 / h.view.s, 260, 900), T = (t - spin) / 1000;
    for (const o of moons) {
      if (o.leaving) { const q = Math.min(1, (t - o.back) / 650), e = 1 - (1 - q) ** 3; o.m.x = o.fx + (o.hx - o.fx) * e; o.m.y = o.fy + (o.hy - o.fy) * e; o.m.vx = o.m.vy = 0; if (q >= 1) { o.m.moon = false; o.done = true; } continue; }
      o.k = Math.min(1, o.k + .035); const e = 1 - (1 - o.k) ** 3, a = o.a + T * .12;
      const tx = node.x + Math.cos(a) * R * 1.15, ty = node.y + Math.sin(a) * R * .8;
      o.m.x = o.hx + (tx - o.hx) * e; o.m.y = o.hy + (ty - o.hy) * e; o.m.vx = o.m.vy = 0;
    }
    moons = moons.filter((o) => !o.done);
    place();
    if (moons.length) raf = requestAnimationFrame(orbit);
  }

  function show(it) {
    if (node === it && !card.hidden) return;
    const was = node; node = it; render(it); if (was) h.travelTo(was, it); card.hidden = false; card.classList.remove('on'); void card.offsetWidth; card.classList.add('on');   // (going on to a node: a mark runs there over the wires)
    h.follow = 0;   // (a fit to the screen that was still going on would zoom to the node and its examples: the tree stays as it is)
    catchMoons(it); place(); keepInSight(it); if (!tracking) tracking = requestAnimationFrame(track);
    window.bbCount?.('node/' + it.n.k);
  }
  function hide(now) { if (!node) return; node = null; card.classList.remove('on'); card.hidden = true; letGo(now === true); }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && node) hide(); });
  addEventListener('resize', () => place());
  window.bbRoute = { show, hide, place, get on() { return !!node; } };
})();
