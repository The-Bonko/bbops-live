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
  let resting = false; // (rest: every Pose is sent without places, so it bends nothing; its own text is kept)
  return {
    rest(on) { if (resting === on) return false; resting = on; for (const m of items) if (m.param === 'pose') m.sentAt = ''; return true; },
    has: (k) => items.some((m) => k === m.id + '_' + m.param || (m.more && Object.keys(m.more).some((n) => k === m.id + '_' + n))),
    load(k, v) {
      const m = items.find((x) => k === x.id + '_' + x.param), o = !m && items.find((x) => x.more && Object.keys(x.more).some((n) => k === x.id + '_' + n));
      if (o) { const n = k.slice(o.id.length + 1); if (o.more[n] === v) return; o.more[n] = v; o.played = null; o.sentAt = ''; changed(); return; }
      if (!m || m.text === v) return; m.text = v; m.sentAt = ''; changed();
    },
    // time: the clock of the last step of this frame, in seconds (a Pose with recordings is solved for it: pose.js).
    // said(id, name): what is wired into a slider of a Pose now (index.js), or null.
    // h: the fixed step, in seconds. A Pose whose row "velocity" is read (rows 6) also gets the pose of h seconds
    // before: its recordings where they were then, and what is wired into its pins as it went since the frame before.
    send(time = 0, said = null, h = 0) {
      for (const m of items) {
        if (resting && m.param === 'pose') {
          const at = `rest ${backend.allocW} ${backend.allocH}`;
          if (backend.allocW && m.sentAt !== at) { backend.writeRowsAt(m.grid, 0, m.rows || BAKE.pose[1], bakePose('', m.rows === 6 ? '' : null, h).data); m.sentAt = at; m.going = false; }
          continue;
        }
        const played = m.param === 'pose' && playing(m);
        const moved = played && movedBy((k) => (m.says?.includes(k) ? said?.(m.id, k) : null) ?? m.more[k]);
        const fast = m.param === 'pose' && m.rows === 6;
        const at = `${backend.allocW} ${backend.allocH}${played ? ` ${played.tracks.length ? time : ''} ${moved ? moved.map((d) => d?.join(',')).join(';') : ''}` : ''}`;
        // (it moved the last time and stands now: once more, with the pose of a step ago as it is)
        const still = fast && m.going && m.sentAt === at;
        if (!backend.allocW || (m.sentAt === at && !still)) continue;
        let prev = null;
        if (still) { prev = m.text; m.going = false; }
        else if (played) {
          m.text = poseText(played.sk.rest, poseFor(played.sk, pinsAt(played.pins, played.tracks, time, moved)), played.sk.edges);
          if (fast) {
            // (a pin at rest is null in moved: as 0, so a pin that comes back to its place, or leaves it, moved all the same)
            const gone = time - (m.lastTime ?? -1), back = (m.lastMoved || moved) && m.lastTime !== undefined && gone > 0 && gone < 0.25 ? h / gone : 0;
            const zero = [0, 0, 0], before = back ? (moved || m.lastMoved).map((_, k) => (moved?.[k] || zero).map((v, a) => v + ((m.lastMoved?.[k] || zero)[a] - v) * back)) : moved;
            prev = poseText(played.sk.rest, poseFor(played.sk, pinsAt(played.pins, played.tracks, time - h, before)), played.sk.edges);
            m.lastMoved = moved; m.lastTime = time; m.going = prev !== m.text;
          }
        } else if (fast) { prev = m.text; m.going = false; }
        const [bake, two] = BAKE[m.param], rows = m.rows || two; backend.writeRowsAt(m.grid, 0, rows, (m.param === 'paint' ? bake(m.text, rows) : bake(m.text, prev, h)).data); m.sentAt = at;
      }
    },
    // (whether something plays: then the page draws every frame)
    plays: () => !resting && items.some((m) => m.param === 'pose' && playing(m) && (playing(m).tracks.length || playing(m).wired)),
    text: (id, param = 'paint') => items.find((m) => m.param === param && (m.id === id || m.id.endsWith('_' + id)))?.text,
    resting: () => resting,
    forget() { for (const m of items) m.sentAt = ''; },
  };
}
