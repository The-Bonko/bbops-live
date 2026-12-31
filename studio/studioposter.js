// The studio shows a still of what it opens before anything else has loaded, in the place of the canvas, as the Player
// does (playerposter.js): its modules, its panels and the library take seconds on a slow computer before the page can
// show a picture of its own (plan/speed-top10-31-dec-2026.md, fix A). A classic script right after the frame in
// index.html, so it runs while the page is still parsed. studio.js takes it from there (earlyPoster): it goes once the
// page shows its own poster or its live picture, at once when the studio opens something else or says something.
//
// What it shows: ?open=example/<key>: that example's poster (tools/posters.mjs); the studio's own canvas: the still of it
// kept in this browser (snapshot.js), only where it is of the canvas that is kept now (keep.js, the same sign); no canvas
// kept at all: the poster of the example the studio starts with (rings). Anything else (a page of its own, a link with a
// work in it, a recipe, a file to follow): nothing.
{
  // Examples that took another one's place (MOVED in examples.js; tools/studioposter.mjs keeps this copy the same): the
  // old name has an old poster.
  const MOVED = {"housefire":"flame","planes":"cards","spacematerial":"spacetype","swarm":"attractor","rainonglass":"rainwindow","hologramblocks":"hologram","foilblocks":"foilcard","pondblocks":"ripples","selfpaint":"handpaint","paintwindow":"handpaint","layouts":"arrangements","feather":"logo","timecube":"timeblock","owncards":"linkmap","lightthrough":"insidesphere","cobbles":"fingerprint","meshdrawn":"avocado","mirrored":"tower","twistedtitle":"twisted","beveltitle":"loud","forest":"islanddusk","islandwalk":"islanddusk","room":"cornell","froth":"spray","shafts":"beams","halfhalf":"paintbox","smoothglass":"settle","stackhome":"mobile","chromedrops":"goop","coralblocks":"coral","sponge":"reaction","squeeze":"balloons","typecoil":"typedrum","typebands":"weights","typefield":"","typecascade":"","typefall":"loosewords","typeburst":"kinetic","shuffle":"","autolevels":"","gyroidcoral":"hatchedcoral"};
  const q = new URLSearchParams(location.search), frame = document.getElementById('frame');
  const open = q.get('open') || '';
  const show = (src, kind) => {
    if (!document.documentElement.classList.contains('early-poster')) return; // (the page was quicker)
    const i = new Image(); i.className = 'studio-poster'; i.dataset.kind = kind; i.alt = ''; i.setAttribute('aria-hidden', 'true');
    i.decoding = 'async'; i.fetchPriority = 'high';
    i.onload = () => requestAnimationFrame(() => { try { performance.mark('bbops:poster'); performance.mark('bbops:picture'); } catch {} });
    i.onerror = () => { i.remove(); document.documentElement.classList.remove('early-poster'); };
    i.src = src; frame.append(i);
  };
  // Room for the time bar, which studio.js shows later: the canvas does not grow and shrink under the poster.
  const room = () => { let h = 0; try { h = +localStorage.getItem('bbops-live-studio:dock') || 0; } catch {}
    document.documentElement.style.setProperty('--dock-early', (h > 20 && h < 400 ? h : 64) + 'px'); document.documentElement.classList.add('early-poster', 'early-dock'); };
  // A database of this browser, read only: one that is not there is not made (studio.js makes it, with its stores).
  const read = (name, store, how) => new Promise((done) => {
    let r; try { r = indexedDB.open(name); } catch { done(null); return; }
    r.onupgradeneeded = () => r.transaction.abort();
    r.onerror = r.onblocked = () => done(null);
    r.onsuccess = () => { const d = r.result; try { const g = how(d.transaction(store, 'readonly').objectStore(store)); g.onsuccess = () => { done(g.result ?? null); d.close(); }; g.onerror = () => { done(null); d.close(); }; } catch { done(null); d.close(); } };
  });
  const signOf = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return `${(h >>> 0).toString(36)}:${t.length}`; }; // (snapshot.js)
  const plain = !q.get('page') && !q.get('follow') && location.hash.length <= 1;
  if (frame && plain && open.startsWith('example/')) {
    let key = open.slice(8); if (key in MOVED) key = MOVED[key];
    if (key && /^[\w-]+$/.test(key)) { room(); show('demos/posters/' + key + '.webp', 'example'); }
  } else if (frame && plain && !open && window.indexedDB) {
    room();
    Promise.all([read('bbops-live-studio-kept', 'versions', (s) => s.getAll()), read('bbops-live-studio-snapshot', 'one', (s) => s.get('last'))]).then(([list, still]) => {
      const newest = (list || []).sort((a, b) => a.at - b.at || a.id - b.id).at(-1);
      let canvas = null;
      try { canvas = newest ? JSON.parse(newest.text)?.canvas : JSON.parse(localStorage.getItem('bbops-live-studio:canvas')); } catch {}
      if (!canvas?.nodes) show('demos/posters/rings.webp', 'start');
      else if (still?.blob instanceof Blob && still.sign === signOf(JSON.stringify(canvas))) show(URL.createObjectURL(still.blob), 'still');
      else document.documentElement.classList.remove('early-poster'); // (the time bar keeps its room: studio.js lets it go)
    });
  }
}
