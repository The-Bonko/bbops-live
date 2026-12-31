// bbops live studio — the sound of a render: every Audio In on a file that the project hears, and the sound of every
// Film In with a "volume", mixed into one stereo track that goes into the MP4 (mp4.js) or beside a sequence as a WAV file.
// A film is heard from the second it shows (in a montage: from where its clip starts) and only while it is in view.
//
// It is the sound the timeline plays in the studio (core/audio.js): the same files, from the same second
// ("start"), round again or silent at the end ("end"), at the volume of "gain". Gain and start are read off the
// render at every picture, so a key or a Drive on them is heard too; between two pictures they glide.
// Nothing here comes from the clock of the browser, so two renders give the same sound.
//
//   const track = createSoundtrack(live);   // null: nothing to hear
//   track.at(step);                          // after every picture: the numbers of that step
//   const { channels, rate } = await track.mix(first, steps);

import { readFile } from '../runtime/src/core/files.js';
import { fileSecond } from '../runtime/src/core/audio.js';
import { filmTime } from '../runtime/src/core/films.js';

export const RATE = 48000;
const FPS = 60;

export function createSoundtrack(live) {
  const ins = (live._feature?.audio?.inputs || []).filter((x) => x.from === 'file' && x.src && x.hear !== 'off');
  const films = (live._feature?.films || []).filter((x) => x.kind === 'film' && x.src);
  if (!ins.length && !films.length) return null;
  const read = ins.map((x) => ({ ...x, gains: new Map(), starts: new Map() }));
  const seen = films.map((x) => ({ ...x, steps: new Map(), loud: false })); // step -> { start, speed, clip, volume }
  const decode = async (src) => new OfflineAudioContext(2, 1, RATE).decodeAudioData(await (await readFile(src)).arrayBuffer());
  return {
    get names() { return [...read.map((x) => x.src), ...seen.filter((x) => x.loud).map((x) => x.src)].map((n) => n.split('/').pop()); },
    // The gain and start of every file, and where every film is, at this step of the timeline.
    at(step) {
      for (const x of read) {
        x.gains.set(step, Math.max(0, +(live.opt[x.id + '_gain'] ?? 1) || 0));
        x.starts.set(step, +live.opt[x.id + '_start'] || 0);
      }
      const view = live.inView?.()?.runs;
      for (const x of seen) {
        const o = live.opt, volume = view && !view.has('f:' + x.id) ? 0 : Math.max(0, +o[x.id + '_volume'] || 0) * (Number.isFinite(o[x.id + '_loud']) ? o[x.id + '_loud'] : 1); // (times the volume of its clip)
        if (volume > 0) x.loud = true;
        x.steps.set(step, { start: +o[x.id + '_start'] || 0, speed: Number.isFinite(+o[x.id + '_speed']) ? +o[x.id + '_speed'] : 1, clip: o[x.id + '_clip'], volume });
      }
    },
    // The sound from step "first" for "steps" steps, as two channels at 48 kHz (null: nothing is heard).
    async mix(first, steps) {
      if (!read.length && !seen.some((x) => x.loud)) return null; // films only, all silent: no sound at all
      const n = Math.max(1, Math.round(steps / FPS * RATE)), L = new Float32Array(n), R = new Float32Array(n);
      for (const x of read) {
        let buffer;
        try { buffer = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await (await readFile(x.src)).arrayBuffer()); }
        catch { throw new Error(`the sound of ${x.src.split('/').pop()} could not be read for the film`); }
        const a = buffer.getChannelData(0), b = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : a, length = buffer.length, seconds = buffer.duration;
        const known = [...x.gains.keys()].sort((p, q) => p - q);
        const value = (map, s) => { // the number at step s: the nearest known step before it, gliding to the next
          if (!known.length) return map === x.gains ? 1 : 0;
          let lo = 0, hi = known.length - 1;
          if (s <= known[0]) return map.get(known[0]);
          if (s >= known[hi]) return map.get(known[hi]);
          while (hi - lo > 1) { const m = (lo + hi) >> 1; if (known[m] <= s) lo = m; else hi = m; }
          const k = (s - known[lo]) / (known[hi] - known[lo]);
          return map.get(known[lo]) * (1 - k) + map.get(known[hi]) * k;
        };
        for (let i = 0; i < n; i++) {
          const step = first + i / RATE * FPS;
          const t = (x.starts.size ? value(x.starts, step) : 0) + step / FPS;
          if (x.end !== 'loop' && (t < 0 || t >= seconds)) continue;
          const at = fileSecond(step, t - step / FPS, x.end, seconds) * RATE, j = Math.floor(at), f = at - j;
          if (j >= length) continue;
          const j2 = j + 1 < length ? j + 1 : x.end === 'loop' ? 0 : j, g = value(x.gains, step);
          L[i] += (a[j] * (1 - f) + a[j2] * f) * g;
          R[i] += (b[j] * (1 - f) + b[j2] * f) * g;
        }
      }
      for (const x of seen) {
        if (!x.loud) continue;
        let buffer;
        try { buffer = await decode(x.src); } catch { continue; } // a film without sound
        const a = buffer.getChannelData(0), b = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : a, length = buffer.length;
        const seconds = buffer.duration, known = [...x.steps.keys()].sort((p, q) => p - q);
        let k = 0;
        for (let i = 0; i < n; i++) {
          const step = first + i / RATE * FPS;
          while (k + 1 < known.length && known[k + 1] <= step) k++;
          const here = x.steps.get(known[k]), before = k ? x.steps.get(known[k - 1]) : here;
          // a picture is heard as long as it shows: from its step to the next one, the second going on from its own.
          // Its volume comes in over the first 5 ms, so a cut does not click.
          const into = (step - known[k]) / FPS, g = into < 0.005 ? before.volume + (here.volume - before.volume) * into / 0.005 : here.volume;
          if (!(g > 0)) continue;
          let t = filmTime(known[k], here, x.end, seconds) + (step - known[k]) / FPS * here.speed;
          const loop = x.end === 'loop' && seconds > 0;
          if (loop) t = ((t % seconds) + seconds) % seconds; // (a loop goes on from its start within a picture too, not into silence)
          const at = t * RATE, j = Math.floor(at), f = at - j, j2 = loop && j + 1 >= length ? 0 : j + 1;
          if (j < 0 || j >= length || j2 >= length) continue;
          L[i] += (a[j] * (1 - f) + a[j2] * f) * g;
          R[i] += (b[j] * (1 - f) + b[j2] * f) * g;
        }
      }
      for (const c of [L, R]) for (let i = 0; i < n; i++) c[i] = Math.max(-1, Math.min(1, c[i]));
      return { channels: [L, R], rate: RATE };
    },
  };
}

// A WAV file of 16 bits, for beside a sequence of pictures.
export function wavOf({ channels, rate }) {
  const C = channels.length, n = channels[0].length, out = new DataView(new ArrayBuffer(44 + n * C * 2));
  const s = (at, t) => { for (let i = 0; i < 4; i++) out.setUint8(at + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); out.setUint32(4, 36 + n * C * 2, true); s(8, 'WAVE');
  s(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, C, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * C * 2, true); out.setUint16(32, C * 2, true); out.setUint16(34, 16, true);
  s(36, 'data'); out.setUint32(40, n * C * 2, true);
  for (let i = 0, k = 44; i < n; i++) for (let c = 0; c < C; c++, k += 2) out.setInt16(k, Math.round(channels[c][i] * 32767), true);
  return new Uint8Array(out.buffer);
}
