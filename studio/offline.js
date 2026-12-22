// bbops live offline: registers the service worker (../sw.js) that keeps the studio and the Player for use without a
// network, and asks the browser to keep that storage. Not in a browser that a test drives (navigator.webdriver), so
// tests never wait on a cache that fills (?offline turns it on there: tools/offline-test.mjs), and not with ?online.
export const offline = { version: '', files: 0, ready: false };
const sw = navigator.serviceWorker;
const q = new URLSearchParams(location.search);
if (sw && (!navigator.webdriver || q.has('offline')) && !q.has('online') && isSecureContext) {
  const root = new URL('../', import.meta.url);
  sw.register(new URL('sw.js', root), { scope: root.pathname }).then(async (reg) => {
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
