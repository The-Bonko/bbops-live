// bbops live — works out the table of a sound file beside the page (audiotable.js), so a long song does not hold up
// the picture. In: { samples, rate }. Out: the table, or { error }.
import { analyse } from './audiotable.js';

self.onmessage = (e) => {
  try {
    const t = analyse(e.data.samples, e.data.rate);
    self.postMessage(t, [t.wave.buffer, t.bands.buffer]);
  } catch (err) { self.postMessage({ error: String(err?.message || err) }); }
};
