// bbops live studio: the panel of a Point Tracker and a Blob Tracker (runtime/src/graph/pixeltrackers.js).
//
// Says how the tracker is doing, and has the buttons that make a track to keep: Track goes through a film once, a take
// records what it sees of a camera. "Place points" makes a click in the picture put a point there (gizmo.js).

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const panels = new Set();
export const drawTracks = () => { for (const p of panels) { if (p.box.isConnected || !p.seen) p.draw(); else panels.delete(p); } }; // when the running graph has news about them
const inKB = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} kB`);

// status(): what the runtime says of this node, or nothing. ask(what): 'track', 'stop', 'take' or 'keep'. forget(): take the
// saved track away. hand: null, or { on(), set(on) } for the points that are clicked. count(): how many of those there are.
export function createTrack({ kind, status, ask, forget, hand, count, resized }) {
  const box = el('div', { className: 'modelbox' }), me = { box, seen: false, draw };
  const button = (textContent, title, onclick, cls = '') => el('button', { type: 'button', className: cls, textContent, title, onclick });
  let was = '';
  function draw() {
    const s = status(), what = kind === 'point' ? 'points' : 'blobs', rows = [], buttons = [];
    if (hand) {
      const on = hand.on(), n = count();
      buttons.push(button(on ? 'Done placing' : 'Place points', on ? 'Clicks go to the graph again (Esc)' : 'Click in the picture to put a point on a detail. Drag a point to move it, double-click to take it away. A film is paused for it', () => { hand.set(!on); draw(); }, on ? 'primary' : ''));
      if (!n && !on) rows.push(el('p', { textContent: 'No points yet. Press Place points and click on a detail in the picture: something with a corner in it holds best.' }));
      if (on) rows.push(el('p', { textContent: 'Click on details in the picture.' }));
    }
    if (!s) rows.push(el('p', { textContent: 'It has no picture to look at yet, or nothing uses it.' }));
    else if (s.state === 'idle') rows.push(el('p', { textContent: 'Wire a picture into "source".' }));
    else if (s.job) {
      rows.push(el('p', { textContent: `Going through the film: ${Math.round(s.job.done / s.job.all * 100)}%` }), el('progress', { max: s.job.all, value: s.job.done }));
      buttons.push(button('Stop', 'Stop, and keep no track', () => ask('stop')));
    } else if (s.take !== null) {
      rows.push(el('p', { textContent: `Recording: ${s.take.toFixed(1)} s` }));
      buttons.push(button('■ Stop, and keep the take', 'From now on this tracker plays the take: the same every time', () => ask('keep')));
    } else {
      const t = s.track;
      if (t) {
        rows.push(el('p', { textContent: `${t.stale ? 'An old track' : s.live ? 'A take' : 'A saved track'} of ${(t.steps / 60).toFixed(1)} s, ${inKB(t.bytes)} in the project.${t.stale ? ' The picture or the points changed since.' : ''}` }));
      } else if (s.size) rows.push(el('p', { textContent: `Holds ${s.held} of ${s.many} ${what}, at ${s.size.join(' x ')}${s.ms ? `, ${s.ms.toFixed(1)} ms a picture` : ''}.${s.live || !s.steady ? '' : ' This is provisional: Track makes it right for every picture.'}` }));
      if (s.live) { if (!t) buttons.push(button('● Record a take', 'Keep what this tracker sees from now on, in the project', () => ask('take'))); }
      else if (s.steady && (kind !== 'point' || s.many > 0)) buttons.push(button(t && !t.stale ? 'Track again' : 'Track', 'Goes through the whole timeline once and keeps where everything was at every picture, in the project', () => ask('track'), !t || t.stale ? 'primary' : ''));
      else if (!s.steady) rows.push(el('p', { textContent: 'What comes in remembers what was before, so it is tracked while it plays and in a render, and cannot be saved.' }));
      if (t) buttons.push(button('Forget the track', 'Follow the picture itself again', forget));
    }
    if (buttons.length) rows.push(el('div', { className: 'buttons' }, ...buttons));
    // Drawn again only when it says something else, so a button is never taken away under a click.
    const now = rows.map((r) => r.outerHTML).join('') + (s?.job ? s.job.done : '');
    if (now !== was) { was = now; box.replaceChildren(...rows); resized?.(); }
    me.seen ||= box.isConnected;
  }
  panels.add(me); draw();
  return { box, draw };
}
