// bbops live studio — the context panel: one panel at the left with several views on what you work on.
//
// Three things are kept apart, so that a new view needs none of the others:
//
//   the subject   what is looked at: an output, { flat: [node, out], type, label, fromTitle, from, toTitle?, to?, converts? }.
//                 One follows the selection; the others are pinned and stay.
//   the view      how it is shown: an entry in VIEWS. "fits" says which types of wire it can show, so a new node
//                 gets its views from the type of its outputs and says nothing about them itself.
//   the reader    how the numbers come (reader.js).
//
// Above the view stands the summary of the selected node (now.js), whatever the view is.
//
// Following changes the subject, never the view: the library stays when you click a node. While the panel does not
// show Inspect, a wire you click opens as a small card over the graph, as a quick look; its pin puts it in the panel.

import { createInspector } from './inspect.js';
import { createAudioView } from './audioview.js';
import { createNow } from './now.js';
import { createStates } from './states.js';
import { createValues } from './values.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const NUMBERS = ['value', 'mono', 'vector', 'color', 'points', 'mesh'];
// shape: 'column' stands at the left; 'strip' at the timeline, open beside whatever the column shows.
export const VIEWS = [
  { id: 'browse', title: 'Library', shape: 'column', fits: () => true, help: 'Everything there is to add (Shift+Tab)' },
  { id: 'inspect', title: 'Inspect', shape: 'column', fits: (type) => NUMBERS.includes(type), help: 'What runs through a wire, as numbers: the one you select, and those you pinned' },
  { id: 'states', title: 'States', shape: 'column', fits: () => true, help: 'A Director as a state machine: its states as boxes, its cues as arrows, the state it is in lit. Drag from one state to another to make a cue' },
  { id: 'values', title: 'Values', shape: 'column', fits: () => true, help: 'The values of the project: named numbers or words that every part reads and sets by name (a Page In, a Text with {name}, an Event Out, the host page), with what they are now' },
  { id: 'audio', title: 'Audio', shape: 'column', fits: (type) => type === 'audio', help: 'The sound of an Audio In over the timeline: its waveform, its spectrum and its Bands as boxes you drag' },
  // A strip lies above the line of the timeline and shares its ruler (motion.js); its tab opens and closes it, and a click on another
  // tab closes it too. (The button at the timeline opens it beside the view that is there.)
  { id: 'motion', title: 'Motion', shape: 'strip', fits: (type) => type === 'value', help: 'Every number that moves, as channels over the timeline: keys, Drives, a Conductor, live input, sound. Follows the selection; pin, mute, drag a channel onto a slider' },
];
const readable = (s) => !!s.flat && (!s.type || VIEWS.find((v) => v.id === 'inspect').fits(s.type));
const keyOf = (s) => s.flat?.join('|') || s.from.join('|');

