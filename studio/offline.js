// bbops live offline: registers the service worker (../sw.js) that keeps the studio and the Player for use without a
// network, and asks the browser to keep that storage. Not in a browser that a test drives (navigator.webdriver), so
// tests never wait on a cache that fills (?offline turns it on there: tools/offline-test.mjs), and not with ?online.
export const offline = { version: '', files: 0, ready: false };
const sw = navigator.serviceWorker;
const q = new URLSearchParams(location.search);
if (sw && (!navigator.webdriver || q.has('offline')) && !q.has('online') && isSecureContext) {
  // The worker looks after the pages of studio/ only (the Studio and the Player), not the homes: a page it looks after
  // makes the browser ask for a new sw.js, and a new one keeps 13 MB again, which a home must not wait for.
  const root = new URL('../', import.meta.url), scope = new URL('./', import.meta.url).pathname;
  // (until 23 Dec 2026 the worker looked after the whole site: that one goes)
  sw.getRegistrations?.().then((all) => all.forEach((r) => { if (new URL(r.scope).pathname !== scope) r.unregister(); })).catch(() => {});
  // The worker keeps some 760 files when it is new: that waits until the page has its live picture (or 6 s after it
  // loaded), so a first visit does not share its connections with them (plan/first-picture-27-dec-2026.md, the S24).
  const later = new Promise((go) => {
    const seen = () => performance.getEntriesByName('bbops:live').length > 0;
    const soon = () => setTimeout(go, 6000);
    if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
    if (seen()) go();
    else try { new PerformanceObserver((l, o) => { if (l.getEntries().some((e) => e.name === 'bbops:live')) { o.disconnect(); go(); } }).observe({ type: 'mark' }); } catch { /* the 6 s */ }
  });
  later.then(() => sw.register(new URL('sw.js', root), { scope })).then(async (reg) => {
    navigator.storage?.persist?.().catch(() => {});
    await sw.ready;
    sw.addEventListener('message', (e) => {
      if (!e.data?.bbopsOffline) return;
      Object.assign(offline, { version: e.data.bbopsOffline, files: e.data.files, ready: true });
      document.dispatchEvent(new CustomEvent('bbops-live:offline', { detail: offline }));
    });
    (sw.controller || reg.active)?.postMessage('bbops-live:version');
  }, (e) => console.warn('bbops live: no offline copy (' + e.message + ')'));
}
