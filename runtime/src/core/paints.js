// bbops live — the paint of the parts of a Model (graph/partpaint.js): baked into the grid of each Shape 3D once when the
// graph is there and again when its paint changes, so a new dab needs no new kernels (as core/outlines.js).

import { bakePaint } from '../graph/partpaint.js';
import { bakePose, bonesOf, pinsOf, tracksOf, pinsAt, poseFor, poseText, movedBy } from '../graph/pose.js';

// (the bent skeleton of a Pose goes the same way: three rows of its places)
const BAKE = { paint: [bakePaint, 2], pose: [bakePose, 4] };

// list: [{ id, grid, text }]. changed(): draw again.
// A Pose that is solved by the page: one that has recordings, sliders of its pins that are not 0, or wires into them.
// Its skeleton, pins and recordings, read once (null for one that is not).
function playing(m) {
  if (m.played !== undefined && m.played !== null) return m.played || null;
  const sk = bonesOf(m.more?.bones), pins = pinsOf(m.more?.pins), tracks = tracksOf(m.more?.tracks).filter((r) => pins[r.pin]);
  const wired = (m.says || []).length > 0, slid = !!movedBy((k) => m.more?.[k]);
  m.played = sk && pins.length && (tracks.length || wired || slid) ? { sk, pins, tracks, wired } : false;
  return m.played || null;
}
export function createPaints(list, { backend, changed }) {
  const items = list.map((m) => ({ param: 'paint', ...m, sentAt: '' }));
  return {
    has: (k) => items.some((m) => k === m.id + '_' + m.param || (m.more && Object.keys(m.more).some((n) => k === m.id + '_' + n))),
    load(k, v) {
      const m = items.find((x) => k === x.id + '_' + x.param), o = !m && items.find((x) => x.more && Object.keys(x.more).some((n) => k === x.id + '_' + n));
      if (o) { const n = k.slice(o.id.length + 1); if (o.more[n] === v) return; o.more[n] = v; o.played = null; o.sentAt = ''; changed(); return; }
      if (!m || m.text === v) return; m.text = v; m.sentAt = ''; changed();
    },
    // time: the clock of the last step of this frame, in seconds (a Pose with recordings is solved for it: pose.js).
    // said(id, name): what is wired into a slider of a Pose now (index.js), or null.
    send(time = 0, said = null) {
      for (const m of items) {
        const played = m.param === 'pose' && playing(m);
        const moved = played && movedBy((k) => (m.says?.includes(k) ? said?.(m.id, k) : null) ?? m.more[k]);
        const at = `${backend.allocW} ${backend.allocH}${played ? ` ${played.tracks.length ? time : ''} ${moved ? moved.map((d) => d?.join(',')).join(';') : ''}` : ''}`;
        if (played) { if (backend.allocW && m.sentAt !== at) m.text = poseText(played.sk.rest, poseFor(played.sk, pinsAt(played.pins, played.tracks, time, moved)), played.sk.edges); }
        if (!backend.allocW || m.sentAt === at) continue;
        const [bake, rows] = BAKE[m.param]; backend.writeRowsAt(m.grid, 0, rows, bake(m.text).data); m.sentAt = at;
      }
    },
    // (whether something plays: then the page draws every frame)
    plays: () => items.some((m) => m.param === 'pose' && playing(m) && (playing(m).tracks.length || playing(m).wired)),
    text: (id, param = 'paint') => items.find((m) => m.param === param && (m.id === id || m.id.endsWith('_' + id)))?.text,
    forget() { for (const m of items) m.sentAt = ''; },
  };
}