// host: the panel; quick: the card over the graph; reader: reader.js; pick(view): asks the layout to open the panel
// on a view (null: closed); letGo(): no wire selected any more; go(flat): to the node of an output;
// spots: marks a point in the picture (points.js).
// audio: what the Audio view needs (audioview.js). strip: { open(), toggle() } of the Motion strip.
export function createContext({ host, quick, reader, pick, letGo, go, spots, tint = null, renumber = null, audio, strip = null, summary, states: statesIo = null, values: valuesIo = null }) {
  const tabs = el('div', { className: 'ctabs', role: 'tablist', ariaLabel: 'What this panel shows' });
  const inspect = el('div', { className: 'cinspect', id: 'inspect' }), hint = el('p', { className: 'hint', textContent: 'Select a wire or a node to see what comes out of it. Pin it to keep it here while you look at something else.' });
  const sound = el('div', { className: 'cinspect caudio' }), machine = el('div', { className: 'cinspect cmachine' }), named = el('div', { className: 'cinspect cvalues' }), body = { browse: host.querySelector('#library'), inspect, audio: sound, states: machine, values: named };
  const heard = createAudioView(sound, audio);
  host.prepend(el('div', { className: 'rhead' }, tabs, el('span', { className: 'grow' }), el('button', { type: 'button', className: 'rclose', textContent: '×', title: 'Close this panel', ariaLabel: 'Close this panel', onclick: () => pick(null) })));
  const top = el('div', { className: 'cnow' }); host.querySelector('.rhead').after(top);
  host.append(inspect, sound, machine, named);
  const schema = statesIo ? createStates(machine, statesIo) : null, kept = valuesIo ? createValues(named, valuesIo) : null;

  let view = null, active = false, subject = null; // subject: what the selection points at
  const pins = new Map(); // key -> { s, card }
  const card = (root, keep) => createInspector(root, { go: (s) => go(s.flat), spots, tint, renumber, stopRow: statesIo?.stopRow, ...keep });
  const small = card(quick, { onClose: letGo, onPin: pin });
  const followBox = el('div', { className: 'icard follow' }), followed = card(followBox, { onPin: pin });
  inspect.append(followBox, hint);
  // What the summary shows is not said again below it: the card keeps only its numbers per channel (.under in the css).
  const now = createNow(top, { ...summary, reader, onPin: pin, changed: (out, m) => { if (followed.open && covered()) followed.update({ ...out, frame: m.frame, paused: m.paused }); } });
  const covered = () => !!subject && now.subject === subject;

  function pin(s) {
    const key = keyOf(s);
    if (!pins.has(key)) {
      const box = el('div', { className: 'icard' }), c = card(box, { pinned: true, onClose: () => unpin(key) });
      // An output is pinned, not a wire: it stays when the wire goes to another node.
      pins.set(key, { s: { flat: s.flat, from: s.from, fromTitle: s.fromTitle, type: s.type, label: s.label }, card: c, box });
      inspect.append(box);
    }
    if (view === 'inspect') sync(); else pick('inspect');
  }
  function unpin(key) { const p = pins.get(key); if (!p) return; pins.delete(key); reader.stop('pin ' + key); p.box.remove(); sync(); }

  // A card shows a subject and reads it, or lets go of both.
  function use(who, c, s) {
    if (!s) { if (c.open) c.hide(); reader.stop(who); return; }
    c.show(s, readable(s));
    if (readable(s)) reader.read(who, s.flat, c.update); else reader.stop(who);
  }
  // The Audio tab is there only while this level has an Audio In.
  const hasSound = () => Object.values(audio?.level?.()?.g?.nodes || {}).some((n) => n.type === 'audioin' || n.type === 'audiohub');
  let sounding = false;
  function sync() {
    const here = active && view === 'inspect', twin = subject && pins.has(keyOf(subject));
    host.hidden = !view;
    for (const k in body) if (k !== 'browse') body[k].hidden = view !== k; // (the library hides itself, see show() there)
    sounding = hasSound();
    const machines = !!schema?.has();
    tabs.replaceChildren(...VIEWS.filter((v) => (v.id !== 'audio' || sounding || view === 'audio') && (v.id !== 'states' || machines || view === 'states') && (v.shape !== 'strip' || strip)).map((v) => v.shape === 'strip'
      ? el('button', { type: 'button', className: 'strip' + (strip.open() ? ' on' : ''), ariaPressed: String(strip.open()), title: v.help, textContent: v.title, onclick: () => strip.toggle() })
      : el('button', { type: 'button', role: 'tab', className: v.id === view ? 'on' : '', ariaSelected: String(v.id === view), title: v.help, textContent: v.title + (v.id === 'inspect' && pins.size ? ` ${pins.size}` : ''), onclick: () => { if (strip?.open()) strip.toggle(); pick(v.id); } })));
    use('quick', small, active && !here && subject?.to ? subject : null);
    now.show(view && active ? subject : null);
    followBox.classList.toggle('under', covered()); followBox.classList.toggle('all', covered() && subject.type === 'mono');
    if (here && !twin && covered()) { reader.stop('follow'); followed.show(subject, true); } else use('follow', followed, here && !twin ? subject : null);
    for (const [key, p] of pins) use('pin ' + key, p.card, here ? p.s : null);
    for (const [key, p] of pins) p.box.classList.toggle('sel', !!twin && key === keyOf(subject));
    hint.hidden = !!subject || pins.size > 0;
    heard.follow(subject); heard.show(view === 'audio' && active);
    schema?.show(view === 'states' && active);
    kept?.show(view === 'values' && active);
  }
  return {
    pick,
    pin, // keep an output in the Inspect view (the menu of a port)
    // What the layout says: the view that is open (null: none), and whether there is a graph to look at.
    show(v, on) { if (v !== view || on !== active) { view = v; active = on; sync(); } },
    // What the selection points at, or null.
    follow(s) { if (JSON.stringify(s) !== JSON.stringify(subject)) { subject = s; sync(); } else { if (subject && followed.open) followed.show(subject, readable(subject)); if (view && active) now.show(subject); } }, // (its wires may have changed)
    now,
    // Another project: its outputs have other names.
    clear() { now.clear(); for (const key of [...pins.keys()]) unpin(key); },
    get pins() { return [...pins.keys()]; },
    refresh: () => sync(), // the strip opened or closed
    // Draw the Audio view again (the timeline moved, a file was read).
    paint: () => { if (hasSound() !== sounding) sync(); heard.paint(); },
    // The States view: the selected node, what the page says about the Directors, and a graph that changed.
    selected: (id) => schema?.follow(id),
    signals: (m) => schema?.heard(m),
    states: () => { if (!!schema?.has() !== tabs.textContent.includes('States')) sync(); else schema?.draw(); },
    // The Values view: what the page says they are now, and a graph that changed.
    values: (now) => kept?.heard(now),
    valuesChanged: () => kept?.draw(),
  };
}
