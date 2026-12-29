// Anonymous visit counts with GoatCounter (https://www.goatcounter.com): no cookies, no personal data.
// Only on bbops.live itself: a copy on localhost, a laptop or another host counts nothing and loads nothing. The counter
// script is served from this site (studio/goatcounter.js); only the count itself goes to bbops.goatcounter.com.
// One file for the home, the library, the studio and the Player. A page counts its address without the query (so a
// search, a film's name or a file's place is never sent). Events are counted by name with window.bbCount(name):
// 'open-studio/<from>' for a click on a link to the studio, 'get-updates/<from>' for the newsletter form, 'example/<key>' for an example opened, 'install/<app>'.
(() => {
  const live = /^(www\.)?bbops\.live$/.test(location.hostname);
  const waiting = [];
  window.bbCount = (name) => {
    if (!live || !name) return;
    const ev = { path: String(name).slice(0, 200), title: String(name), event: true };
    if (window.goatcounter?.count) window.goatcounter.count(ev); else waiting.push(ev);
  };
  if (!live) return;
  window.goatcounter = { path: () => location.pathname };
  const s = document.createElement('script');
  s.async = true;
  s.dataset.goatcounter = 'https://bbops.goatcounter.com/count';
  s.src = '/studio/goatcounter.js';
  s.onload = () => { while (waiting.length && window.goatcounter?.count) window.goatcounter.count(waiting.shift()); };
  document.head.append(s);
  // A click on a link to the studio, from a page that is not the studio: where it came from is the first part of the path.
  const from = location.pathname.split('/')[1] || 'root';
  if (from !== 'studio') addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    const to = new URL(a.href, location.href);
    if (to.hostname === location.hostname && to.pathname.startsWith('/studio/')) window.bbCount('open-studio/' + from);
    else if (to.hostname === 'tally.so') window.bbCount('get-updates/' + from);
  }, true);
  // Installed as an app (the studio or the Player).
  addEventListener('appinstalled', () => window.bbCount('install/' + (location.pathname.includes('player') ? 'player' : 'studio')));
})();
