// bbops live — works out the table of a sound file beside the page (audiotable.js), so a long song does not hold up
// the picture. In: { samples, rate }. Out: the table, or { error }.
// With "tones" (how many steps): only which keys sound (tones.js), for a Notes.
import { analyse } from './audiotable.js';
import { tonesOf } from './tones.js';

self.onmessage = (e) => {
  try {
    if (e.data.tones) { const t = tonesOf(e.data.samples, e.data.rate, e.data.tones); self.postMessage({ tones: t }, [t.buffer]); return; }
    const t = analyse(e.data.samples, e.data.rate);
    self.postMessage(t, [t.wave.buffer, t.bands.buffer]);
  } catch (err) { self.postMessage({ error: String(err?.message || err) }); }
};
