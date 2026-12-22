// bbops live — the names MIDI is kept under in the log of what the visitor gave (see give() in input.js).
// "midi:cc:7" is a knob or fader on any channel, "midi:cc:2:7" the same on channel 2; "midi:note:60" is a key (its velocity, 0 when let go).
// "midi:bend" is the pitch wheel (-1 to 1), "midi:touch" the pressure on the keys after they are down (0 to 1), "midi:poly:60" the same for one key.
// A whole device also has "midi:last" (the last key struck, 0 to 1), "midi:velocity" (how hard), "midi:held" (how many keys are down).
const num = (x, lo, hi) => Math.min(Math.max(Math.round(+x) || 0, lo), hi);
const at = (channel) => { const ch = num(channel, 0, 16); return ch > 0 ? ch + ':' : ''; };
export const MIDI_KINDS = ['cc', 'note', 'bend', 'touch', 'poly'];
export const midiName = (kind, control, channel = 0) => {
  if (kind === 'bend' || kind === 'touch') return `midi:${kind}${num(channel, 0, 16) ? ':' + num(channel, 0, 16) : ''}`;
  const k = kind === 'note' || kind === 'poly' ? kind : 'cc';
  return `midi:${k}:${at(channel)}${num(control, 0, 127)}`;
};

// A whole device: 16 controllers in a row from "first", the keys, the wheel and the pressure.
export const DEVICE_OUTS = [...Array.from({ length: 16 }, (_, i) => 'k' + i), 'last', 'velocity', 'gate', 'bend', 'touch', 'age'];
// Which name each output reads, and how: 'v' the number itself, 'gate' 1 while it is above 0, 'age' the seconds since it came.
export function deviceRead(out, first, channel = 0) {
  const ch = num(channel, 0, 16), c = ch ? ':' + ch : '';
  if (/^k\d+$/.test(out)) return [midiName('cc', num(first, 0, 127) + +out.slice(1), channel), 'v'];
  return { last: [`midi:last${c}`, 'v'], velocity: [`midi:velocity${c}`, 'v'], gate: [`midi:held${c}`, 'gate'], bend: [midiName('bend', 0, channel), 'v'], touch: [midiName('touch', 0, channel), 'v'], age: [`midi:last${c}`, 'age'] }[out];
}
// What the runtime fills for the numbers of a MIDI node: [the number it sets, the name, the number that gets its time or null, the number it falls back to or null].
export function midiReads(type, id, cfg) {
  if (type === 'midiin') return [[`${id}_now`, midiName(cfg.kind, cfg.control, cfg.channel), `${id}_at`, `${id}_value`]];
  return DEVICE_OUTS.map((o) => { const [name] = deviceRead(o, cfg.first, cfg.channel); return [`${id}_${o}`, name, o === 'age' ? `${id}_at` : null, null]; });
}
