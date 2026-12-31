// bbops live studio — the workspace of a Model: shaping it in the picture (plan/modelling-step-2-28-dec-2026.md).
//
// Inside a Model (a Subnet with kind "model", runtime/src/graph/model.js) the picture becomes the place you work in:
//   - modes, by key: 1 Shape (pick, slide, size, blend), 2 Clay (strokes on a Sculpt, plan/modelling-step-3-28-dec-2026.md),
//     3 Paint, 4 Move (pins that bend it), 5 Check (the checks, no hands);
//   - the nodes step back to a fifth of their strength (they come back under the mouse), the strip of steps stays below;
//   - the part under the mouse lights up in lime with its name and size in cm; a click selects it and its node, a click
//     on nothing lets go, a double click on a Model inside this one goes into it;
//   - in Shape: dragging a part slides it over the part it sits on, so it keeps touching (Shift: along one axis, Ctrl:
//     snap to steps of 5 cm, the middle of another part, the mirror plane); the wheel over the selected part sizes it,
//     Alt + wheel sets its blend; a lime ring at the seam with what it sits on is the blend in the hand (drag outward:
//     softer), and a number typed while dragging is taken with Enter. W or G shows the arrows of the selected part, R
//     turns it by dragging, J shows three rings that turn it around one axis each, S hides or shows its size handles
//     (the handles of studio/gizmo.js, which this reuses);
//   - in Shape, the draw buttons: a ball, a box or a cylinder as large as the drag, or an outline (modeloutline.js) that
//     swells into a soft part (a Shape 3D on "outline"): begun on a part it grows out of the surface, begun on nothing it
//     faces the view; Ctrl cuts in. The selected outline shows its points, and a drag moves one;
//   - in Clay: a ring on the surface is the brush; a drag is a stroke on the Sculpt of the Model (one is put at the end of
//     its trunk with the first stroke) with the brush of its key: A add, X carve, S smooth, I inflate, P pinch, F flatten,
//     G groove, D drag. Shift smooths for as long as it is held, Ctrl turns the brush round (add carves, inflate shrinks),
//     "mirror" in the bar makes every stroke on both sides of the middle. [ ] and the wheel size the brush, Alt + wheel
//     sets its strength, a pen gives its pressure. Every stroke is one line of "strokes". (The letters are per mode: G, S
//     and X mean the arrows, the size handles and no snapping only in Shape.)
// Every hand writes a slider of a node (x, y, z, width, height, depth, turn, tilt, the blend of an input of a Volume
// Combine), with one step to go back per gesture, so an agent reads and makes the same edits from the graph file.

import { typing } from './menu.js';
import { MATERIALS, clayTint } from './modelsay.js';
import { alongLine, dot, eyeOf, onPlane, plus, turned } from './view3d.js';
import { placeOf as cmPlace } from '../runtime/src/graph/modelcm.js';
import { snapAxes, solidAlong, planeTarget, reachAlong, snapPlace, words as snapWords, held as keysHeld } from './snap.js';
import { SHAPE_HANDLES } from '../runtime/src/graph/shapehandles.js';
import { clayOf } from '../runtime/src/graph/model.js';
import { dabsOf, dabLine, PAINT_N, PAINT_MATS, GLOW_MAT } from '../runtime/src/graph/partpaint.js';
import { NODES } from '../runtime/src/graph/nodes.js';
import { poseOf } from '../runtime/src/graph/model.js';
import { behavioursOf, CHIPS, CHIP_KINDS } from '../runtime/src/graph/behave.js';
import { skeletonOf, bonesText, bonesOf, pinsText, pinsOf, poseFor, poseRead, restOf, bentOf, tracksOf, tracksText, pinsAt, movedBy, PIN_PORTS } from './modelpose.js';
import { RATE } from '../runtime/src/graph/pose.js';
import { poseText } from '../runtime/src/graph/pose.js';
import { strokeOf, strokesOf, clayDabs, clayHit, NEAR_BRUSHES } from '../runtime/src/graph/sculptstrokes.js';
import { clayReader } from '../runtime/src/graph/sculptread.js';
import { partOf, fitted } from './modeloutline.js';
import { pictureParts, pixelsOf, PICTURE_KNOBS } from './pictureoutline.js';
import { anchorsOf, writePen } from '../runtime/src/graph/draw.js';
import { cm, sizeWords, partsOf, placeParams, pick, supportOf, slide, seamOf, ringAround, sdf, normal, pxToUnits, unitsToPx, modelFacts, uprightTo, unturned } from './modelparts.js';

const NS = 'http://www.w3.org/2000/svg';
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((x) => x / l); };
const sv = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
// The modes in the order of the work: shape it, sculpt it, paint it, move it, check it (B on bbops.live, 30 Dec: Look as
// "3" after 5 was odd, and what it was for was not clear). tip: the one line of the button; hint: the line under the bar
// the first time a mode is entered (Move has its own, always).
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
export const GESTURE = MAC ? 'Ctrl + Option + drag' : 'Alt + right-drag';
export const MODES = [{ key: '1', id: 'shape', word: 'Shape', tip: 'place, slide and size the parts',
  title: 'Shape (1): place, slide and size the parts. Pick a part, slide it over the surface, size it with the wheel, blend it with Alt + wheel or the ring',
  hint: 'Shape: click a part to pick it, drag it over the surface, the wheel sizes it · Esc: back to the studio' },
  { key: '2', id: 'clay', word: 'Clay', tip: 'sculpt the surface with brushes',
    title: `Clay (2): sculpt the surface with brushes. Drag over the surface; A add, X carve, S smooth, I inflate, P pinch, F flatten, G groove, D drag; Shift smooths for a moment, Ctrl turns the brush round; ${GESTURE} sets size (left, right) and strength (up, down); [ ] or the wheel size it, Alt + wheel its strength`,
    hint: `Clay: drag over the surface to add, X carves, S smooths; ${GESTURE}: size and strength` },
  { key: '3', id: 'paint', word: 'Paint', tip: 'colours and materials',
    title: `Paint (3): colours and materials. Click a part for its colours, click it again for its material; V a brush (spot, stripe, fill), ${GESTURE} sets size (left, right) and softness (up, down), the wheel its size, Shift fully soft, Ctrl rubs out; the dropper takes a colour off a part`,
    hint: `Paint: click a part for its colours, again for its material; V a brush, ${GESTURE}: size and softness` },
  { key: '4', id: 'move', word: 'Move', tip: 'pins that bend it, and loops',
    title: 'Move (4): pins that bend it, and loops. Click the figure for a pin and drag it, and the figure bends as rubber; the pin button in its row makes it hold (red) or pull (lime); hold R or press Record and drag a pin for a loop; Ctrl + click takes a pin off' },
  { key: '5', id: 'check', word: 'Check', tip: 'loose parts, thinnest place, size, closed, on the floor, symmetric',
    title: 'Check (5): what is loose, thin, open, off the floor or not symmetric, and the size; nothing changes here (turn around it with Alt + drag, pick a part to read its size)',
    hint: 'Check: read the list; a ! is something to fix before it is printed or shown' }];


// api: active() whether the workspace is open (a Model is the level shown, in the graph, not playing, behind the nodes);
// editor(), def(node), host (the element of the handles), graph (the element of the nodes), frame() (the canvas in the
// host, as gizmo.js has it), view(id) (the camera a node is seen through), now(id, node), set(id, k, v), done(id),
// wired(id, k) whether a wire or a Drive moves that slider, nav(m) (the view camera), building(), changed(on) (the
// workspace opened or closed), redraw() (the handles of gizmo.js).
export function createModelSpace(api) {
  let marks = []; // (the faint dots of the parts that are not selected, where draw put them: [{ id, x, y }])
  let mode = 'shape', arrows = false, turning = false, rings = false, sizes = true, was = false, wasLite = false, drawing = null;
  let takesSaid = '';
  let hover = null, drag = null, typed = null, wheelRun = null, cursor = null;
  let flashIds = new Set(), flashUntil = 0;
  const brush = { radius: 4, strength: 0.5, kind: 'add', mirror: false };
  let twins = true; // auto mirror: an outline drawn onto a part in the middle, away from the middle, gets a twin that follows it
  const light = { lock: false }; // (L: the quick light of the workspace held, also when nothing moves: runtime/src/graph/worklight.js)
  // The brushes of Clay by key (sculptstrokes.js), and their words; those that Ctrl turns round, and how.
  const KINDS = { a: 'add', x: 'carve', s: 'smooth', i: 'inflate', p: 'pinch', f: 'flatten', g: 'groove', d: 'drag' };
  const ROUND = { add: 'carves', carve: 'adds', inflate: 'shrinks', pinch: 'spreads', groove: 'makes a ridge' };
  const svg = sv('svg', { class: 'modelspace' });
  const tag = el('div', { className: 'modeltag', hidden: true });
  const bar = el('div', { className: 'modelbar', hidden: true, role: 'group', ariaLabel: 'Modes of the Model' });
  const busy = el('span', { className: 'cooking', textContent: 'cooking…', hidden: true });
  const look = el('div', { className: 'modellook', hidden: true, role: 'status', ariaLabel: 'Checks of the model' });
  // the line under the bar: what a mode is for, the first time it is entered (and always in Move: how pins work)
  const hint = el('div', { className: 'modelhint', hidden: true, role: 'status' });
  api.host.append(svg, tag, bar, look, hint);
  const buttons = MODES.map((m) => {
    const b = el('button', { type: 'button', disabled: !!m.later, title: m.title }, el('kbd', { textContent: m.key }), el('span', { textContent: m.word }), m.later ? el('small', { textContent: 'later' }) : '');
    b.dataset.mode = m.id; b.onclick = () => setMode(m.id); return b;
  });
  // Draw a part: choose a shape, then click and drag on the model (the drag is its size; Ctrl: it cuts).
  const DRAWN = [['sphere', 'Ball', '<circle cx="12" cy="12" r="7"/>'], ['box', 'Box', '<rect x="5" y="5" width="14" height="14" rx="2"/>'], ['cylinder', 'Cylinder', '<ellipse cx="12" cy="6.5" rx="6.5" ry="2.5"/><path d="M5.5 6.5v11c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-11"/>'], ['outline', 'Outline', '<path d="M7 16c-3-3-2-9 3-10s9 2 8 7-4 3-6 5-3 1-5-2z"/>']];
  const draws = DRAWN.map(([shape, word, icon]) => {
    const b = el('button', { type: 'button', className: 'draw', title: shape === 'outline' ? 'Draw an outline: it swells into a soft part, thin where it is thin. Begun on the model it grows out of the surface, begun on nothing it stands in the plane of the view (Ctrl when you let go: it cuts in). Again or Escape: stop drawing' : `Draw a ${word.toLowerCase()}: click and drag on the model, the drag is its size (Ctrl when you let go: it cuts in). Again or Escape: stop drawing`, innerHTML: `<svg viewBox="0 0 24 24">${icon}</svg>` });
    b.dataset.shape = shape; b.onclick = () => { drawing = drawing === shape ? null : shape; mode = 'shape'; draw(); }; return b;
  });
  // Clay: the brush, and mirror (both sides of the middle, as a Volume Deform with mirror does)
  const kinds = Object.entries(KINDS).map(([k, kind]) => {
    const b = el('button', { type: 'button', className: 'kind', title: `${kind[0].toUpperCase() + kind.slice(1)} (${k.toUpperCase()})${ROUND[kind] ? `; with Ctrl it ${ROUND[kind]}` : ''}` }, el('kbd', { textContent: k.toUpperCase() }), el('span', { textContent: kind }));
    b.dataset.kind = kind; b.onclick = () => { brush.kind = kind; draw(); }; return b;
  });
  // Clay of a colour: an "add" stroke takes the colour of the Paint brush, and its material (modelsay.js clayTint)
  let clayColour = false;
  const tintClay = el('button', { type: 'button', className: 'kind tint', title: 'Colour: clay that is added takes the colour of the Paint brush (3), and its material when it carries one: metal balls on clay' }, el('span', { textContent: 'colour' }));
  tintClay.onclick = () => { clayColour = !clayColour; tintClay.classList.toggle('on', clayColour); say(clayColour ? `Added clay is ${paint.mat ? PAINT_MATS[paint.mat - 1][0] + ' ' : ''}${hex(paint.colour)} (the Paint brush)` : 'Added clay takes the colour of the part under it'); };
  const mirrored = el('button', { type: 'button', className: 'kind mirror', title: 'Mirror: every stroke also on the other side of the middle' }, el('span', { textContent: 'mirror' }));
  mirrored.onclick = () => { brush.mirror = !brush.mirror; draw(); };
  const twinned = el('button', { type: 'button', className: 'kind mirror twins on', title: 'Auto mirror: an outline drawn onto a part in the middle, on one side, gets a twin on the other side that follows every change of it' }, el('span', { textContent: 'mirror' }));
  twinned.onclick = () => { twins = !twins; draw(); };
  // Paint (partpaint.js): five colours of the scene and a dropper, the brushes, and on a second click the materials.
  const PAINT_BRUSHES = [['spot', 'Spot', 'a dab where you press, and one more wherever the drag goes on'], ['stripe', 'Stripe', 'a line of paint along the drag'], ['fill', 'Fill', 'a click colours the whole part']];
  const MATS = MATERIALS; // (the five of the part card, also the sentence "material arm metal": modelsay.js)
  // soft: the edge of a dab as a share of its size (0.2: the outer fifth fades out; Shift: 0.7), set with the gesture
  const paint = { brush: null, colour: [0.867, 1, 0.459], r: 4, soft: 0.2, picking: false, mats: false, mat: 0 };
  function brushOn() { return mode === 'clay' || (mode === 'paint' && !!paint.brush && paint.brush !== 'fill' && !paint.picking); }
  const swatches = el('span', { className: 'swatches' });
  const dropper = el('button', { type: 'button', className: 'kind dropper', title: 'Dropper: click a part and its colour there is the colour of the brush' }, el('span', { textContent: 'pick' }));
  dropper.onclick = () => { paint.picking = !paint.picking; draw(); };
  // The material the brush carries besides its colour (partpaint.js PAINT_MATS): a click goes round; 0 is colour only.
  const brushMat = el('button', { type: 'button', className: 'kind brushmat', title: 'What the brush paints besides its colour: colour only, a dab of matte, gloss, metal or glass that lies over the material of the part, or glow, which gives light in its colour (B on bbops.live, 30 Dec: metal balls, gloss on clay)' }, el('span', { textContent: 'colour' }));
  brushMat.onclick = () => { paint.mat = (paint.mat + 1) % (PAINT_MATS.length + 1); brushMat.firstChild.textContent = paint.mat ? PAINT_MATS[paint.mat - 1][0] : 'colour'; brushMat.classList.toggle('on', paint.mat > 0); if (!paint.brush) paint.brush = 'spot'; draw(); };
  const paintKinds = PAINT_BRUSHES.map(([id, word, title]) => { const b = el('button', { type: 'button', className: 'kind', title: `${word} (V): ${title}` }, el('span', { textContent: word.toLowerCase() })); b.dataset.brush = id; b.onclick = () => { paint.brush = paint.brush === id ? null : id; draw(); }; return b; });
  const mats = MATS.map(([id, word, params]) => { const b = el('button', { type: 'button', className: 'kind mat', title: `${word}: the material of the selected part` }, el('span', { textContent: word.toLowerCase() })); b.dataset.mat = id; b.onclick = () => material(params, word); return b; });
  const wallBtn = el('button', { type: 'button', className: 'kind wall', title: 'Wall: the wall of the hole this cutter makes takes its colour (the colour row picks it)' }, el('span', { textContent: 'wall' }));
  wallBtn.onclick = () => { const id = api.editor().selected, p = parts().find((q) => q.id === id); if (!p) return; const on = String(p.param('holewall') ?? 'off') !== 'on'; api.set(id, 'holewall', on ? 'on' : 'off'); api.done(id); say(on ? `The wall of the hole of ${nameOf(p)} in its colour` : `The wall of the hole of ${nameOf(p)} as what it cuts`); draw(); };
  const matRow = el('span', { className: 'kinds mats' }, ...mats, wallBtn);
  // A picture (dropped on the workspace, or chosen here): its outline a body that swells, its colours parts of their
  // own on its front (pictureoutline.js), with its knobs while those parts are there.
  const choose = el('input', { type: 'file', accept: 'image/*', hidden: true });
  choose.onchange = () => { const f = choose.files[0]; choose.value = ''; if (f) picture(f); };
  const fromPicture = el('button', { type: 'button', className: 'draw picture', title: 'From a picture: a drawing, a photo or a made picture becomes parts. Its outline swells into a soft body (alpha, or cut from the colour of its border), its colour regions into parts of their own colour on its front. Or drop a picture on the workspace', innerHTML: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 16l5-5 4 4 2-2 5 5"/><circle cx="15.5" cy="9.5" r="1.5"/></svg>' });
  fromPicture.onclick = () => choose.click();
  // the brush in the hand as numbers (its size, and its softness or strength), and the tip of the gesture in a corner
  const brushNow = el('span', { className: 'brushnow', title: `The brush in the hand: ${GESTURE} over the picture sets its size (left, right) and its softness or strength (up, down); the wheel or [ ] its size` });
  const brushTip = el('div', { className: 'modeltip', hidden: true, textContent: `${GESTURE}: size and ${'softness'}` });
  // The suite (B on bbops.live, 30 Dec: "a button fest"): inside a Model the studio steps away, and only the picture,
  // this bar and a narrow panel of the selected part stay (studio.css, body.suite). Three knobs at the end bring back what
  // is needed now and then: all the parameters, the nodes, and the way out (Esc, as before).
  const suiteKnob = (cls, text, title, run) => { const b = el('button', { type: 'button', className: `suite ${cls}`, textContent: text, title }); b.onclick = (e) => { e.stopPropagation(); run(b); }; return b; };
  const allParams = suiteKnob('params', 'Parameters', 'Every parameter of the selected part, in the panel of the studio (again: away)', (b) => { b.classList.toggle('on', document.body.classList.toggle('suite-full')); });
  const toStudio = el('button', { type: 'button', className: 'modelback', title: 'Back to the studio (Esc: first the selection, then out)' }, el('span', { textContent: '← Studio' }), el('kbd', { textContent: 'Esc' }));
  toStudio.onclick = (e) => { e.stopPropagation(); const ed = api.editor(); if (ed?.level.path.length) ed.leave(); };
  toStudio.addEventListener('pointerdown', (e) => e.stopPropagation());
  // The top: only the five modes. The left: every tool of this mode, in named groups. The right: the
  // selected part, its size and (in Paint) its materials, and Parameters for every knob of it.
  // An agent that follows this file (api.agent): a quiet mark in the bar, no field to type in; lilac while it is at work.
  const agentMark = el('span', { className: 'agentmark', hidden: true, title: 'An agent is connected: it writes this file, its steps have a lilac edge in the strip and wait while you drag, and it sees the mode, the part you chose and the part under the pointer' }, el('i'), el('span', { textContent: 'agent' }));
  bar.append(...buttons, busy, agentMark);
  const rail = el('div', { className: 'modelrail', role: 'toolbar', ariaLabel: 'The tools of this mode' });
  let railKey = '', railAt = '', partAt = '';
  for (const t of ['pointerdown', 'wheel', 'dblclick']) rail.addEventListener(t, (e) => e.stopPropagation());
  const partCard = el('div', { className: 'modelpart', hidden: true, role: 'group', ariaLabel: 'The selected part' });
  const partName = el('b'), partSize = el('small');
  partCard.append(partName, partSize, matRow, allParams);
  for (const t of ['pointerdown', 'wheel', 'dblclick']) partCard.addEventListener(t, (e) => e.stopPropagation());
  api.host.append(rail, partCard, toStudio, choose);
  // Every tool of a mode in sight, in a few groups with a name (B, 30 Dec: "more" with two things under it was not
  // clear). cls: how a group lays out its tools (icons in a row, the brushes of Clay in two columns).
  const group = (word, cls, ...tools) => el('div', { className: `railgroup ${cls}`, role: 'group', ariaLabel: word }, el('small', { className: 'raillabel', textContent: word }), el('div', { className: 'railtools' }, ...tools));
  twinned.firstChild.textContent = 'auto mirror'; mirrored.firstChild.textContent = 'mirror'; tintClay.firstChild.textContent = 'paint colour';
  const RAIL = {
    shape: [group('Draw a part', 'icons', ...draws, fromPicture), group('Options', 'list', twinned)],
    clay: [group('Brush', 'two', ...kinds), group('Options', 'list', mirrored, tintClay)],
    paint: [group('Colour', 'list', swatches, dropper), group('Brush', 'list', ...paintKinds), group('Carries', 'list', brushMat)],
  };
  function drawRail(on) {
    const groups = (on && RAIL[mode]) || [];
    const k = `${on} ${mode}`;
    if (k !== railKey) { railKey = k; rail.replaceChildren(...groups, brushNow); }
    const first = groups;
    rail.hidden = !on || !first.length;
    toStudio.hidden = !on;
    if (on && !rail.hidden) {
      const f = F(), top = Math.max(f.t + 56, bar.offsetTop + bar.offsetHeight + (hint.hidden ? 12 : 40)), k = `${f.l} ${f.t} ${f.w} ${f.h} ${top} ${rail.offsetHeight} ${heldNow()}`;
      if (k !== railAt) { railAt = k; const ys = []; for (let y = top; y <= top + (rail.offsetHeight || 200); y += 24) ys.push(y); const room = freeRoom(f, ys); rail.style.left = `${room.l + 6}px`; rail.style.top = `${top}px`; }
    }
    if (on) { const f = F(); toStudio.style.left = `${f.l + 10}px`; toStudio.style.top = `${f.t + 10}px`; }
    // the part card: the selected part, at the right
    const p = on && mode !== 'check' && mode !== 'move' && parts().find((q) => q.id === api.editor()?.selected);
    partCard.hidden = !p;
    if (p) {
      const name = nameOf(p), size = sizeWords(p);
      if (partName.textContent !== name) partName.textContent = name; if (partSize.textContent !== size) partSize.textContent = size;
      matRow.hidden = mode !== 'paint';
      const f = F(), top = Math.max(f.t + 56, bar.offsetTop + bar.offsetHeight + (hint.hidden ? 12 : 40)), k = `${f.l} ${f.t} ${f.w} ${f.h} ${top} ${partCard.offsetHeight} ${heldNow()}`;
      if (k !== partAt) { partAt = k; const ys = []; for (let y = top; y <= top + (partCard.offsetHeight || 120); y += 24) ys.push(y); const room = freeRoom(f, ys, f.l + f.w - 60); partCard.style.left = `${room.r - 6}px`; partCard.style.top = `${Math.max(top, room.t + 8)}px`; }
    }
  }
  api.host.append(brushTip);
  const pic = { img: null, name: '', stamp: '', made: [], knobs: Object.fromEntries(Object.entries(PICTURE_KNOBS).map(([k, d]) => [k, d.v])), run: null };
  const picNote = el('small', { className: 'picnote' });
  const picKnobs = Object.entries(PICTURE_KNOBS).map(([k, d]) => {
    const value = el('output', { textContent: String(d.v) });
    const input = el('input', { type: 'range', min: d.min, max: d.max, step: d.step, value: d.v, title: d.help });
    input.dataset.knob = k;
    input.oninput = () => { pic.knobs[k] = +input.value; value.textContent = input.value; clearTimeout(pic.run); pic.run = setTimeout(makePicture, 150); };
    return el('label', { title: d.help }, el('span', { textContent: d.word }), input, value);
  });
  const picDone = el('button', { type: 'button', textContent: 'Done', title: 'Keep these parts (the knobs go; one step back still takes them away)' });
  picDone.onclick = () => { pic.made = []; pic.img = null; draw(); };
  const picPanel = el('div', { className: 'modelpic', hidden: true, role: 'group', ariaLabel: 'Parts from a picture' }, el('b', { className: 'picname' }), ...picKnobs, picNote, picDone);
  for (const t of ['pointerdown', 'wheel', 'dblclick']) picPanel.addEventListener(t, (e) => e.stopPropagation());
  api.host.append(picPanel);
  // The recordings of Move (hold R and drag a pin): a row each, with its line in time and what it plays like.
  const takes = el('div', { className: 'modeltakes', hidden: true, role: 'group', ariaLabel: 'Pins: their behaviours and recordings' });
  for (const t of ['pointerdown', 'wheel', 'dblclick']) takes.addEventListener(t, (e) => e.stopPropagation());
  api.host.append(takes);
  // (the parts of this picture as the graph has them now, also after a step back: each holds the stamp of the drop)
  const madeNow = () => { const g = api.editor()?.graph; return pic.stamp && g ? Object.keys(g.nodes).filter((id) => g.nodes[id].picture === pic.stamp) : []; };
  // at: where it was let go (clientX, clientY): on a part it lands there on its surface, on nothing in the middle
  async function picture(file, at = null) {
    try { pic.img = await pixelsOf(file); } catch { say(`${file.name || 'That'} is no picture this browser can read`); return; }
    pic.name = String(file.name || 'picture').replace(/\.[^.]+$/, '');
    pic.on = null; mode = 'shape'; drawing = null;
    const got = at && api.active() ? under(at) : null;
    if (got?.part && got.Q && !got.part.model) { const big = Math.max(...got.part.h) * 2; pic.on = { O: got.Q, N: normal(got.part, got.Q), size: Math.min(60, Math.max(6, big * 0.6)), near: got.part.of || null, name: nameOf(got.part) }; }
    pic.made = []; pic.stamp = `${pic.name}#${Date.now().toString(36)}`; mode = 'shape'; drawing = null;
    makePicture();
  }
  function makePicture() {
    if (!pic.img || !api.active()) return;
    pic.made = madeNow();
    const f = F(), got = pictureParts(pic.img, pic.knobs, { wh: WH(f), ...(pic.on ? { on: pic.on, size: pic.on.size } : {}) });
    picPanel.querySelector('.picname').textContent = `From ${pic.name}`;
    if (got.empty) { pic.made = api.swapParts(pic.made, []); picNote.textContent = `Nothing is left after the cut${got.how === 'key' ? ': lower Cut' : ''}`; draw(); return; }
    const list = got.parts.map((params, i) => ({ node: { type: 'shape3d', title: i ? `${pic.name} ${i}` : pic.name, picture: pic.stamp, params }, how: { op: 'union', blend: Math.round(unitsToPx(params.width * 0.06, HPX(f)) * 10) / 10, near: pic.on?.near || null } }));
    pic.made = api.swapParts(pic.made, list);
    picNote.textContent = `${pic.made.length} ${pic.made.length === 1 ? 'part' : 'parts'}, ${pic.on ? `on ${pic.on.name}, ` : ''}cut by ${got.how === 'alpha' ? 'its alpha' : 'the colour of its border'}${pic.made.length < list.length ? '; every input of the Volume Combine is taken' : ''}`;
    if (pic.made[0]) api.editor().select(pic.made[0]);
    draw();
  }

  // ---------------------------------------------------------------- what is where
  const F = () => api.frame();
  // (the lists look again for their free room once a second, by elementFromPoint along their height: some 150 ms of the
  // main thread each time on a slow laptop, a hitch in a stroke. While a hand is down they stay where they are.)
  const heldNow = () => (drag ? 'held' : Math.floor(performance.now() / 1000));
  // The bar of the modes in the free room at the top of the picture: between the pills of the studio on the left and on
  // the right of the top bar (never under them), and on two lines or more where it does not fit on one.
  let barAt = '', barSaw = null, tipAt = '';
  function placeBar(f) {
    const pr = (id) => { const e = document.getElementById(id); if (!e || e.hidden || !e.offsetParent) return ''; const r = e.getBoundingClientRect(); return `${r.left | 0},${r.top | 0},${r.width | 0},${r.height | 0}`; };
    const was = `${innerWidth} ${innerHeight} ${f.l} ${f.t} ${f.w} ${pr('nodefloat')} ${pr('pinfloat')} ${document.body.className} ${mode} ${!!paint.brush} ${bar.scrollWidth}`;
    if (was === barAt && bar.style.maxWidth) return;
    barAt = was;
    const host = bar.offsetParent?.getBoundingClientRect() || { left: 0, top: 0 }, mid = f.l + f.w / 2 + host.left;
    // (what lies over the picture along the band the bar takes, from its top down to as low as it may wrap: anything that
    // is not the picture, the graph or this workspace; the parameter panel at either side too, B on bbops.live, 30 Dec)
    const mine = [bar, hint, tag, look, takes, picPanel, rail, partCard, toStudio];
    const ui = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && !mine.some((m) => m.contains(e)) && !e.closest('#stage, #gizmos, #graph, .gizmos'); };
    const band = (top, low) => { let l = f.l + host.left + 8, r = f.l + f.w + host.left - 8;
      for (let y = top; y <= low; y += 12) { for (let x = mid; x > l; x -= 8) if (ui(x, y)) { l = x + 12; break; } for (let x = mid; x < r; x += 8) if (ui(x, y)) { r = x - 12; break; } }
      return [l, r]; };
    const y0 = host.top + f.t + 14;
    let [left, right] = band(y0, y0 + 40);
    // (where it wraps onto more lines there, the band of those lines too)
    for (let k = 0; k < 2; k++) { const need = Math.ceil([...bar.children].reduce((a, e) => a + (e.offsetWidth ? e.offsetWidth + 2 : 0), 0) / Math.max(right - left, 120)) * 36 + 10; [left, right] = band(y0, y0 + Math.min(need, 160)); }
    const room = right - left;
    barSaw = { y0, left, right, room, host: [host.left, host.top], f: [f.l, f.t, f.w], panel: pr('nodefloat') };
    // (too little room between them: below them, over the whole width)
    if (room < 260) { const [l, r] = band(y0 + 48, y0 + 200); bar.style.left = `${(l + r) / 2 - host.left}px`; bar.style.top = `${f.t + 58}px`; bar.style.maxWidth = `${Math.max(r - l, 200)}px`; return; }
    bar.style.left = `${(left + right) / 2 - host.left}px`; bar.style.top = `${f.t + 10}px`; bar.style.maxWidth = `${room}px`;
    // (as it lies now: down to its real lower edge, again where something lies there)
    const low = bar.getBoundingClientRect().bottom, [l2, r2] = band(y0, low);
    if (r2 - l2 < room - 4 && r2 - l2 >= 200) { bar.style.left = `${(l2 + r2) / 2 - host.left}px`; bar.style.maxWidth = `${r2 - l2}px`; const [l3, r3] = band(y0, bar.getBoundingClientRect().bottom); if (r3 - l3 < r2 - l2 - 4 && r3 - l3 >= 200) { bar.style.left = `${(l3 + r3) / 2 - host.left}px`; bar.style.maxWidth = `${r3 - l3}px`; } }
  }

  // A Model in cm (runtime/src/graph/modelcm.js): its level is a space of its own, as a square canvas 100 cm tall, that
  // stands on the canvas at the place and the scale of the Model. Everything here works in that space (so a drag, a
  // snap, a size and a blend are in cm whatever the canvas is); only the eye goes between it and the canvas.
  const cmOf = () => { const o = api.editor()?.level?.owner; return o?.space === 'cm' ? cmPlace(o) : null; };
  const WH = (f) => (cmOf() ? 1 : f.w / Math.max(f.h, 1)); // the width over the height of the space of the level
  const HPX = (f) => (cmOf() ? 100 : f.css[1]); // how many of its pixels it is tall (a blend in pixels is then in cm)
  const parts = () => { const ed = api.editor(), f = F(); return partsOf(ed.graph, (n) => api.def(n), WH(f), (id, n) => api.now(id, n)); };
  const eyeFor = (ps) => {
    // (a Model of loose clay only has no parts: its Sculpt is seen through the same camera)
    const at = ps.length ? ps[0].id : clayOf(api.editor().graph), v = at ? api.view(at) : null, base = v && !v.flat && !v.lost ? eyeOf(v.cam) : null, m = base && cmOf();
    if (!m) return base;
    const f = F(), O = [(m.x - 50) * (f.w / Math.max(f.h, 1)), m.y - 50, m.z], k = m.scale;
    return { look: base.look,
      to(P) { const t = base.to(plus(O, P, k)); return t && { at: t.at, s: t.s * k }; },
      ray(at) { const r = base.ray(at); return { ...r, o: plus(r.o, O, -1).map((q) => q / k), d: r.d.map((q) => q / k) }; } };
  };
  const toScreen = (f, at) => [f.l + f.w / 2 + (at[0] / 100) * f.h, f.t + f.h / 2 + (at[1] / 100) * f.h];
  const rayAt = (f, eye, p) => eye.ray([((p[0] - f.l - f.w / 2) / f.h) * 100, ((p[1] - f.t - f.h / 2) / f.h) * 100]);
  const local = (e, f) => [e.clientX - f.ox, e.clientY - f.oy];
  const inFrame = (f, p) => p[0] >= f.l && p[0] <= f.l + f.w && p[1] >= f.t && p[1] <= f.t + f.h;
  const nameOf = (p) => p.title || (p.model ? api.editor().graph.nodes[p.id]?.title || 'Model' : p.shape[0].toUpperCase() + p.shape.slice(1));
  function under(e) {
    const f = F(), p = local(e, f);
    if (!inFrame(f, p)) return null;
    const ps = parts(), eye = eyeFor(ps);
    if (!eye) return null;
    const ray = rayAt(f, eye, p), posed = mode === 'move' && poseNow(), got = posed ? bentPick(ps, ray, posed) : pick(ps, ray);
    if (mode === 'move') return got && { ...got, ps, eye, f, p };
    if (mode === 'clay') { const c = onClay(got, ps, ray, f); return c && { ...c, ps, eye, f, p }; }
    // Near the faint dot of another part (draw): that part, also when it lies inside another or is cut away; never over
    // the selected part, which keeps its wheel, its slide and its seam.
    const sel = api.editor().selected, R = matchMedia('(pointer: coarse)').matches ? 22 : 9;
    const near = got?.part.id === sel ? null : marks.filter((m) => m.id !== got?.part.id && Math.hypot(m.x - p[0], m.y - p[1]) <= R).sort((a, b) => Math.hypot(a.x - p[0], a.y - p[1]) - Math.hypot(b.x - p[0], b.y - p[1]))[0];
    // (a ray through the dot that misses the part itself, such as a cutter seen edge on: it is taken, not slid)
    const only = near && (pick(ps.filter((q) => q.id === near.id), ray) || { part: ps.find((q) => q.id === near.id), t: null, Q: null, mark: true });
    if (only?.part) return { ...only, ps, eye, f, p };
    // (a twin of auto mirror is taken as the part it follows: that one leads)
    const lead = got?.part.mirrorOf && ps.find((q) => q.id === got.part.mirrorOf);
    return got && { ...got, ...(lead ? { part: lead, twin: true } : null), ps, eye, f, p };
  }
  // In Clay the ring lies on the clay: the shapes with every add and carve of the strokes so far (sculptstrokes.js). What
  // only the page works out (smooth, pinch, flatten, drag) is read back from it once after such a stroke (clayRead,
  // runtime/src/graph/sculptread.js): where it kept a brick the ring reads that, and the strokes drawn since on top.
  let clayWas = null, clayRead = null, clayAsk = null, reads = 0;
  const nearIn = (text) => strokesOf(text).some((q) => NEAR_BRUSHES.includes(q.brush));
  function readClay(id, text) {
    if (clayAsk === text) return;
    clayAsk = text;
    let tries = 0;
    const again = async () => {
      if (clayAsk !== text || ++tries > 100) return;
      const g = api.editor().graph, now = String(g.nodes[id]?.params?.strokes ?? '');
      if (now !== text) return;
      if (api.building() || (api.cooking?.() || []).length) { setTimeout(again, 150); return; }
      const r = await api.clay?.(id);
      if (!r) { setTimeout(again, 150); return; }
      if (r.strokes !== text) return;
      clayRead = { id, text, at: clayReader(r) }; clayWas = null; reads++; draw();
    };
    setTimeout(again, 100);
  }
  function onClay(got, ps, ray, f) {
    const g = api.editor().graph, id = clayOf(g), text = id ? String(g.nodes[id]?.params?.strokes ?? '') : '', wh = WH(f);
    if (id && nearIn(text) && clayRead?.text !== text && !drag) readClay(id, text);
    const read = clayRead?.id === id && clayRead.text && text.startsWith(clayRead.text) ? clayRead : null, since = read ? text.slice(read.text.length).trim() : text;
    if (clayWas?.text !== text || clayWas.wh !== wh || clayWas.read !== read) clayWas = { text, wh, read, dabs: clayDabs(since, wh), reach: strokesOf(text).reduce((a, q) => Math.max(a, +q.radius || 0), 0) };
    const dabs = clayWas.dabs, grow = Math.max(dabs.reduce((a, q) => Math.max(a, q[3]), 0), read ? clayWas.reach : 0);
    if (!dabs.length && !read && (got || !id || ps.some((q) => !q.cuts))) return got && { ...got, N: normal(got.part, got.Q) };
    // (a Sculpt with nothing in is a lump of clay in the middle, "lump" across: sculpt.js)
    const adds = ps.filter((q) => !q.cuts), lump = Math.max(+(g.nodes[id]?.params?.lump ?? 40), 1) * 0.5;
    const first = adds.length ? (Q) => Math.min(...adds.map((q) => sdf(q, Q))) : (Q) => Math.hypot(...Q) - lump;
    const base = read ? (Q) => read.at(Q) ?? first(Q) : first, d = ray.d.map((v) => v / Math.hypot(...ray.d));
    const near = got ? got.t - 2 * grow : 0, hit = clayHit(ray.o, d, base, dabs, near, got ? got.t + 2 * grow : near + 400);
    if (!hit) return null;
    const part = got?.part || adds.reduce((a, q) => (!a || sdf(q, hit.Q) < sdf(a, hit.Q) ? q : a), null);
    // (loose clay without parts: the clay itself is what is hit)
    return (part || !adds.length) && { part, t: hit.t, Q: hit.Q, N: hit.N };
  }

  // ---------------------------------------------------------------- drawing
  function outline(p, eye, f) {
    const at = (Q) => { const q = eye.to(Q); return q && toScreen(f, q.at); };
    if (p.shape === 'sphere') {
      // the circle where the rays from the eye touch the ball
      const here = eye.to(p.P); if (!here) return [];
      const ray = eye.ray(here.at), toP = plus(p.P, ray.o, -1), D = Math.hypot(...toP), r = p.h[0];
      const u = ray.flat ? ray.d.map((v) => -v / Math.hypot(...ray.d)) : toP.map((v) => v / D);
      const near = ray.flat || D <= r ? p.P : plus(p.P, u, -(r * r) / D), rt = ray.flat || D <= r ? r : (r * Math.sqrt(D * D - r * r)) / D;
      const a0 = Math.abs(u[1]) < 0.9 ? [u[2], 0, -u[0]] : [0, u[2], -u[1]], la = Math.hypot(...a0), A = a0.map((v) => v / la);
      const B = [u[1] * A[2] - u[2] * A[1], u[2] * A[0] - u[0] * A[2], u[0] * A[1] - u[1] * A[0]], pts = [];
      for (let k = 0; k <= 64; k++) { const t = (k / 64) * 2 * Math.PI, q = at(plus(plus(near, A, rt * Math.cos(t)), B, rt * Math.sin(t))); if (q) pts.push(q); }
      return [pts];
    }
    const spec = SHAPE_HANDLES[p.shape]?.outline ? SHAPE_HANDLES[p.shape] : SHAPE_HANDLES.box;
    return spec.outline(p.h, p.param).map((line) => line.map((v) => at(plus(p.P, turned(v, p.turn)))).filter(Boolean));
  }
  const path = (pts, close) => (pts.length ? `M ${pts.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join(' L ')}${close ? ' Z' : ''}` : '');
  let drawn = '', handSaid = false;
  function draw() {
    const any = api.active(), lite = any === 'lite', on = !!any && !lite; // (lite: the picture of a Model outside it, studio.js modelLite)
    if (lite && !wasLite) { mode = 'shape'; drawing = null; arrows = turning = rings = false; }
    wasLite = lite;
    if (on !== was) { was = on; document.body.classList.toggle('suite', on); if (!on) document.body.classList.remove('suite-full', 'suite-nodes'); allParams.classList.remove('on'); api.changed(on); document.getElementById('work')?.classList.toggle('modelspace', on); if (!on) { hover = null; drag = null; if (light.lock) { light.lock = false; api.workLock?.(false); } } }
    // (the knobs of a picture while its parts are there: gone after Done, an undo, or when the workspace closes)
    const picHas = on && !!pic.img && madeNow().length > 0, picOn = picHas && mode === 'shape';
    if (picPanel.hidden === picOn) picPanel.hidden = !picOn;
    if (pic.img && !picHas) { pic.img = null; pic.made = []; }
    if (picOn) { const f = F(); picPanel.style.left = `${f.l + f.w - 12}px`; picPanel.style.top = `${f.t + 130}px`; }
    fromPicture.hidden = mode !== 'shape';
    drawTakes(on && mode === 'move');
    drawHint(on);
    // (a hand down, or the next graph being built: the page keeps its quick light until it is over, index.js work hand)
    { const h = on && (!!drag || !!api.building()); if (h !== handSaid) { handSaid = h; api.work?.({ hand: h }); } }
    if (document.body.dataset.modelmode !== (on ? mode : '')) {
      const was = document.body.dataset.modelmode;
      document.body.dataset.modelmode = on ? mode : '';
      // Only Move shows the figure bent and its loops: every other mode shows it straight, at rest, with the clock still
      // (B, 30 Dec: "1 goes back to the rest pose, the animation only in Move"). The Pose stays where it is in the graph:
      // the page sends it without places (rest, core/paints.js), so nothing builds, and its walk ends at once.
      api.work?.({ rest: on && mode !== 'move' });
      if (was === 'move' && api.paused && !api.paused()) api.pause?.();
    }
    { const show = on && brushOn(), text = !show ? '' : mode === 'clay' ? `⌀ ${cm(2 * brush.radius)} · ${Math.round(brush.strength * 100)} %` : `⌀ ${cm(2 * paint.r)} · soft ${Math.round(paint.soft * 100)} %`;
      if (brushNow.textContent !== text) brushNow.textContent = text; brushNow.hidden = !show;
      const tip = `${GESTURE}: size and ${mode === 'clay' ? 'strength' : 'softness'}`;
      if (brushTip.textContent !== tip) brushTip.textContent = tip; brushTip.hidden = !show;
      if (show) { const f = F(), k = `${f.l} ${f.t} ${f.w} ${f.h} ${heldNow()}`; if (k !== tipAt) { tipAt = k; const room = freeRoom(f, f.t + f.h - 30, f.l + f.w - 80); brushTip.style.left = `${room.r - 8}px`; brushTip.style.top = `${room.b - 8}px`; } } }
    if (on && !takes.hidden) placeTakes();
    // (the camera bar of the studio goes above the list of the pins: told at once when that list comes, goes or moves,
    // not at the next tick of the studio, which may be a second away)
    { const r = !takes.hidden && takes.offsetParent ? takes.getBoundingClientRect() : null, k = r ? `${Math.round(r.top)} ${Math.round(r.left)} ${Math.round(r.right)}` : ''; if (k !== takesSaid) { takesSaid = k; api.viewLabel?.(); } }
    if (on && mode === 'check') placeLook();
    drawRail(on);
    { const ag = on && api.agent?.(); agentMark.hidden = !ag; agentMark.classList.toggle('now', !!ag && performance.now() - ag.at < 8000); }
    bar.hidden = !on; twinned.classList.toggle('on', twins); busy.hidden = !(on && api.building()); look.hidden = !on || mode !== 'check';
    if (!on && !lite) { api.graph.classList.remove('overpic'); if (drawn) { svg.replaceChildren(); tag.hidden = true; drawn = ''; } return; }
    for (const b of buttons) b.classList.toggle('on', b.dataset.mode === mode);
    for (const b of draws) b.classList.toggle('on', b.dataset.shape === drawing);
    api.graph.classList.toggle('drawing', (!!drawing && mode === 'shape') || mode === 'clay' || mode === 'move' || (mode === 'paint' && (!!paint.brush || paint.picking)));
    const f = F();
    if (on) placeBar(f);
    const ps = parts(), eye = bendEye(eyeFor(ps)), sel = api.editor().selected, key = JSON.stringify([performance.now() < flashUntil, cursor, brush, paint, [poseNow()?.text, mode === 'move' && pinHover], drag?.kind === 'clay' && drag.stroke.brush, ps.map((p) => [p.id, p.own, p.P, p.h, p.turn, p.blend, p.op]), eye && [eye.look], (drag?.guides || []).map((h) => [h.axis, h.target.v]), f.l, f.t, f.w, f.h, hover?.id, sel, mode, drawing, drag && [drag.kind, drag.id, drag.r, drag.cut, drag.screen?.length, drag.text], typed, sizes, ps.find((p) => p.id === sel && p.shape === 'outline')?.param('outline')]);
    if (key === drawn) return;
    drawn = key;
    if (mode === 'check') drawLook(f);
    svg.replaceChildren();
    if (!eye) return;
    const add = (pts, cls, close) => { const d = path(pts, close); if (d) svg.append(sv('path', { d, class: cls })); };
    // (what the last step of an agent changed: lime for a moment, in every mode)
    if (performance.now() < flashUntil) for (const p of ps) if (flashIds.has(p.own) || flashIds.has(p.id)) for (const line of outline(p, eye, f)) add(line, 'mpart lit agentlit', p.shape === 'sphere');
    if (mode === 'paint') { drawPaint(ps, eye, f, sel, add); return; }
    if (mode === 'move') { drawPins(eye, f); return; }
    // the brush of Clay: a ring on the surface as large as it is
    if (mode === 'clay') {
      const kind = drag?.kind === 'clay' ? drag.stroke.brush : brush.kind, cls = `mbrush ${kind}${drag?.kind === 'clay' && drag.stroke.invert ? ' inverted' : ''}`;
      const ring = (Q, N) => add(ringAround(Q, N, brush.radius).map((R) => { const q = eye.to(R); return q && toScreen(f, q.at); }).filter(Boolean), cls, true);
      if (cursor) { ring(cursor.Q, cursor.N); if (brush.mirror) ring([-cursor.Q[0], cursor.Q[1], cursor.Q[2]], [-cursor.N[0], cursor.N[1], cursor.N[2]]); }
      for (const b of kinds) b.classList.toggle('on', b.dataset.kind === brush.kind);
      mirrored.classList.toggle('on', brush.mirror);
      return;
    }
    // the part under the mouse, in lime; the selected one as a thin line when the mouse is elsewhere
    for (const p of ps) {
      const lit = hover?.id === p.id && (!drag || drag.id === p.id), chosen = p.id === sel;
      if (!lit && !(chosen && mode === 'check')) continue;
      for (const line of outline(p, eye, f)) add(line, lit ? `mpart lit${chosen ? ' chosen' : ''}` : 'mpart', p.shape === 'sphere');
    }
    // The box the selected part lies in, dashed, as in WOMP: a small square on every corner sizes it from its middle, all
    // three sizes as much (a ball: its width). S hides it, with the other size handles.
    const boxed = mode === 'shape' && sizes && !lite && !drawing && (!drag || drag.kind === 'corner' || drag.kind === 'face') && ps.find((p) => p.id === sel && !p.model);
    if (boxed) {
      const hb = boxed.shape === 'sphere' ? [boxed.h[0], boxed.h[0], boxed.h[0]] : boxed.h; // (a ball: as wide as it is high and deep)
      const corner = (i) => { const q = eye.to(plus(boxed.P, turned(hb.map((v, j) => (i & (1 << j) ? v : -v)), boxed.turn))); return q && toScreen(f, q.at); };
      const at = [0, 1, 2, 3, 4, 5, 6, 7].map(corner);
      for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) if (!(i & bit) && at[i] && at[i | bit]) svg.append(sv('line', { x1: at[i][0].toFixed(1), y1: at[i][1].toFixed(1), x2: at[i | bit][0].toFixed(1), y2: at[i | bit][1].toFixed(1), class: 'mbox' }));
      const big = matchMedia('(pointer: coarse)').matches ? 9 : 4;
      // a dot in the middle of each side: that size alone, the other side stays (Alt: both sides, from the middle); a
      // ball becomes an oval
      for (let i = 0; i < 3; i++) for (const sign of [1, -1]) {
        const v = [0, 0, 0]; v[i] = sign * hb[i];
        const Q = plus(boxed.P, turned(v, boxed.turn)), e = eye.to(Q), c0 = eye.to(boxed.P);
        if (!e || !c0) continue;
        const q = toScreen(f, e.at), c = toScreen(f, c0.at);
        if (!inFrame(f, q) || Math.hypot(q[0] - c[0], q[1] - c[1]) < 14) continue; // (seen end on: the corners do it)
        const r = sv('circle', { cx: q[0].toFixed(1), cy: q[1].toFixed(1), r: big + 0.5, class: `mface${drag?.kind === 'face' && drag.i === i && drag.sign === sign ? ' on' : ''}` });
        const t = sv('title'); t.textContent = `${['Width', 'Height', 'Depth'][i]} of ${nameOf(boxed)}: drag this side (Alt: both sides; Ctrl: steps of 5 %)${boxed.shape === 'sphere' ? '. The ball becomes an oval' : ''}`; r.append(t);
        r.addEventListener('pointerdown', (ev) => startFace(ev, boxed, i, sign, q, c));
        svg.append(r);
      }
      at.forEach((q, i) => {
        if (!q || !inFrame(f, q)) return;
        const r = sv('rect', { x: (q[0] - big).toFixed(1), y: (q[1] - big).toFixed(1), width: 2 * big, height: 2 * big, class: `mcorner${drag?.kind === 'corner' && drag.i === i ? ' on' : ''}` });
        const t = sv('title'); t.textContent = `Size of ${nameOf(boxed)}: drag a corner (from the middle, all sizes as much; Ctrl: steps of 5 %)`; r.append(t);
        r.addEventListener('pointerdown', (e) => startCorner(e, boxed, i, q));
        svg.append(r);
      });
    }
    // Every part that is not selected has a faint dot in its middle (a Model in it: one dot), so a part inside another or
    // cut away can be taken at once: a press near it takes it (under). S hides them, with the size handles. (Only the
    // overlay: the picture is the whole model whatever is selected, graph.js setView.)
    marks = [];
    if (sizes && !drag && !drawing) {
      const at = new Map();
      for (const p of ps) { if (p.id === sel) continue; const a = at.get(p.id) || { p, sum: [0, 0, 0], n: 0 }; a.sum = plus(a.sum, p.P); a.n++; at.set(p.id, a); }
      for (const { p, sum, n } of at.values()) {
        const s = eye.to(sum.map((v) => v / n));
        if (!s) continue;
        const [x, y] = toScreen(f, s.at), lit = hover?.id === p.id;
        if (!inFrame(f, [x, y])) continue; // (outside the picture a press is not the workspace's)
        marks.push({ id: p.id, x, y });
        svg.append(sv('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: lit ? 4.5 : 3, 'data-id': p.id, class: `mmark${lit ? ' lit' : ''}${p.cuts ? ' cut' : ''}` }));
      }
    }
    // the lines of a snap
    for (const [A, B] of guideLines(eye, f)) svg.append(sv('line', { x1: A[0], y1: A[1], x2: B[0], y2: B[1], class: 'mguide' }));
    // a part being drawn: its rim on the surface, as large as the drag
    // the points of the selected outline: drag one to change the outline (modeloutline.js, draw.js)
    const shaped = mode === 'shape' && !drawing && (!drag || drag.kind === 'anchor') && ps.find((p) => p.id === sel && p.shape === 'outline' && !p.model);
    if (shaped) {
      const paths = drag?.kind === 'anchor' ? drag.paths : anchorsOf(String(shaped.param('outline') ?? ''));
      paths.forEach((q, k) => q.pts.forEach((a, i) => {
        const s = eye.to(plus(shaped.P, turned([(a.x / 50 - 1) * shaped.h[0], (a.y / 50 - 1) * shaped.h[1], 0], shaped.turn)));
        if (!s) return;
        const [x, y] = toScreen(f, s.at), dot = sv('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: matchMedia('(pointer: coarse)').matches ? 9 : 5, class: `manchor${drag?.kind === 'anchor' && drag.k === k && drag.i === i ? ' on' : ''}`, 'data-k': k, 'data-i': i });
        const t = sv('title'); t.textContent = 'A point of the outline: drag it to change the shape'; dot.append(t);
        dot.addEventListener('pointerdown', (e) => startAnchor(e, shaped, k, i));
        svg.append(dot);
      }));
    }
    if (drag?.kind === 'outline' && drag.screen.length > 1) svg.append(sv('path', { d: path(drag.screen, false), class: drag.cut ? 'mpart cut' : 'mpart lit' }));
    if (drag?.kind === 'draw' && drag.r > 0) add(ringAround(drag.Q0, drag.N, drag.r).map((Q) => { const q = eye.to(Q); return q && toScreen(f, q.at); }).filter(Boolean), drag.cut ? 'mpart cut' : 'mpart lit', true);
    // the blend in the hand: a ring at the seam of the selected part with what it sits on
    const ring = mode === 'shape' && ringOf(ps, eye, f);
    if (ring) {
      const d = path(ring.pts, true), g = sv('g', { class: `mring${drag?.kind === 'blend' ? ' on' : ''}` });
      // (the band that takes a press: 14 px, 44 on a touch screen, but never over the middle of a small part, which slides)
      const rpx = ring.pts.reduce((a, q) => a + Math.hypot(q[0] - ring.c[0], q[1] - ring.c[1]), 0) / ring.pts.length, wide = matchMedia('(pointer: coarse)').matches ? 44 : 14;
      g.append(sv('path', { d, class: 'mring-hit', style: `stroke-width: ${Math.max(6, Math.min(wide, rpx * 0.8)).toFixed(1)}px` }), sv('path', { d, class: 'mring-line' }));
      const t = sv('title'); t.textContent = `Blend of ${nameOf(ring.p)} with ${nameOf(ring.on)}: ${cm(ring.units)}. Drag outward for a softer seam, inward for a harder one; Alt + wheel over the part does the same`; g.append(t);
      g.addEventListener('pointerdown', (e) => startBlend(e, ring));
      svg.append(g);
    }
  }
  // The ring of the selected part: only for a part with an op of its own on its input (union, subtract, …).
  function ringOf(ps, eye, f) {
    const sel = api.editor().selected, p = ps.find((q) => q.id === sel && !q.model);
    if (!p || !p.op || !p.of || api.wired(p.of, 'blend' + p.input)) return null;
    const on = supportOf(ps, p)?.part, seam = seamOf(p, on);
    if (!seam) return null;
    const c = eye.to(seam.K), px = c ? (c.s * f.h) / 100 : 0;
    // (10 px outside the seam and half the blend: where the part does not cover it, so a press on the part slides it)
    const units = pxToUnits(p.blend, HPX(f)), r = seam.r + units * 0.5 + 12 / Math.max(px, 1e-6);
    const pts = ringAround(seam.K, seam.N, r).map((Q) => { const q = eye.to(Q); return q && toScreen(f, q.at); }).filter(Boolean);
    return pts.length > 8 && c ? { p, on, units, pts, c: toScreen(f, c.at), px, r } : null;
  }
  function say(text, e) {
    if (!text) { tag.hidden = true; tag.textContent = ''; return; }
    const f = F(), p = e ? local(e, f) : null;
    tag.textContent = text; tag.hidden = false;
    if (p) { tag.style.left = `${p[0] + 16}px`; tag.style.top = `${p[1] + 18}px`; }
  }
  // The checks of Check (modelparts.js, checkModel): a line each, and the sentence an agent reads (tools/agent.mjs model).
  function drawLook(f) {
    const { checks } = facts(f);
    look.replaceChildren(el('b', { textContent: 'Check' }), ...checks.list.map((c) => el('div', { className: c.ok ? 'ok' : 'no', title: c.words }, el('i', { textContent: c.ok ? '✓' : '!' }), el('span', { textContent: c.name }), el('small', { textContent: c.words }))));
    look.dataset.sentence = checks.sentence();
  }
  const facts = (f = F()) => modelFacts(api.editor().graph, (n) => api.def(n), WH(f), { outer: api.outer(), hpx: HPX(f), place: cmOf(), now: (id, n) => api.now(id, n) });
  const words = (p) => `${nameOf(p)} · ${sizeWords(p)}${p.op ? ` · ${p.op}${p.blend != null ? ' ' + cm(pxToUnits(p.blend, HPX(F()))) : ''}` : ''}`;

  // ---------------------------------------------------------------- the hands
  let hintUntil = 0, moveUsed = false; // (a hint goes once it is used: the first press in its mode, the first bend in Move)
  const seenHints = () => { try { return JSON.parse(localStorage.getItem('bbops.modehints') || '[]'); } catch { return []; } };
  function setMode(m) {
    if (!MODES.find((x) => x.id === m && !x.later)) return;
    if (m !== mode) { const seen = seenHints(); if (!seen.includes(m)) { hintUntil = performance.now() + 9000; try { localStorage.setItem('bbops.modehints', JSON.stringify([...seen, m])); } catch { /* private */ } } else hintUntil = 0; }
    if (drag) end(true); // (a drag that is still going is let go as it began: an Alt copy puts the part back)
    mode = m; drag = null; cursor = null; api.graph.style.cursor = ''; api.redraw(); draw();
  }
  // The line under the bar. In Move always: how to place, bend and record (B on bbops.live, 30 Dec: both pins red, and
  // no way to see how to pull); else the hint of the mode for a few seconds the first time.
  function drawHint(on) {
    let text = '';
    if (on && mode === 'move') {
      const st = poseNow();
      text = st?.pins.length && st.pins.every((p) => p.red) ? 'All pins hold: set one to pull (its pin button in the list) to bend' : moveUsed ? '' : 'Click the figure to place a pin. Drag a pin to bend. Hold R while dragging, or press Record, for a loop';
    } else if (on && performance.now() < hintUntil) text = MODES.find((x) => x.id === mode)?.hint || '';
    if (hint.textContent !== text) hint.textContent = text;
    hint.hidden = !text;
    if (text) { hint.style.left = bar.style.left; hint.style.top = `${bar.offsetTop + bar.offsetHeight + 6}px`; hint.style.maxWidth = bar.style.maxWidth; }
  }
  // The room of the picture that nothing of the studio lies over (the parameter panel on either side, the top bar, the
  // strip of steps, the view camera bar): the lists of the workspace go there, never under them. y, x: the line it is
  // looked along (where the list will be).
  // ys: the lines it is looked along (the height the list will take); the lists of the workspace themselves are let
  // through while it looks (pointer-events), so a list that lies over the camera bar does not hide it from itself.
  // passCam: the camera bar is no obstacle (it goes above the list of the pins itself, studio.js)
  function freeRoom(f, ys, x, passCam = false) {
    const ox = f.ox || 0, oy = f.oy || 0, mine = [takes, look, hint, picPanel, tag, brushTip, bar, rail, partCard, toStudio];
    const was = mine.map((m) => m.style.pointerEvents); for (const m of mine) m.style.pointerEvents = 'none';
    const ui = (px, py) => { const e = document.elementFromPoint(px + ox, py + oy); if (!e) return false; if (e.closest(passCam ? '.modelstrip' : '.modelstrip, .viewcam')) return true; if (passCam && e.closest('.viewcam')) return false; return !e.closest('#stage, #gizmos, #graph, .gizmos'); };
    let l = f.l + 4, r = f.l + f.w - 4, b = f.t + f.h - 4;
    const mid = f.l + f.w / 2;
    for (const y of [].concat(ys)) {
      for (let px = mid; px > l; px -= 8) if (ui(px, y)) { l = px + 8; break; }
      for (let px = mid; px < r; px += 8) if (ui(px, y)) { r = px - 8; break; }
    }
    const cx = x ?? l + 40;
    for (let py = f.t + f.h / 2; py < b; py += 8) if (ui(cx, py) || ui(cx + 160, py)) { b = py - 8; break; }
    // (from the top down at x: below what lies at the top there, as the pills of the studio at the top right)
    let t = f.t + 4;
    for (let py = t; py < f.t + f.h / 2; py += 8) if (!ui(cx, py)) { t = py; break; }
    mine.forEach((m, k) => { m.style.pointerEvents = was[k]; });
    return { l, r, b, t };
  }
  // ---------------------------------------------------------------- Clay
  // (Shift: smooth for a moment; Ctrl: the brush turned round, where it has a way round)
  const brushOf = (e) => (e.shiftKey ? 'smooth' : brush.kind);
  const invertOf = (e) => !!(e.ctrlKey || e.metaKey) && !!ROUND[brushOf(e)];
  const clayWords = (b, inv = false) => `${b[0].toUpperCase() + b.slice(1)}${inv ? ` (Ctrl: ${ROUND[b]})` : ''}${brush.mirror ? ' · mirror' : ''} · ⌀ ${cm(2 * brush.radius)} · strength ${Math.round(brush.strength * 100)} %${!inv ? ' · Shift smooths' + (ROUND[b] ? `, Ctrl ${ROUND[b]}` : '') : ''}`;
  const aimAt = (got) => ({ Q: got.Q.map((v) => Math.round(v * 100) / 100), N: (got.N || normal(got.part, got.Q)).map((v) => Math.round(v * 1000) / 1000) });
  // A place of the stroke: where it is as the sliders of a Shape 3D say it (sculpt.js), the pressure, the time.
  const placeOf = (d, Q, e) => { const t = placeParams(Q, WH(F())); return [t.x, t.y, t.z, e.pointerType === 'pen' ? Math.max(0.05, e.pressure || 0) : 1, (performance.now() - d.t0) / 1000]; };
  function startClay(e, got) {
    const had = clayOf(api.editor().graph), id = had || api.addClay();
    if (!id) { say('This Model has no output "volume" for the clay to go on', e); return false; }
    const n = api.editor().graph.nodes[id];
    drag = { kind: 'clay', id, before: String(n?.params?.strokes ?? ''), stroke: { brush: brushOf(e), radius: brush.radius, strength: brush.strength, points: [], ...(invertOf(e) ? { invert: true } : null), ...(brush.mirror ? { mirror: 'x' } : null) }, t0: performance.now(), sent: 0, moved: false, wait: null, fresh: !had, seen: false, built: null };
    drag.stroke.points.push(placeOf(drag, got.Q, e)); cursor = aimAt(got); drag.Q0 = got.Q;
    sendClay();
    say(clayWords(drag.stroke.brush, !!drag.stroke.invert), e);
    return true;
  }
  function moveClay(e) {
    const d = drag;
    let got = under(e);
    // (drag: the hand pulls the clay where it took hold across the screen, in the plane through that place, also off the
    // surface; the stroke keeps where it took hold and where it is now)
    if (d.stroke.brush === 'drag' && d.Q0) {
      const f = F(), eye = eyeFor(parts()), Q = eye && onPlane(rayAt(f, eye, local(e, f)), d.Q0, eye.look);
      if (Q) got = { Q, N: got?.N || cursor?.N || eye.look.map((v) => -v), part: got?.part };
    }
    if (!got) return;
    cursor = aimAt(got);
    const q = placeOf(d, got.Q, e), last = d.stroke.points[d.stroke.points.length - 1], wh = WH(F());
    if (Math.hypot((q[0] - last[0]) * wh, q[1] - last[1], q[2] - last[2]) >= brush.radius * 0.1) { d.stroke.points.push(q); d.moved = true; }
    // (the clay follows while you draw, ten times a second: every change works the box out again)
    if (!d.wait) d.wait = setTimeout(() => { d.wait = null; if (drag === d) sendClay(); }, 100);
    draw();
  }
  // (while the page builds the Sculpt that was just put in, it does not know its strokes yet: they go when it is built)
  function sendClay(text) {
    const d = drag; if (!d) return;
    const v = text ?? [d.before, JSON.stringify(strokeOf(d.stroke))].filter(Boolean).join('\n');
    // (a Sculpt just put in: wait until its build has begun and ended, or 3 s)
    const waits = () => { if (api.building?.()) { d.seen = true; return true; } return d.fresh && !d.seen && performance.now() - d.t0 < 3000; };
    if (!waits()) { api.set(d.id, 'strokes', v); return; }
    const here = api.editor().level?.prefix; // (another Model opened meanwhile: its Sculpt of the same id is not this one)
    clearTimeout(d.built); d.built = setTimeout(function again() { if (waits()) { d.built = setTimeout(again, 100); return; } d.built = null; if (api.editor().level?.prefix !== here) return; api.set(d.id, 'strokes', v); if (d.over) { api.done(d.id); api.kept?.(); } }, 100);
  }
  // Slide a part: its middle moves with the mouse in the plane of the screen and back onto the surface it sits on.
  function startSlide(e, got) {
    const p = got.part, n = api.editor().graph.nodes[p.id], on = supportOf(got.ps, p);
    const grip = onPlane(rayAt(got.f, got.eye, got.p), p.P, got.eye.look);
    if (!grip || p.model || !n) return false;
    drag = { kind: turning ? 'turn' : 'slide', id: p.id, p, P0: p.P, grip, on: on?.part || null, d0: on ? sdf(on.part, p.P) : 0, at: [e.clientX, e.clientY], t0: { ...p.turn }, moved: false };
    return true;
  }
  function moveSlide(e) {
    const f = F(), ps = parts(), eye = eyeFor(ps), d = drag;
    if (!eye) return;
    if (d.kind === 'turn') {
      const dx = e.clientX - d.at[0], dy = e.clientY - d.at[1], step = (v) => (e.ctrlKey ? Math.round(v / 15) * 15 : Math.round(v * 10) / 10);
      write(d.id, { turn: step(d.t0.turn + dx * 0.5), tilt: step(Math.max(-180, Math.min(180, d.t0.tilt + dy * 0.5))) });
      say(`turn ${Math.round(d.t0.turn + dx * 0.5)}° · tilt ${Math.round(d.t0.tilt + dy * 0.5)}°${e.ctrlKey ? ' · steps of 15°' : ''}`, e);
      return;
    }
    const now = onPlane(rayAt(f, eye, local(e, f)), d.P0, eye.look);
    if (!now) return;
    let delta = plus(now, d.grip, -1), Q, note = d.on ? `slides over ${nameOf(d.on)}` : 'moves with the screen';
    // Shift: along the axis that moved most, and then as far along it as the mouse is (nearest to its ray): a drag across
    // the screen follows the axis as it is drawn, also when the camera sees it at a slant
    if (e.shiftKey) {
      const i = [0, 1, 2].reduce((a, b) => (Math.abs(delta[b]) > Math.abs(delta[a]) ? b : a), 0), A = [0, 1, 2].map((k) => (k === i ? 1 : 0));
      const t = alongLine(rayAt(f, eye, local(e, f)), d.grip, A);
      delta = delta.map((v, k) => (k === i ? (t ?? v) : 0)); Q = plus(d.P0, delta); note = `along ${'xyz'[i]}`;
    }
    else Q = slide(d.P0, delta, d.on, d.d0);
    if (e.ctrlKey) { d.guides = null; Q = snapPlace(Q, [], d.id, { near: 0, mirror: false }).Q; note += ' · steps of 5 cm'; }
    else { const s = snapMove(Q, d, ps, eye, f, e.shiftKey ? [0, 1, 2].find((i) => delta[i] !== 0) : null); Q = s.Q; if (s.note) note += ` · against ${s.note}`; }
    write(d.id, placeParams(Q, WH(f)));
    say(`x ${cm(Q[0])} · y ${cm(-Q[1])} · z ${cm(Q[2])} · ${note}`.replace(/(\d) (cm|mm) ·/g, '$1 $2 ·'), e);
  }
  // Snapping (snap.js): the part clicks onto the faces, corners and middles of the other parts and onto the mirror plane,
  // axis by axis, when it comes within 7 pixels. On a surface only along it, and then back onto it, so it keeps touching
  // what it sits on. X held down, or "Stop snapping shapes" in the menu of the picture, switches it off; Ctrl is steps
  // of 5 only. only: the one axis Shift keeps. d.guides: what clicked, for the lines in draw().
  function snapMove(Q, d, ps, eye, f, only = null) {
    d.guides = null;
    if (keysHeld.x || api.snapping?.() === false) return { Q, note: '' };
    const here = eye.to(Q), me = { ...d.p, P: Q };
    if (!here) return { Q, note: '' };
    const s0 = toScreen(f, here.at), pxPer = (a) => { const q = eye.to(plus(Q, a)); if (!q) return 0; const s1 = toScreen(f, q.at); return Math.hypot(s1[0] - s0[0], s1[1] - s0[1]); };
    const N = d.on ? normal(d.on, Q) : null, others = ps.filter((o) => o.id !== d.id && !o.model);
    const axes = [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]].filter(([, a], i) => (only == null || only === i) && (!N || Math.abs(dot(a, N)) < 0.7));
    if (!axes.length) return { Q, note: '' };
    const r = snapAxes(axes.map(([name, a]) => ({ name, moving: solidAlong(me, a, ''),
      targets: [...others.flatMap((o) => solidAlong(o, a, nameOf(o))), planeTarget([0, 0, 0], [1, 0, 0], a, 'the mirror plane')], reach: 7 / Math.max(pxPer(a), 0.25) })));
    if (!r.hits.length) return { Q, note: '' };
    let Q2 = Q;
    for (const [name, a] of axes) Q2 = plus(Q2, a, r.by[name] || 0);
    if (d.on && only == null) for (let i = 0; i < 3; i++) Q2 = plus(Q2, normal(d.on, Q2), d.d0 - sdf(d.on, Q2)); // (back to as far from the surface as it was; Shift keeps its one axis)
    d.guides = r.hits.map((h) => ({ ...h, a: axes.find(([name]) => name === h.axis)[1], me: { ...me, P: Q2 } }));
    return { Q: Q2, note: [...new Set(r.hits.map(snapWords))].join(', ') };
  }
  // The lines of a snap: in the plane the two share, across the screen, over both parts and a little past them.
  function guideLines(eye, f) {
    const out = [];
    for (const h of drag?.guides || []) {
      const on = (P) => plus(P, h.a, h.target.v - dot(P, h.a)), l = eye.look, a3 = h.a;
      const c = [a3[1] * l[2] - a3[2] * l[1], a3[2] * l[0] - a3[0] * l[2], a3[0] * l[1] - a3[1] * l[0]], cl = Math.hypot(...c);
      const u = cl > 1e-3 ? c.map((x) => x / cl) : Math.abs(a3[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const ends = [[h.me.P, reachAlong(h.me, u)], ...(h.target.part ? [[h.target.part.P, reachAlong(h.target.part, u)]] : [])].flatMap(([P, R]) => [-1, 1].map((k) => plus(on(P), u, k * (R + 3))));
      const along = ends.map((E) => dot(E, u)), A = eye.to(ends[along.indexOf(Math.min(...along))]), B = eye.to(ends[along.indexOf(Math.max(...along))]);
      if (A && B) out.push([toScreen(f, A.at), toScreen(f, B.at)]);
    }
    return out;
  }
  // Write what a hand gives, slider by slider (not those a wire or a Drive moves).
  function write(id, patch) {
    for (const [k, v] of Object.entries(patch)) if (Number.isFinite(v) && !api.wired(id, k)) api.set(id, k, Math.round(v * 100) / 100);
    drag && (drag.moved = true);
  }
  function startBlend(e, ring) {
    if (e.button !== 0 || e.altKey) return;
    e.preventDefault(); e.stopPropagation();
    // The part in front of the ring wins: a press on it slides it.
    const got = mode === 'shape' ? under(e) : null;
    if (got && drawing) { if (startDraw(e, got)) try { svg.setPointerCapture(e.pointerId); } catch { /* gone */ } return; }
    if (got?.part.id === ring.p.id) {
      if (startSlide(e, got)) try { svg.setPointerCapture(e.pointerId); } catch { /* gone */ }
      return;
    }
    try { svg.setPointerCapture(e.pointerId); } catch { /* gone */ }
    const f = F(), p = local(e, f);
    drag = { kind: 'blend', id: ring.p.of, k: 'blend' + ring.p.input, p: ring.p, c: ring.c, px: ring.px, u0: ring.units, r0: Math.hypot(p[0] - ring.c[0], p[1] - ring.c[1]), moved: false };
    typed = null;
    say(`blend ${cm(ring.units)}`, e);
    draw();
  }
  function moveBlend(e) {
    const f = F(), p = local(e, f), d = drag, r = Math.hypot(p[0] - d.c[0], p[1] - d.c[1]);
    let u = Math.max(0, d.u0 + ((r - d.r0) / Math.max(d.px, 1e-6)) * 2);
    if (e.ctrlKey) u = Math.round(u * 2) / 2;
    if (typed != null && typed !== '') u = +typed || 0;
    write(d.id, { [d.k]: unitsToPx(u, HPX(f)) });
    say(typed != null ? `blend = ${typed}▍ cm  Enter` : `blend ${cm(u)}${e.ctrlKey ? ' · steps of 5 mm' : ''}`, e);
  }
  // Draw an outline (modeloutline.js): begun on a part, on the plane that touches its surface there; begun on nothing,
  // on the plane across the view through the middle of the model. Every move adds the place where the ray meets it.
  function startOutline(e, got) {
    const f = F(), ps = parts(), eye = got?.eye || eyeFor(ps);
    if (!eye) return false;
    const p = local(e, f);
    // (on nothing: the plane across the way the view looks, through the middle of the model)
    const N = got ? normal(got.part, got.Q) : norm3(rayAt(f, eye, [f.l + f.w / 2, f.t + f.h / 2]).d.map((v) => -v)), P0 = got?.Q || [0, 0, 0];
    drag = { kind: 'outline', eye, f, N, P0, on: got?.part || null, Q: [], screen: [], cut: false, ps, rays: [], hits: [], over: [] };
    addOutline(p);
    return true;
  }
  function addOutline(p) {
    const d = drag, ray = rayAt(d.f, d.eye, p), dir = norm3(ray.d), at = dot(d.N, dir);
    if (Math.abs(at) < 1e-4) return;
    const t = dot(d.N, plus(d.P0, ray.o, -1)) / at, last = d.screen[d.screen.length - 1];
    if (t < 0 || (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 3)) return;
    d.Q.push(plus(ray.o, dir, t)); d.screen.push(p);
    // (where the ray meets a part too: for the plane through all of it, modeloutline.js fitted, and for the part an
    // outline that goes over the edge of one grows onto)
    const met = pick(d.ps, ray), solid = d.on && met?.part.id === d.on.id ? met : pick(d.adds ||= d.ps.filter((q) => !q.cuts), ray);
    d.rays.push({ o: ray.o, d: dir }); d.hits.push(met && d.on && met.part.id === d.on.id ? met.Q : null); d.over.push(solid?.part || null); // (a cutter is no surface to grow onto)
  }
  // An outline that goes over the edge of a part, as an arm drawn from a body (Monster Mash): it grows onto the part it
  // is drawn over most, in the plane across the view through the middle of that part, so it sits in it, not on its
  // skin. One drawn all inside a part it was begun on stays on its surface (fitted), one over nothing in the middle.
  function ontoOf(d) {
    // (over the model all round, or nearly: on its surface; partly off it: onto the part it was begun on, or else the one
    // it went over most)
    const met = d.over.filter(Boolean);
    if (met.length < 2 || met.length >= d.over.length * 0.85) return null;
    const n = new Map(); for (const p of met) n.set(p.id, (n.get(p.id) || 0) + 1);
    const id = d.on && n.has(d.on.id) ? d.on.id : [...n].sort((a, b) => b[1] - a[1])[0][0], part = met.find((p) => p.id === id);
    if (part.cuts) return null;
    const N = norm3(d.eye.look.map((v) => -v)), Q = [];
    for (const { o, d: dir } of d.rays) { const at = dot(N, dir); if (Math.abs(at) < 1e-4) continue; const t = dot(N, plus(part.P, o, -1)) / at; if (t >= 0) Q.push(plus(o, dir, t)); }
    return Q.length >= 3 ? { part, N, Q } : null;
  }
  function moveOutline(e) {
    const f = F(); addOutline(local(e, f)); drag.cut = e.ctrlKey || e.metaKey;
    say(`Outline · ${drag.on ? `on ${nameOf(drag.on)}` : 'in the plane of the view'} · ${drag.cut ? 'cuts in' : 'adds (Ctrl: cuts in)'} · let go to swell it`, e);
    draw();
  }
  // A point of an outline, dragged over the plane of the part: the outline follows, with its grips along (draw.js).
  function startAnchor(e, p, k, i) {
    if (e.button !== 0 || e.altKey) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const ps = parts(), eye = eyeFor(ps);
    if (!eye) return;
    const text = String(p.param('outline') ?? '');
    drag = { kind: 'anchor', id: p.id, p, eye, k, i, paths: anchorsOf(text), before: text, text, moved: false };
    try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ }
    say('Drag the point; Escape puts it back', e); draw();
  }
  function moveAnchor(e) {
    const d = drag, f = F(), ray = rayAt(f, d.eye, local(e, f)), dir = norm3(ray.d), N = turned([0, 0, 1], d.p.turn), at = dot(N, dir);
    if (Math.abs(at) < 1e-4) return;
    const t = dot(N, plus(d.p.P, ray.o, -1)) / at, Q = plus(ray.o, dir, t), q = unturned(plus(Q, d.p.P, -1), d.p.turn);
    const x = Math.min(98, Math.max(2, 50 * (q[0] / Math.max(d.p.h[0], 1e-6) + 1))), y = Math.min(98, Math.max(2, 50 * (q[1] / Math.max(d.p.h[1], 1e-6) + 1)));
    const a = d.paths[d.k].pts[d.i], dx = x - a.x, dy = y - a.y;
    a.x += dx; a.y += dy; a.ix += dx; a.iy += dy; a.ox += dx; a.oy += dy;
    d.text = writePen(d.paths); d.moved = true;
    api.set(d.id, 'outline', d.text);
    say('Outline point', e); draw();
  }
  // A corner of the box of the selected part: its size from the middle, all three as much (a ball as wide as it is high).
  function startCorner(e, p, i, q) {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const f = F(), eye = eyeFor(parts()), mid = eye?.to(p.P);
    if (!mid) return;
    const c = toScreen(f, mid.at);
    drag = { kind: 'corner', id: p.id, p, i, c, r0: Math.max(Math.hypot(q[0] - c[0], q[1] - c[1]), 1), h0: p.h.slice(), moved: false };
    try { svg.setPointerCapture(e.pointerId); } catch { /* gone */ }
    say(`${nameOf(p)} · ${sizeWords(p)}`, e); draw();
  }
  // A side of the box: one size, the other side stays where it is (Alt: both sides, the middle stays).
  function startFace(e, p, i, sign, q, c) {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    let h0 = p.h.slice();
    if (p.shape === 'sphere') { h0 = [p.h[0], p.h[0], p.h[0]]; api.kind(p.id, { oval: 'on' }); write(p.id, { height: 2 * h0[0], depth: 2 * h0[0] }); } // (a ball becomes an oval as large as it was)
    drag = { kind: 'face', id: p.id, p, i, sign, c, dir: [q[0] - c[0], q[1] - c[1]], h0, P0: p.P.slice(), moved: false };
    try { svg.setPointerCapture(e.pointerId); } catch { /* gone */ }
    say(`${nameOf(p)} · ${sizeWords({ ...p, h: h0 })}`, e); draw();
  }
  function faceSizes(d, s, both) {
    const key = ['width', 'height', 'depth'][d.i], half = Math.max(0.25, both ? d.h0[d.i] * s : (d.h0[d.i] * (s + 1)) / 2);
    if (both) return { [key]: 2 * half };
    const v = [0, 0, 0]; v[d.i] = d.sign * (half - d.h0[d.i]); // (the middle goes half the way the side went)
    return { [key]: 2 * half, ...placeParams(plus(d.P0, turned(v, d.p.turn)), WH(F())) };
  }
  function moveFace(e) {
    const d = drag, p = local(e, F()), L = Math.max(d.dir[0] ** 2 + d.dir[1] ** 2, 1);
    let s = ((p[0] - d.c[0]) * d.dir[0] + (p[1] - d.c[1]) * d.dir[1]) / L;
    if (e.ctrlKey) s = Math.round(s * 20) / 20;
    write(d.id, faceSizes(d, Math.max(s, -0.95), e.altKey));
    const h = d.h0.slice(); h[d.i] = Math.max(0.25, e.altKey ? d.h0[d.i] * s : (d.h0[d.i] * (s + 1)) / 2);
    say(`${nameOf(d.p)} · ${sizeWords({ ...d.p, h })}${e.altKey ? ' · both sides' : ''}`, e);
  }
  const cornerSizes = (p, h, k) => Object.fromEntries((p.shape === 'sphere' ? ['width'] : ['width', 'height', 'depth']).map((key) => [key, Math.max(0.5, h[['width', 'height', 'depth'].indexOf(key)] * 2 * k)]));
  function moveCorner(e) {
    const d = drag, p = local(e, F());
    let k = Math.hypot(p[0] - d.c[0], p[1] - d.c[1]) / d.r0;
    if (e.ctrlKey) k = Math.max(0.05, Math.round(k * 20) / 20);
    write(d.id, cornerSizes(d.p, d.h0, k));
    say(`${nameOf(d.p)} · ${sizeWords({ ...d.p, h: d.h0.map((v) => Math.max(0.25, v * k)) })}${e.ctrlKey ? ' · steps of 5 %' : ''}`, e);
  }
  // ---------------------------------------------------------------- Move (pose.js, modelpose.js)
  // The Pose of the Model as it is: its skeleton, its pins and the bent places (null without a Pose or a pin).
  let pinHover = -1, poseMemo = null, recording = false, takesKey = '';
  // A recording: R held, or Record pressed for the next drag (press, drag, let go)
  let armed = false;
  const takeNow = () => recording || armed;
  // (Outside Move the figure is straight since 30 Dec (work rest), so nothing is bent here any more; kept for the
  // handles of the selected part (gizmo.js), whose shift it takes away again.)
  function bendEye(eye) {
    const st = false, gz = api.host.querySelector('svg.gizmo'); // (outside Move the figure is straight: work rest)
    if (!eye || !st?.bent) { if (gz?.style.transform) gz.style.transform = ''; return eye; }
    const bent = { ...eye, to: (P) => eye.to(bentOf(st.sk, st.bent, P)) };
    const p = parts().find((q) => q.id === api.editor().selected), f = F();
    const a = p && eye.to(p.P), b = p && bent.to(p.P);
    if (gz) gz.style.transform = a && b ? `translate(${((b.at[0] - a.at[0]) / 100) * f.h}px, ${((b.at[1] - a.at[1]) / 100) * f.h}px)` : '';
    return bent;
  }
  const tracksNow = () => { const st = poseNow(); return st ? tracksOf(api.editor().graph.nodes[st.id].params?.tracks) : []; };
  function setTrack(i, change) {
    const st = poseNow(); if (!st) return;
    const list = tracksNow(); if (!list[i]) return;
    if (change === null) list.splice(i, 1); else Object.assign(list[i], change);
    api.set(st.id, 'tracks', tracksText(list)); api.done(st.id); draw();
  }
  // The timeline of Move, along the lower edge of the picture (the studio's own timeline is away in the suite): a row a
  // pin, with whether it holds or pulls, its behaviours (chips: a double click opens their nodes, × takes one away, + adds
  // one: behave.js), and its recording as a block in the loop of the Model (as wide as it plays, as far in as its offset),
  // with its line (how far the pin is from where it began) and its knobs. Record and Play at the top.
  let chipsOpen = -1;
  function drawTakes(show) {
    const st = show ? poseNow() : null, list = st ? tracksNow() : [], g = api.editor()?.graph, chips = st ? behavioursOf(g) : [];
    takes.hidden = !show;
    const key = JSON.stringify([st?.pins.length, st?.pins.map((p) => p.red), armed || recording, api.paused?.() ?? false, chipsOpen, chips.map((c) => [c.id, c.pin, c.kind]), list.map((r) => [r.pin, r.seconds, r.speed, r.reverse, r.offset, r.smooth, r.at.length])]);
    if (key === takesKey) return;
    takesKey = key;
    const loop = Math.max(1, ...list.map((r) => (r.seconds + r.offset) / Math.max(r.speed, 0.01)));
    const pinRows = (st?.pins || []).map((p, k) => {
      if (k >= PIN_PORTS) return el('div', { className: 'pinrow', textContent: `pin ${k + 1} · only the first ${PIN_PORTS} pins take behaviours` });
      const mine = chips.filter((c) => c.pin === k).map((c) => {
        const chip = el('span', { className: `chip ${c.kind}`, title: `${c.title}: double-click opens its nodes; its strength is the knob ${c.knob} of the Model` }, el('span', { textContent: c.title }));
        const x = el('button', { type: 'button', textContent: '×', title: `Takes ${c.title} away` });
        x.onclick = (e) => { e.stopPropagation(); api.behave('removeBehaviour', c.id); };
        chip.append(x);
        chip.ondblclick = () => api.openNodes(c.nodes);
        return chip;
      });
      const plus = el('button', { type: 'button', textContent: '+', className: chipsOpen === k ? 'on' : '', title: 'A behaviour for this pin' });
      plus.onclick = () => { chipsOpen = chipsOpen === k ? -1 : k; draw(); };
      const menu = chipsOpen === k ? CHIP_KINDS.map((kind) => {
        const b = el('button', { type: 'button', className: 'add', textContent: CHIPS[kind].title, title: CHIPS[kind].help });
        b.onclick = () => { chipsOpen = -1; if (!api.behave('addBehaviour', st.id, k, kind)) say(kind === 'follow' ? 'Follow-through follows what moves the pin: give it a behaviour or a recording first' : 'That did not go'); else { api.play(); say(`${CHIPS[kind].title} on pin ${k + 1}: double-click the chip for its nodes`); } };
        return b;
      }) : [];
      const hold = el('button', { type: 'button', className: `hold ${p.red ? 'red' : 'lime'}`, textContent: p.red ? 'holds' : 'pulls', title: p.red ? 'This pin holds (red): click and it pulls, so dragging it bends the figure' : 'This pin pulls (lime): dragging it bends the figure. Click and it holds, so the figure stays there' });
      hold.onclick = () => holdPin(k);
      const row = el('div', { className: 'pinrow' }, el('span', { textContent: `pin ${k + 1}` }), hold, ...mine, plus, ...menu);
      row.dataset.pin = k;
      return row;
    });
    const rec = el('button', { type: 'button', className: `rec${armed || recording ? ' on' : ''}`, textContent: armed || recording ? '● Recording: drag a pin' : '● Record', title: 'Records the next drag of a pin (press here, then drag a pin and let go): it plays as a loop. Holding R while dragging does the same' });
    rec.onclick = () => { armed = !armed; say(armed ? 'Recording: drag a pin, and it plays as a loop when you let go' : ''); takesKey = ''; draw(); };
    const playing = !(api.paused?.() ?? false);
    const play = el('button', { type: 'button', className: 'play', textContent: playing ? '■ Stop' : '▶ Play', title: playing ? 'Stops the loops (and the clock)' : 'Plays the loops' });
    play.onclick = () => { if (playing) api.pause?.(); else api.play?.(); takesKey = ''; setTimeout(() => { takesKey = ''; draw(); }, 150); };
    const takeOf = (r, i) => {
      const far = r.at.map((a) => Math.hypot(...a.map((v, k) => v - r.at[0][k]))), top = Math.max(...far, 1e-6);
      const line = sv('svg', { viewBox: '0 0 100 20', class: 'takeline' });
      line.append(sv('polyline', { points: far.map((v, k) => `${(k / Math.max(far.length - 1, 1)) * 100},${19 - (v / top) * 18}`).join(' ') }));
      const knob = (word, min, max, step, v, help, put) => { const input = el('input', { type: 'range', min, max, step, value: v, title: help }); input.onchange = () => put(+input.value); return el('label', { title: help }, el('span', { textContent: word }), input); };
      const speed = el('button', { type: 'button', textContent: `${r.speed}×`, title: 'How fast it plays: click for ½, 1 and 2 times' });
      speed.onclick = () => setTrack(i, { speed: r.speed === 1 ? 2 : r.speed === 2 ? 0.5 : 1 });
      const back = el('button', { type: 'button', textContent: '⇄', className: r.reverse ? 'on' : '', title: 'Plays it backwards' });
      back.onclick = () => setTrack(i, { reverse: !r.reverse });
      const gone = el('button', { type: 'button', textContent: '×', title: 'Takes this recording away (the pin stays). Hold R and drag the pin again for another' });
      gone.onclick = () => setTrack(i, null);
      const keys = el('button', { type: 'button', textContent: 'Keys', title: 'Pulls it out as Keys nodes (an axis each), which play it on the clock of the Model: then it is a behaviour of its own', disabled: r.pin >= PIN_PORTS });
      keys.onclick = () => { if (api.behave('pullKeys', st.id, i)) say('The recording is Keys now: double-click its chip for them'); };
      const row = el('div', { className: 'take' }, el('span', { textContent: `${r.seconds.toFixed(1)} s` }), el('div', { className: 'loopbar', title: 'The recording in the loop of the Model: as long as it plays, as far in as its offset' }, line), speed, back,
        knob('offset', 0, r.seconds, 0.05, r.offset, 'Starts it later in its loop, in seconds', (v) => setTrack(i, { offset: v })),
        knob('smooth', 0, 1, 0.05, r.smooth, 'Smooths the hand out over this part of a second', (v) => setTrack(i, { smooth: v })), keys, gone);
      row.dataset.pin = r.pin;
      // (the block in the loop: as wide as it plays, as far in as its offset)
      line.style.width = `${Math.max(8, ((r.seconds / Math.max(r.speed, 0.01)) / loop) * 100)}%`;
      line.style.marginLeft = `${((r.offset / Math.max(r.speed, 0.01)) / loop) * 100}%`;
      return row;
    };
    for (const row of pinRows) { const k = +row.dataset.pin; const lane = el('div', { className: 'lane' }, ...list.map((r, i) => (r.pin === k ? takeOf(r, i) : null)).filter(Boolean)); if (!lane.children.length) lane.append(el('small', { textContent: takeNow() ? 'drag this pin to record' : '' })); row.append(lane); }
    takes.replaceChildren(el('div', { className: 'takeshead' }, el('b', { textContent: 'Move' }), el('small', { textContent: list.length ? `loop ${loop.toFixed(1)} s` : st ? '' : 'click the figure for a pin' }), rec, play), ...pinRows,
      ...list.filter((r) => !st || r.pin >= st.pins.length || r.pin >= PIN_PORTS).map((r) => takeOf(r, list.indexOf(r))));
    if (!takes.hidden) placeTakes();
  }
  // (bottom left in the free room: over the strip and the camera bar, beside the panel; again when the room changes)
  let takesAt = '';
  function placeTakes() {
    const f = F(), k = `${innerWidth} ${innerHeight} ${f.l} ${f.t} ${f.w} ${f.h} ${takes.offsetHeight} ${heldNow()}`;
    if (k === takesAt) return;
    takesAt = k;
    const h = takes.offsetHeight || 120, low = f.t + f.h - 60, ys = [];
    for (let y = low - h - 40; y <= low; y += 24) ys.push(y);
    const room = freeRoom(f, ys, undefined, true);
    takes.style.left = `${room.l + 8}px`; takes.style.top = `${room.b - 4}px`; takes.style.width = `${Math.max(320, Math.min(980, room.r - room.l - 16))}px`; takes.style.maxWidth = '';
  }
  let lookAt = '';
  function placeLook() {
    const f = F(), k = `${innerWidth} ${innerHeight} ${f.l} ${f.t} ${f.w} ${f.h} ${heldNow()}`;
    if (k === lookAt) return;
    lookAt = k;
    const top = Math.max(f.t + 52, bar.offsetTop + bar.offsetHeight + (hint.hidden ? 8 : 36)), h = look.offsetHeight || 200, ys = [];
    for (let y = top; y <= top + h; y += 24) ys.push(y);
    const room = freeRoom(f, ys, f.l + f.w - 60);
    look.style.left = `${room.r - 8}px`; look.style.top = `${Math.max(top, room.t + 8)}px`;
  }
  function poseNow() {
    const g = api.editor()?.graph, id = poseOf(g), n = id && g.nodes[id];
    if (!n) return null;
    const moved = movedBy((k) => n.params?.[k]), text = [n.params?.bones, n.params?.pins, n.params?.pose, JSON.stringify(moved)].join('|');
    if (poseMemo?.id === id && poseMemo.text === text) return poseMemo.state;
    const sk = bonesOf(n.params?.bones), pins = pinsOf(n.params?.pins);
    // (moved by the sliders of its pins: as the page solves it, core/paints.js)
    const bent = moved && sk && pins.length ? poseFor(sk, pinsAt(pins, [], 0, moved)) : poseRead(n.params?.pose, sk);
    const state = sk && pins.length ? { id, sk, pins, bent, text } : null;
    poseMemo = { id, text, state };
    return state;
  }
  // A ray into the bent figure: walked with the distance of the straight parts at the place each step was before it bent.
  function bentPick(ps, ray, st) {
    if (!st.bent) return pick(ps, ray);
    const d = norm3(ray.d), solid = ps.filter((q) => !q.cuts && !q.model);
    let t = 0;
    for (let i = 0; i < 400 && t < 2000; i++) {
      const B = plus(ray.o, d, t), R = restOf(st.sk, st.bent, B);
      let near = Infinity, part = null;
      for (const q of solid) { const v = sdf(q, R); if (v < near) { near = v; part = q; } }
      if (near < 0.05) return { part, t, Q: R, bent: B };
      t += Math.max(near / 1.6, 0.02);
    }
    return null;
  }
  const norm3 = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const pinScreen = (eye, f, P) => { const q = eye.to(P); return q && toScreen(f, q.at); };
  function pinAt(e) {
    const st = poseNow(), f = F(), eye = st && eyeFor(parts());
    if (!eye) return -1;
    const p = local(e, f);
    let best = -1, bd = 12;
    st.pins.forEach((pin, i) => { const s = pinScreen(eye, f, pin.at); if (s && Math.hypot(s[0] - p[0], s[1] - p[1]) < bd) { bd = Math.hypot(s[0] - p[0], s[1] - p[1]); best = i; } });
    return best;
  }
  // Pins and the pose they ask, written to the Pose (its skeleton once, when the first pin comes).
  function writePose(id, sk, pins) {
    const bent = poseFor(sk, pins);
    api.set(id, 'pins', pinsText(pins));
    api.set(id, 'pose', poseText(sk.rest, bent, sk.edges));
  }
  function pressPin(e, got) {
    const at = pinAt(e);
    let st = poseNow();
    if (at >= 0) {
      const pins = st.pins.map((p) => ({ ...p, rest: p.rest.slice(), at: p.at.slice() }));
      if (e.ctrlKey || e.metaKey) { api.behave('removePin', st.id, at); pins.splice(at, 1); api.set(st.id, 'tracks', tracksText(tracksNow().filter((r) => r.pin !== at).map((r) => ({ ...r, pin: r.pin > at ? r.pin - 1 : r.pin })))); api.set(st.id, 'pins', pinsText(pins)); if (pins.length) writePose(st.id, st.sk, pins); else api.set(st.id, 'pose', ''); api.done(st.id); say('The pin is off'); return false; }
      drag = { kind: 'pin', id: st.id, sk: st.sk, pins, i: at, before: { pins: pinsText(st.pins), pose: api.editor().graph.nodes[st.id].params?.pose ?? '', tracks: api.editor().graph.nodes[st.id].params?.tracks ?? '' }, moved: false, eye: eyeFor(parts()), take: takeNow() ? [{ t: performance.now(), at: pins[at].at.slice() }] : null };
      return true;
    }
    if (!got) return false;
    // the first pin: the Pose at the end of the Model, and the skeleton of the parts as they are now
    const id = st?.id || api.addPose();
    if (!id) { say('This Model takes no Pose here'); return false; }
    const sk = st?.sk || skeletonOf(parts());
    if (!sk.rest.length) { say('Nothing here to bend: a Model of parts bends'); return false; }
    if (!st) api.set(id, 'bones', bonesText(sk));
    const pins = [...(st?.pins || []), { rest: got.Q.map((v) => Math.round(v * 1000) / 1000), red: false, at: (got.bent || got.Q).map((v) => Math.round(v * 1000) / 1000) }];
    const before = { pins: st ? pinsText(st.pins) : '', pose: api.editor().graph.nodes[id].params?.pose ?? '', tracks: api.editor().graph.nodes[id].params?.tracks ?? '' };
    writePose(id, sk, pins);
    // (the press goes on as a drag of the new pin: place and bend in one, B on bbops.live, 30 Dec)
    drag = { kind: 'pin', id, sk, pins, i: pins.length - 1, before, moved: false, placed: true, eye: eyeFor(parts()), take: takeNow() ? [{ t: performance.now(), at: pins.at(-1).at.slice() }] : null };
    say(pins.length === 1 ? 'A pin: drag it, and the figure bends' : 'Another pin: drag it');
    return true;
  }
  // A pin holds (red: it stays where it is) or pulls (lime). The pin button in its row, or a double click on it; a plain
  // click no longer does it (both pins of B were red by accident, and nothing bent).
  function holdPin(i) {
    const st = poseNow(); if (!st || !st.pins[i]) return;
    const pins = st.pins.map((p) => ({ ...p, rest: p.rest.slice(), at: p.at.slice() }));
    pins[i].red = !pins[i].red;
    writePose(st.id, st.sk, pins); api.done(st.id);
    say(pins[i].red ? `Pin ${i + 1} holds` : `Pin ${i + 1} pulls: drag it`); draw();
  }

  function movePin(e) {
    const d = drag, f = F(), pin = d.pins[d.i];
    const Q = d.eye && onPlane(rayAt(f, d.eye, local(e, f)), pin.at, d.eye.look);
    if (!Q) return; // (a pin that holds is moved too: it holds at its new place)
    pin.at = Q; d.moved = true;
    if (d.take) d.take.push({ t: performance.now(), at: Q.slice() });
    writePose(d.id, d.sk, d.pins);
    draw();
  }
  function endPin(d, cancel) {
    if (cancel) { api.set(d.id, 'pins', d.before.pins); api.set(d.id, 'pose', d.before.pose); api.set(d.id, 'tracks', d.before.tracks); api.done(d.id); draw(); return; }
    // a recording: the drag again, RATE times a second, as a loop; the pin stays where it began (another take of the
    // same pin takes the place of the one before)
    if (d.take && d.take.length > 2 && d.take.at(-1).t - d.take[0].t > 150) {
      const t0 = d.take[0].t, seconds = (d.take.at(-1).t - t0) / 1000, n = Math.max(2, Math.round(seconds * RATE) + 1), at = [];
      for (let k = 0, j = 0; k < n; k++) {
        const t = t0 + (k / (n - 1)) * seconds * 1000;
        while (j < d.take.length - 2 && d.take[j + 1].t < t) j++;
        const a = d.take[j], b = d.take[j + 1], u = Math.min(1, Math.max(0, (t - a.t) / Math.max(b.t - a.t, 1e-6)));
        at.push(a.at.map((v, i) => v + (b.at[i] - v) * u));
      }
      const list = tracksOf(d.before.tracks).filter((r) => r.pin !== d.i);
      list.push({ pin: d.i, seconds, speed: 1, reverse: false, offset: 0, smooth: 0.1, at });
      d.pins[d.i].at = d.take[0].at.slice();
      armed = false;
      api.set(d.id, 'tracks', tracksText(list)); writePose(d.id, d.sk, d.pins); api.done(d.id); api.play?.();
      say(`Recorded: ${seconds.toFixed(1)} s, it plays as a loop. Hold R and drag another pin to add to it`); draw(); return;
    }
    if (d.moved) moveUsed = true;
    if (!d.moved && !d.placed) say(d.pins[d.i].red ? 'It holds: drag it to move where it holds, or set it to pull in the list' : 'Drag it to bend');
    armed = false;
    api.done(d.id); draw();
  }
  function drawPins(eye, f) {
    const st = poseNow();
    if (!st) return;
    const recorded = new Set(tracksNow().map((r) => r.pin));
    st.pins.forEach((pin, i) => {
      const s = pinScreen(eye, f, pin.at);
      if (s) svg.append(sv('circle', { cx: s[0], cy: s[1], r: i === pinHover ? 7 : 5.5, class: `mpin ${pin.red ? 'red' : 'lime'}${recorded.has(i) ? ' recorded' : ''}${recording ? ' armed' : ''}` }));
    });
  }

  // ---------------------------------------------------------------- Paint (partpaint.js)
  // The colours of the scene: those of its parts, the most used first, then the house colours up to five.
  const hex = (c) => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
  const HOUSE = [[0.867, 1, 0.459], [1, 0.541, 0.361], [0.361, 0.784, 1], [0.165, 0.165, 0.2], [0.957, 0.945, 0.918]];
  function palette(ps) {
    const n = new Map();
    for (const p of ps) { const c = p.param('colour'); if (Array.isArray(c) && c.length >= 3) { const k = hex(c); n.set(k, { c: c.slice(0, 3), n: (n.get(k)?.n || 0) + 1 }); } }
    for (const p of ps) for (const d of dabsOf(p.param('paint'))) if (!d.rub) { const k = hex(d.rgb); n.set(k, { c: d.rgb, n: (n.get(k)?.n || 0) + 0.2 }); }
    const out = [...n.values()].sort((a, b) => b.n - a.n).map((x) => x.c).slice(0, 5);
    for (const c of HOUSE) if (out.length < 5 && !out.some((o) => hex(o) === hex(c))) out.push(c);
    return out;
  }
  // A place on a part in its own space over its half sizes (as the kernel has it: -1 to 1 across it).
  const ownPlace = (p, Q) => unturned(plus(Q, p.P, -1), p.turn).map((v, i) => v / Math.max(p.h[i], 1e-4));
  const meanH = (p) => Math.max((p.h[0] + p.h[1] + p.h[2]) / 3, 1e-4);
  // The colour of a part at a place, its paint as well (for the dropper).
  function colourAt(p, Q) {
    const base = Array.isArray(p.param('colour')) ? p.param('colour').slice(0, 3) : [0.8, 0.8, 0.8], u = ownPlace(p, Q);
    let c = base.slice();
    for (const d of dabsOf(p.param('paint'))) {
      const mh = meanH(p), t = Math.hypot(...[0, 1, 2].map((i) => (u[i] - d.at[i]) * Math.max(p.h[i], 1e-4))) / (d.r * mh), soft = Math.max(d.soft, 0.02), x = Math.min(1, Math.max(0, (t - (1 - soft)) / soft)), k = 1 - x * x * (3 - 2 * x);
      const to = d.rub ? base : d.rgb; c = c.map((v, i) => v + (to[i] - v) * k);
    }
    return c;
  }
  const paintWords = (p, e) => paint.picking ? `Pick a colour off ${nameOf(p)}` : paint.brush === 'fill' ? `Fill ${nameOf(p)}` : paint.brush ? `${paint.brush[0].toUpperCase() + paint.brush.slice(1)} · ⌀ ${cm(2 * paint.r)}${e?.ctrlKey ? ' · rubs out' : ' · Ctrl rubs out'}${e?.shiftKey ? ' · soft' : ` · soft ${Math.round(paint.soft * 100)} %`}` : api.editor().selected === p.id ? `${nameOf(p)} · click again for its material, V for a brush` : `${nameOf(p)} · click for its colours`;
  function material(params, word) {
    const id = api.editor().selected, p = parts().find((q) => q.id === id && !q.model);
    if (!p) return;
    // (the choices at once, as a build; the numbers, such as glow, as numbers, and only those that change: glow wakes
    // when it is written, and its 0 on every material built the whole Shade again, a minute under WebGL2)
    const nums = Object.entries(params).filter(([k, v]) => typeof v === 'number' && !api.wired(id, k) && +(p.param(k) ?? 0) !== v), words = Object.fromEntries(Object.entries(params).filter(([k, v]) => typeof v !== 'number' && !api.wired(id, k)));
    for (const [k, v] of nums) api.set(id, k, v);
    if (Object.keys(words).length) api.kind(id, words);
    api.work?.({ settle: true }); // (the real light at once: the work light shows no material)
    api.done(id); say(`${nameOf(p)} · ${word.toLowerCase()}`); draw();
  }
  function fill(id, c) { api.set(id, 'colour', c.map((v) => Math.round(v * 1000) / 1000)); api.done(id); }
  // A press in Paint: the dropper, a part to pick (its colours; again: its material), a fill, or a stroke of the brush.
  // The place on the part the paint is: on a twin of auto mirror the place on the part it follows; and where a Volume
  // Deform of the Model mirrors (x keeps the right half, y the upper one, z the near one: the other half shows it
  // mirrored), on the other half the place whose paint is seen there (B on bbops.live, 29 Dec: from a side the spot came
  // on the other side of the jar). Q is in the frame of the deform: x right, y down, z near.
  const mirrorOfModel = () => { const n = Object.values(api.editor()?.graph?.nodes || {}).find((q) => q.type === 'volumedeform' && !q.bypass); return String(n?.params?.mirror ?? 'off'); };
  const paintPlace = (got) => {
    const m = mirrorOfModel(), on = (k) => m !== 'off' && m.includes(k);
    let Q = got.twin ? [-got.Q[0], got.Q[1], got.Q[2]] : got.Q;
    if (on('x') && Q[0] < 0) Q = [-Q[0], Q[1], Q[2]];
    if (on('y') && Q[1] > 0) Q = [Q[0], -Q[1], Q[2]];
    if (on('z') && Q[2] < 0) Q = [Q[0], Q[1], -Q[2]];
    return Q;
  };
  function pressPaint(e, got) {
    if (!got || got.part.model) { if (!got && api.editor().selected) api.editor().deselect(); paint.mats = false; return false; }
    const p = got.part, ed = api.editor(), Q = paintPlace(got);
    if (paint.picking) { paint.colour = colourAt(p, Q); paint.picking = false; say(`The brush takes ${hex(paint.colour)}`, e); return false; }
    if (ed.selected !== p.id) { ed.select(p.id); paint.mats = false; if (!paint.brush) return false; }
    else if (!paint.brush) { paint.mats = !paint.mats; return false; }
    if (paint.brush === 'fill') { fill(p.id, e.ctrlKey ? [0.8, 0.8, 0.8] : paint.colour); return false; }
    const before = String(p.param('paint') ?? '');
    drag = { kind: 'paint', id: p.id, p, before, lines: before ? before.split('\n').filter(Boolean) : [], last: null, moved: false, rub: e.ctrlKey || e.metaKey, soft: e.shiftKey ? Math.max(0.7, paint.soft) : paint.soft };
    dab(Q);
    return true;
  }
  function dab(Q) {
    const d = drag, u = ownPlace(d.p, Q), r = paint.r / meanH(d.p);
    if (d.last && Math.hypot(...u.map((v, i) => (v - d.last[i]) * d.p.h[i])) < paint.r * (paint.brush === 'stripe' ? 0.45 : 1.6)) return;
    // (a stripe between two places far apart: the dabs in between too)
    const steps = d.last && paint.brush === 'stripe' ? Math.min(12, Math.floor(Math.hypot(...u.map((v, i) => (v - d.last[i]) * d.p.h[i])) / (paint.r * 0.45))) : 1;
    for (let k = 1; k <= steps; k++) {
      const at = d.last && steps > 1 ? d.last.map((v, i) => v + (u[i] - v) * (k / steps)) : u;
      d.lines.push(dabLine({ at, r, rgb: paint.colour, soft: d.soft, rub: d.rub, mat: d.rub ? 0 : paint.mat }));
    }
    if (d.lines.length > PAINT_N) d.lines.splice(0, d.lines.length - PAINT_N);
    d.last = u; d.moved = true;
    // (the first dab that carries a material: the part gets its third row, a build once; partpaint.js)
    // (the first dab of glow: the part gives light as well, the row heat reads its dabs; a build once. api.kind, not api.set:
    // these are no numbers of the page, and set wrote them without a build, so the dab was only colour until another one)
    api.set(d.id, 'paint', d.lines.join('\n'));
    const rows = { ...(paint.mat && !d.rub && String(d.p.param('paintmat') ?? 'off') !== 'on' ? { paintmat: 'on' } : null), ...(paint.mat === GLOW_MAT && !d.rub && String(d.p.param('paintglow') ?? 'off') !== 'on' ? { paintglow: 'on' } : null) };
    if (Object.keys(rows).length) api.kind(d.id, rows);
  }
  function movePaint(e) {
    const got = under(e);
    cursor = got ? aimAt(got) : null;
    if (got && got.part.id === drag.id) dab(paintPlace(got));
    say(paintWords(drag.p, e), e); draw();
  }
  function drawPaint(ps, eye, f, sel, add) {
    const chosen = ps.find((p) => p.id === sel && !p.model), list = palette(ps);
    swatches.replaceChildren(...list.map((c) => { const b = el('button', { type: 'button', className: `swatch${hex(c) === hex(paint.colour) ? ' on' : ''}`, title: `${hex(c)}: the brush takes it${chosen && !paint.brush ? `, and ${nameOf(chosen)} is filled with it` : ''}` }); b.style.background = hex(c); b.onclick = () => { paint.colour = c.slice(); if (chosen && (!paint.brush || paint.brush === 'fill')) fill(chosen.id, c); draw(); }; return b; }));
    dropper.classList.toggle('on', paint.picking);
    for (const b of paintKinds) b.classList.toggle('on', b.dataset.brush === paint.brush);
    matRow.hidden = !chosen; // (the materials beside the colours as soon as a part is chosen: one click from the colour row)
    const cutter = !!chosen && chosen.cuts;
    for (const b of mats) b.hidden = cutter;
    wallBtn.hidden = !cutter; wallBtn.classList.toggle('on', cutter && String(chosen.param('holewall') ?? 'off') === 'on');
    const m = chosen && String(chosen.param('material') ?? 'none'), g = chosen && +(chosen.param('glow') ?? 0);
    for (const b of mats) b.classList.toggle('on', !!chosen && (b.dataset.mat === 'glow' ? g > 0 : g === 0 && MATS.find((x) => x[0] === b.dataset.mat)[2].material === m));
    for (const p of ps) if (p.id === hover?.id || p.id === sel) for (const line of outline(p, eye, f)) add(line, p.id === sel ? 'mpart lit chosen' : 'mpart lit', p.shape === 'sphere');
    if (cursor && paint.brush && paint.brush !== 'fill') add(ringAround(cursor.Q, cursor.N, paint.r).map((R) => { const q = eye.to(R); return q && toScreen(f, q.at); }).filter(Boolean), 'mbrush paint', true);
    // (the soft edge: an inner ring where the dab begins to fade)
    if (cursor && paint.brush && paint.brush !== 'fill' && paint.soft > 0.03) add(ringAround(cursor.Q, cursor.N, paint.r * (1 - paint.soft)).map((R) => { const q = eye.to(R); return q && toScreen(f, q.at); }).filter(Boolean), 'mbrush paint inner', true);
  }
  // A texture from the library let go on a part (a Noise, Tiles, an Image): it lies on that part in its own space ("map" of
  // its Shape 3D). Anything that does not give a flat field, or a drop on nothing, goes into the graph as before.
  function mapOnto(entry, at) {
    const d = NODES[entry.type], t = d?.types?.out, kind = typeof t === 'string' ? t : t?.type ?? (t?.param ? 'color' : 'mono');
    if (!d || !['mono', 'color', 'vector'].includes(kind)) return false;
    const got = api.active() && under({ clientX: at.x, clientY: at.y });
    if (!got || got.part.model || got.part.cuts) return false;
    const id = api.mapPart(got.part.id, entry.type, entry.params);
    if (!id) return false;
    api.editor().select(got.part.id);
    say(`${entry.title || d.title || entry.type} lies on ${nameOf(got.part)} and moves with it`); draw();
    return true;
  }
  // Draw a part: from the place on the surface where the press was, as large as the drag.
  function startDraw(e, got) {
    const N = normal(got.part, got.Q), c = got.eye.to(got.Q);
    if (!c) return false;
    drag = { kind: 'draw', id: null, Q0: got.Q, N, on: got.part, c: toScreen(got.f, c.at), px: (c.s * got.f.h) / 100, r: 0, cut: false, moved: false };
    // (where it starts clicks onto the middles, faces and corners of the other parts, along the surface)
    if (!e.ctrlKey && !e.metaKey) { const s = snapMove(got.Q, { ...drag, p: { id: null, P: got.Q, h: [0, 0, 0], shape: 'sphere' }, d0: 0 }, parts(), got.eye, got.f); drag.Q0 = s.Q; drag.snapped = s.note; }
    return true;
  }
  function moveDraw(e) {
    const f = F(), p = local(e, f), d = drag;
    d.r = Math.hypot(p[0] - d.c[0], p[1] - d.c[1]) / Math.max(d.px, 1e-6);
    if (e.ctrlKey) d.r = Math.round(d.r * 2) / 2;
    d.cut = e.ctrlKey || e.metaKey;
    say(`${drawing === 'sphere' ? 'Ball' : drawing[0].toUpperCase() + drawing.slice(1)} ⌀ ${cm(2 * d.r)} · ${d.cut ? 'cuts in' : 'adds (Ctrl: cuts in)'}${d.snapped ? ` · at ${d.snapped}` : ''}`, e);
    draw();
  }
  // What a drawn part is: its shape, its middle a little out of the surface (in, for a cut), stood up along the surface.
  function made(d) {
    const f = F(), r = d.r, C = plus(d.Q0, d.N, d.cut ? -r * 0.15 : r * 0.15), turn = uprightTo(d.N), colour = d.on.param('colour');
    const size = drawing === 'sphere' ? { width: 2 * r, height: 2 * r, depth: 2 * r } : drawing === 'box' ? { width: 2 * r, height: r, depth: 2 * r } : { width: 2 * r, height: r, depth: 2 * r };
    const params = { shape: drawing, ...placeParams(C, WH(f)), ...size, ...(drawing === 'sphere' ? {} : turn), ...(colour ? { colour } : {}) };
    for (const [k, v] of Object.entries(params)) if (typeof v === 'number') params[k] = Math.round(v * 100) / 100;
    return { node: { type: 'shape3d', params }, how: { op: d.cut ? 'subtract' : 'union', blend: Math.round(unitsToPx(r * 0.3, HPX(f)) * 10) / 10, near: d.on.of || null } };
  }
  function end(cancel = false, e = null) {
    const d = drag; drag = null; typed = null;
    if (!d) return;
    if (d.kind === 'pin') { endPin(d, cancel); return; }
    if (d.kind === 'paint') { if (cancel) api.set(d.id, 'paint', d.before); if (d.moved || cancel) api.done(d.id); say(''); draw(); return; }
    if (d.kind === 'clay') {
      clearTimeout(d.wait); drag = d; sendClay(cancel ? d.before : undefined); drag = null;
      if (!cancel && clayColour && d.stroke.brush === 'add' && !d.stroke.invert && d.stroke.points.length) {
        const ed = api.editor(), tmp = { g: structuredClone(ed.graph), def: (n) => api.def(n), wh: WH(F()), owner: ed.level.owner };
        for (const id of clayTint(tmp, d.stroke.points.map((q) => q.slice(0, 3)), d.stroke.radius, paint.colour, paint.mat)) { const q = tmp.g.nodes[id].params; api.set(id, 'paint', q.paint); const rows = Object.fromEntries(['paintmat', 'paintglow'].filter((k) => q[k] === 'on' && api.editor().graph.nodes[id]?.params?.[k] !== 'on').map((k) => [k, 'on'])); if (Object.keys(rows).length) api.kind(id, rows); }
      }
      api.done(d.id); d.over = !cancel; if (!cancel && !d.built) api.kept?.();
      // (a stroke only the page works out: the ring reads the clay back once it is cooked)
      if (!cancel && NEAR_BRUSHES.includes(d.stroke.brush)) { const t = String(api.editor().graph.nodes[d.id]?.params?.strokes ?? ''); if (nearIn(t)) readClay(d.id, t); }
      say(''); draw(); return;
    }
    if (d.kind === 'anchor') {
      if (cancel && d.moved) api.set(d.id, 'outline', d.before);
      if (d.moved) api.done(d.id);
      say(''); draw(); return;
    }
    if (d.kind === 'outline') {
      // (on a part: on the plane through all the places where the drag met its surface; the rim then lies on it, so the
      // middle is not sunk further)
      const cut = e?.ctrlKey || e?.metaKey || d.cut, onto = !cancel && !cut && ontoOf(d), wh = WH(F());
      const fit = !onto && d.on && fitted(d.rays, d.hits, d.N);
      const params = !cancel && (onto ? partOf(onto.Q, onto.N, wh, { sunk: 0 }) : fit ? partOf(fit.Q, fit.N, wh, { sunk: 0 }) : partOf(d.Q, d.N, wh, { sunk: d.on ? 0.35 : 0 }));
      if (params) {
        const base = onto?.part || d.on, colour = base?.param('colour');
        // (an arm onto a body: a softer seam, so it grows out of it)
        const blend = Math.round(unitsToPx(params.width * (onto ? 0.14 : 0.06), HPX(F())) * 10) / 10;
        // Auto mirror: drawn onto a part in the middle, away from the middle, a twin on the other side follows it.
        const mirror = twins && !!base && Math.abs(base.P[0]) <= Math.max(1, base.h[0] * 0.2) && Math.abs((params.x - 50) * wh) > params.width * 0.3;
        const got = api.addPart({ type: 'shape3d', params: { ...params, ...(colour ? { colour } : {}) } }, { op: cut ? 'subtract' : 'union', blend, near: base?.of || null, mirror });
        if (got) { api.editor().select(got.id); if (got.twin) say(`${onto ? `Grows onto ${nameOf(onto.part)}` : 'Drawn'} · mirrored: the other side follows`); else if (onto) say(`Grows onto ${nameOf(onto.part)}`); }
        else say('Every input of the Volume Combine is taken: add a Volume Combine for more parts');
      } else if (!cancel) say('Draw a loop: the outline of the part');
      draw(); return;
    }
    if (d.kind === 'draw') {
      if (!cancel && d.r >= 0.5) { const { node, how } = made(d), got = api.addPart(node, how); if (got) api.editor().select(got.id); else say('Every input of the Volume Combine is taken: add a Volume Combine for more parts'); }
      say(''); draw(); return;
    }
    if (d.kind === 'copy') {
      const n = api.editor().graph.nodes[d.id]; say('');
      if (!cancel && d.moved && n) {
        const copy = structuredClone(n); delete copy.x; delete copy.y;
        write(d.id, placeParams(d.P0, WH(F()))); api.done(d.id);
        const made = api.addPart(copy, { op: d.p.op || 'union', blend: d.p.blend ?? 20, near: d.p.of, wiresFrom: d.id });
        if (made) api.editor().select(made.id); else say('Every input of the Volume Combine is taken: add a Volume Combine for more parts');
      } else if (d.moved) { write(d.id, placeParams(d.P0, WH(F()))); api.done(d.id); }
      draw(); return;
    }
    if (cancel && d.moved) { if (d.kind === 'blend') write(d.id, { [d.k]: unitsToPx(d.u0, HPX(F())) }); else if (d.kind === 'corner') write(d.id, cornerSizes(d.p, d.h0, 1)); else if (d.kind === 'face') write(d.id, { ...faceSizes(d, 1, true), ...placeParams(d.P0, WH(F())) }); else if (d.kind === 'turn') write(d.id, { turn: d.t0.turn, tilt: d.t0.tilt }); else write(d.id, placeParams(d.P0, WH(F()))); }
    if (d.moved) api.done(d.id);
    say(''); draw();
  }
  // The wheel over the selected part: its size (all three as much), with Alt its blend. One step back per run of the wheel.
  function wheel(e, got) {
    const p = got.part, ed = api.editor();
    if (p.model || p.id !== ed.selected) return false;
    const f = F(), k = Math.exp(-(e.deltaY || 0) * (e.deltaMode === 1 ? 0.05 : 0.0015));
    if (e.altKey) {
      if (!p.op || !p.of || api.wired(p.of, 'blend' + p.input)) return false;
      const u = Math.max(0, pxToUnits(p.blend, HPX(f)) - (e.deltaY || 0) * (e.deltaMode === 1 ? 0.3 : 0.01));
      api.set(p.of, 'blend' + p.input, Math.round(unitsToPx(u, HPX(f)) * 100) / 100);
      say(`blend ${cm(u)}`, e);
      runOf(p.of);
    } else {
      const patch = {}, own = p.shape === 'sphere' ? ['width'] : ['width', 'height', 'depth']; // (a ball is as wide as it is high)
      for (const [i, key] of ['width', 'height', 'depth'].entries()) if (own.includes(key)) patch[key] = Math.max(0.5, p.h[i] * 2 * k);
      for (const [key, v] of Object.entries(patch)) if (!api.wired(p.id, key)) api.set(p.id, key, Math.round(v * 100) / 100);
      say(`${nameOf(p)} · ${sizeWords({ ...p, h: p.h.map((v) => Math.max(0.25, v * k)) })}`, e);
      runOf(p.id);
    }
    return true;
  }
  function runOf(id) {
    if (wheelRun && wheelRun.id !== id) { clearTimeout(wheelRun.t); api.done(wheelRun.id); }
    clearTimeout(wheelRun?.t);
    wheelRun = { id, t: setTimeout(() => { const w = wheelRun; wheelRun = null; if (w) api.done(w.id); say(''); }, 350) };
  }

  // ---------------------------------------------------------------- events
  // The empty graph over the picture: what lies between the nodes (as studio.js reads it for the Pointer).
  // Over the picture the picture comes first: a wire, a frame or a node card of the graph behind (at a fifth) takes no
  // press there, so a press on the model or the empty picture never grabs one. The class "overpic" takes their pointer
  // events away while the mouse is over the picture (studio.css); a finger that presses at once is caught here (behind).
  // Around the picture the graph is as it was, and Tab goes to the real graph.
  const overPicture = (e) => api.active() && inFrame(F(), local(e, F()));
  const behind = (e) => !!e.target.closest?.('.wires, .frames, .nodes > .node') && overPicture(e);
  const empty = (t, e) => t === api.graph || ['world', 'nodes', 'frames', 'wires'].some((k) => t.classList?.contains(k)) || (!!e && behind(e));
  const front = (e) => { const on = !drag && overPicture(e); if (api.graph.classList.contains('overpic') !== on) api.graph.classList.toggle('overpic', on); };
  addEventListener('pointermove', front, true);
  addEventListener('pointerdown', front, true);
  // The brush gesture (as in Photoshop): Alt + right-drag (Mac: Ctrl + Option + drag) over the picture while a brush is
  // in the hand. Left and right: its size; up and down: its softness (Paint) or its strength (Clay); let go: it is set.
  // It wins over the Alt + right-drag of the view only while a brush of Paint or Clay is in the hand (the wheel and a
  // pinch still bring the view nearer); elsewhere nothing changes. B on bbops.live, 30 Dec.
  let gesture = null, gestureEnded = 0;
  const isGesture = (e) => (e.altKey && e.button === 2) || (MAC && e.altKey && e.ctrlKey && e.button === 0);
  addEventListener('pointerdown', (e) => {
    if (!isGesture(e) || !brushOn() || !mineOrRing(e)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const got = under(e);
    gesture = { x: e.clientX, y: e.clientY, id: e.pointerId, r: mode === 'clay' ? brush.radius : paint.r, v: mode === 'clay' ? brush.strength : paint.soft };
    if (got) cursor = aimAt(got);
    try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ }
    gestureSay(e); draw();
  }, true);
  function gestureSay(e) {
    say(mode === 'clay' ? `⌀ ${cm(2 * brush.radius)} · strength ${Math.round(brush.strength * 100)} %` : `⌀ ${cm(2 * paint.r)} · soft ${Math.round(paint.soft * 100)} %`, e);
  }
  addEventListener('pointermove', (e) => {
    if (!gesture) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const k = Math.exp((e.clientX - gesture.x) / 160), dv = (gesture.y - e.clientY) / 200;
    if (mode === 'clay') { brush.radius = Math.min(60, Math.max(0.3, Math.round(gesture.r * k * 100) / 100)); brush.strength = Math.min(1, Math.max(0.05, Math.round((gesture.v + dv) * 100) / 100)); }
    else { paint.r = Math.min(40, Math.max(0.2, Math.round(gesture.r * k * 100) / 100)); paint.soft = Math.min(1, Math.max(0, Math.round((gesture.v + dv) * 100) / 100)); }
    gestureSay(e); draw();
  }, true);
  const gestureEnd = (e) => { if (!gesture) return; e.preventDefault(); e.stopImmediatePropagation(); gesture = null; gestureEnded = performance.now(); gestureSay(e); draw(); };
  addEventListener('pointerup', gestureEnd, true);
  addEventListener('pointercancel', gestureEnd, true);
  // (no menu of the right button after the gesture)
  addEventListener('contextmenu', (e) => { if (gesture || performance.now() - gestureEnded < 400 || (e.altKey && brushOn() && mineOrRing(e))) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // (a dot of a part is the workspace's also over a wire or a node of the graph behind, which is at a fifth)
  const onMark = (e) => { if (!marks.length) return false; const f = F(), p = local(e, f), R = matchMedia('(pointer: coarse)').matches ? 22 : 9; return marks.some((m) => Math.hypot(m.x - p[0], m.y - p[1]) <= R); };
  // (outside the Model only a part or its ring is the workspace's: the rest of the picture stays the studio's)
  const lite = () => api.active() === 'lite', onRing = (e) => !!e.target.closest?.('.modelspace .mring');
  const mine = (e) => { const a = api.active(); return !!a && (a === 'lite' ? (empty(e.target, e) && !!under(e)) || onRing(e) : empty(e.target, e) || (mode !== 'clay' && onMark(e))); };
  const mineOrRing = (e) => { const a = api.active(); return !!a && (a === 'lite' ? mine(e) : empty(e.target, e) || onRing(e)); };
  api.graph.addEventListener('pointermove', (e) => {
    if (drag) return;
    if (!mine(e) || e.buttons) { if (hover || cursor) { hover = null; cursor = null; say(''); draw(); } return; }
    const got = under(e);
    if (mode === 'clay') { cursor = got ? aimAt(got) : null; hover = null; if (got) say(clayWords(brushOf(e), invertOf(e)), e); else if (!wheelRun) say(''); draw(); return; }
    if (mode === 'move') { const was = pinHover; pinHover = pinAt(e); hover = null; const red = pinHover >= 0 && poseNow().pins[pinHover].red; api.graph.style.cursor = pinHover < 0 ? '' : red ? 'move' : 'grab'; say(pinHover >= 0 ? `${red ? 'Holds: drag moves where it holds · double-click: it pulls' : 'Drag to bend · double-click: it holds'} · Ctrl + click takes it off` : got ? 'Click and drag: a pin here, and it bends' : '', e); if (was !== pinHover) draw(); return; }
    if (mode === 'paint') { cursor = got && paint.brush && paint.brush !== 'fill' ? aimAt(got) : null; hover = got ? { id: got.part.id } : null; if (got) say(paintWords(got.part, e), e); else if (!wheelRun) say(''); draw(); return; }
    if ((got?.part.id ?? null) !== (hover?.id ?? null)) { hover = got ? { id: got.part.id } : null; draw(); }
    if (got) say(words(got.part), e); else if (!wheelRun) say('');
  }, true);
  api.graph.addEventListener('pointerleave', () => { if (!drag && hover) { hover = null; say(''); draw(); } });
  api.graph.addEventListener('pointerdown', (e) => {
    if (mine(e) && e.button === 0) hintUntil = 0;
    if (!mine(e) || e.button !== 0 || e.altKey || (e.metaKey && mode !== 'clay')) return; // (Alt: the view camera, studio.js)
    const got = under(e);
    e.preventDefault(); e.stopImmediatePropagation();
    api.graph.focus({ preventScroll: true });
    if (mode === 'clay') { if (got && startClay(e, got)) try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ } draw(); return; }
    if (mode === 'move') { if (pressPin(e, got)) try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ } draw(); return; }
    if (mode === 'paint') { if (pressPaint(e, got)) try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ } draw(); return; }
    if (mode === 'shape' && drawing === 'outline') { if (startOutline(e, got)) try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ } return; }
    if (!got) { if (api.editor().selected) api.editor().deselect(); return; }
    if (mode === 'shape' && drawing) { if (startDraw(e, got)) try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ } return; }
    if (api.editor().selected !== got.part.id) api.editor().select(got.part.id);
    if (mode === 'shape' && !got.mark && startSlide(e, got)) { try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ } }
    draw();
  }, true);
  // Alt + drag on the selected part copies it, and the copy slides from there; Alt + drag anywhere else turns the view
  // (studio.js). On window: before that Alt + drag of the view.
  addEventListener('pointerdown', (e) => {
    if (!e.altKey || e.button !== 0 || lite() || !mineOrRing(e) || mode !== 'shape' || drawing) return;
    const got = under(e), p = got?.part, ed = api.editor(), n = p && ed.graph.nodes[p.id];
    if (!p || p.model || p.id !== ed.selected || !n || p.role !== 'part') return;
    e.preventDefault(); e.stopImmediatePropagation();
    // the part itself goes along with the hand; where it is let go a copy lands, and the part goes back (end)
    if (startSlide(e, got)) { drag.kind = 'copy'; try { api.graph.setPointerCapture(e.pointerId); } catch { /* gone */ } }
    say(`a copy of ${nameOf(p)}`, e); draw();
  }, true);
  const moveAny = (e) => { if (!drag || pair) return; e.stopImmediatePropagation(); if (drag.kind === 'blend') moveBlend(e); else if (drag.kind === 'draw') moveDraw(e); else if (drag.kind === 'outline') moveOutline(e); else if (drag.kind === 'anchor') moveAnchor(e); else if (drag.kind === 'clay') moveClay(e); else if (drag.kind === 'corner') moveCorner(e); else if (drag.kind === 'face') moveFace(e); else if (drag.kind === 'paint') movePaint(e); else if (drag.kind === 'pin') movePin(e); else moveSlide(e); };
  const upAny = (e) => { if (!drag) return; e.stopImmediatePropagation(); end(false, e); };
  for (const t of [api.graph, svg]) { t.addEventListener('pointermove', moveAny, true); t.addEventListener('pointerup', upAny, true); t.addEventListener('pointercancel', () => end(true), true); }
  api.graph.addEventListener('dblclick', (e) => {
    if (!mine(e)) return;
    if (mode === 'move' && pinAt(e) >= 0) { e.preventDefault(); e.stopImmediatePropagation(); holdPin(pinAt(e)); return; }
    const got = under(e);
    if (!got) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (lite()) { api.editor().enter(got.part.id); return; } // (outside: into the Model, that part chosen)
    if (got.part.model) api.editor().enter(got.part.id);
  }, true);
  // Two fingers on the picture: the view turns with their middle and comes nearer with a pinch (the view camera of
  // viewcam.js). A part in the hand of the first finger lets go of it, back where it was.
  const touches = new Map(); let pair = null;
  const mid = () => { const [a, b] = [...touches.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
  addEventListener('pointerdown', (e) => { // (on window: before the press of one finger on the graph below)
    if (e.pointerType !== 'touch' || !api.active() || !api.graph.contains(e.target)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2 && !pair && mine(e)) {
      if (drag) end(true);
      const m = mid(); pair = { x: m.x, y: m.y, d: m.d };
      api.nav({ phase: 'start', button: 0, x: m.x, y: m.y });
      e.preventDefault(); e.stopImmediatePropagation();
    }
  }, true);
  api.graph.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || !touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!pair || touches.size < 2) return;
    e.stopImmediatePropagation();
    const m = mid(), k = m.d > 8 && pair.d > 8 ? Math.log(m.d / pair.d) : 0;
    if (Math.abs(k) > 0.015) {
      // a pinch: nearer by as much, and the turn starts again from here (it turns from where it began)
      api.nav({ phase: 'end', button: 0 }); api.nav({ phase: 'wheel', pinch: true, deltaY: -100 * k, x: m.x, y: m.y }); api.nav({ phase: 'start', button: 0, x: m.x, y: m.y });
      Object.assign(pair, { x: m.x, y: m.y, d: m.d });
    } else api.nav({ phase: 'move', button: 0, dx: m.x - pair.x, dy: m.y - pair.y, x: pair.x, y: pair.y });
  }, true);
  const lift = (e) => { if (e.pointerType !== 'touch') return; touches.delete(e.pointerId); if (pair && touches.size < 2) { api.nav({ phase: 'end', button: 0 }); pair = null; e.stopImmediatePropagation(); } };
  api.graph.addEventListener('pointerup', lift, true); api.graph.addEventListener('pointercancel', lift, true);
  // The wheel: over the selected part its size (or with Alt its blend); elsewhere on the picture the view camera comes
  // nearer, as it does over the picture without nodes. (On window, before the Alt + wheel of the view in studio.js.)
  addEventListener('wheel', (e) => {
    if (!mineOrRing(e) || e.ctrlKey) return;
    const got = under(e);
    if (got && mode === 'shape' && wheel(e, got)) { e.preventDefault(); e.stopImmediatePropagation(); draw(); return; }
    // over the clay: the size of the brush, with Alt its strength
    if (got && mode === 'paint' && paint.brush && paint.brush !== 'fill') {
      paint.r = Math.min(40, Math.max(0.2, Math.round(paint.r * Math.exp(-Math.sign(e.deltaY || e.deltaX) * 0.1) * 100) / 100));
      cursor = aimAt(got); say(paintWords(got.part, e), e);
      e.preventDefault(); e.stopImmediatePropagation(); draw(); return;
    }
    if (got && mode === 'clay') {
      const k = Math.exp(-Math.sign(e.deltaY || e.deltaX) * 0.1);
      if (e.altKey) brush.strength = Math.min(1, Math.max(0.05, Math.round(brush.strength * k * 100) / 100)); else brush.radius = Math.min(60, Math.max(0.3, Math.round(brush.radius * k * 100) / 100));
      cursor = aimAt(got); say(clayWords(brushOf(e), invertOf(e)), e);
      e.preventDefault(); e.stopImmediatePropagation(); draw(); return;
    }
    if (e.altKey || lite()) return; // (the Alt + wheel of the view; outside the Model the wheel of the studio)
    e.preventDefault(); e.stopImmediatePropagation();
    api.nav({ phase: 'wheel', deltaY: e.deltaY, deltaX: e.deltaX, pinch: false, line: e.deltaMode === 1, deltaMode: e.deltaMode, shift: e.shiftKey, alt: false, x: e.clientX, y: e.clientY });
  }, { capture: true, passive: false });
  // The keys of the workspace, while it is open and nothing is typed into.
  // (in Move R is held while a pin is dragged: that drag is recorded)
  addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'r' && recording) { recording = false; say(''); draw(); } }, true);
  addEventListener('blur', () => { recording = false; });
  addEventListener('keydown', (e) => {
    if (api.active() && mode === 'move' && e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey && !typing(e.target)) {
      if (!recording) { recording = true; say('Recording: drag a lime pin, and it plays as a loop when you let go'); draw(); }
      e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (!api.active() || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    // outside the Model no keys of its own: Escape lets go of the part in the hand, or of the part chosen, and the rest is
    // the studio's (I goes in)
    if (lite()) { if (e.key === 'Escape' && (drag || api.editor().selected)) { if (drag) end(true); else api.editor().deselect(); e.preventDefault(); e.stopImmediatePropagation(); draw(); } return; }
    const key = e.key.toLowerCase();
    if (drag?.kind === 'blend' && (/^[0-9.]$/.test(e.key) || e.key === 'Backspace' || e.key === 'Enter' || e.key === 'Escape')) {
      if (e.key === 'Escape') end(true);
      else if (e.key === 'Enter') { if (typed) { write(drag.id, { [drag.k]: unitsToPx(+typed || 0, HPX(F())) }); } end(); }
      else { typed = e.key === 'Backspace' ? (typed || '').slice(0, -1) : (typed || '') + e.key; say(`blend = ${typed}▍ cm  Enter`); }
      e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (drag && e.key === 'Escape') { end(true); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (drawing && e.key === 'Escape') { drawing = null; draw(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.altKey) return;
    // Escape: let go of the part, and with nothing selected back out of the Model (wherever the focus is: after a press
    // in the picture it may be on the ring)
    if (e.key === 'Escape') { const ed = api.editor(); if (ed.shown && ed.graph.nodes[ed.shown] && !ed.def(ed.shown)?.sink) ed.setView(ed.shown, { step: true }); else if (ed.selected) ed.deselect(); else ed.leave(); /* (a step of the strip shown: the whole model first) */ e.preventDefault(); e.stopImmediatePropagation(); draw(); return; }
    // Tab: the graph of the Model as a see-through layer over the picture, Tab again away (in the studio Tab adds a node)
    if (e.key === 'Tab' && !e.shiftKey && !e.target.closest?.('.modelstrip')) { document.body.classList.toggle('suite-nodes'); // (Tab on a step of the strip goes to it in the graph: modelstrip.js)
      say(document.body.classList.contains('suite-nodes') ? 'The nodes of the Model: Tab again hides them' : ''); e.preventDefault(); e.stopImmediatePropagation(); draw(); return; }
    const m = MODES.find((x) => x.key === e.key);
    if (m) { if (!m.later) setMode(m.id); }
    // (in Clay the letters are its brushes: G, S and X are not the arrows, the sizes and snapping off there)
    else if (mode === 'paint' && key === 'v') { const order = [null, 'spot', 'stripe', 'fill']; paint.brush = order[(order.indexOf(paint.brush) + 1) % order.length]; paint.picking = false; say(paint.brush ? `${paint.brush[0].toUpperCase() + paint.brush.slice(1)} · V for the next brush` : 'No brush: a click picks a part, again its material'); }
    else if (mode === 'paint' && (e.key === '[' || e.key === ']')) { paint.r = Math.min(40, Math.max(0.2, Math.round(paint.r * (e.key === ']' ? 1.25 : 0.8) * 100) / 100)); }
    else if (mode === 'clay' && KINDS[key] && !e.shiftKey) { brush.kind = KINDS[key]; say(clayWords(brush.kind)); }
    else if (mode === 'clay' && (e.key === '[' || e.key === ']')) { brush.radius = Math.min(60, Math.max(0.3, Math.round(brush.radius * (e.key === ']' ? 1.25 : 0.8) * 100) / 100)); say(clayWords(brush.kind)); }
    else if (key === 'l') { light.lock = !light.lock; api.workLock?.(light.lock); say(light.lock ? 'Work light held: L again for the real light' : 'The real light when you stop'); }
    else if (mode === 'shape' && (key === 'w' || key === 'g')) { arrows = !arrows; turning = false; rings = false; api.redraw(); }
    else if (key === 'j' && mode === 'shape') { rings = !rings; arrows = false; turning = false; api.redraw(); say(rings ? 'Rings: drag one to turn the part around that axis (Ctrl: steps of 15°, Escape: back), J again to hide them' : ''); }
    else if (mode === 'shape' && key === 'r') { turning = !turning; arrows = false; rings = false; api.redraw(); say(turning ? 'Turn: drag a part (Ctrl: steps of 15°), R again to slide' : ''); }
    else if (mode === 'shape' && key === 's' && !e.shiftKey) { sizes = !sizes; api.redraw(); }
    // (the letters of Shape do nothing in the other modes, where they used to act on Shape unseen: one meaning a key,
    // per mode, as the tips of the tools say; 1 to 5, Esc, F and L work everywhere)
    else if ('wgrsj'.includes(key) && key.length === 1) { /* nothing */ }
    else return;
    e.preventDefault(); e.stopImmediatePropagation(); draw();
  }, true);

  return {
    draw,
    get mode() { return mode; }, setMode, mapOnto, poseNow, tracksNow,
    // (the brush in the hand of Paint, for a test: read it, or set it)
    get barSaw() { return barSaw; },
    // What the person points at in the suite, for an agent that looks through the studio (agent.mjs studio --see): the
    // Model, the mode, the selected part, the part under the pointer and the brush in the hand
    pointing() {
      if (!api.active()) return null;
      const ed = api.editor(), st = poseNow();
      // (outside the Model, its picture in the studio: which part is chosen and under the pointer, no mode)
      if (lite()) return { model: ed.level.path.join('/'), outside: true, selected: ed.selected || null, under: hover?.id ?? null };
      return { model: ed.level.path.join('/'), mode, selected: ed.selected || null, under: mode === 'move' && pinHover >= 0 ? `pin ${pinHover + 1}` : hover?.id ?? null,
        brush: mode === 'clay' ? { kind: brush.kind, radius: brush.radius, strength: brush.strength } : mode === 'paint' && paint.brush ? { kind: paint.brush, radius: paint.r, soft: paint.soft } : null,
        pins: st ? st.pins.map((p, i) => ({ pin: i + 1, holds: !!p.red })) : [] };
    },
    brushNow(set) { if (set) Object.assign(paint, set); return { r: paint.r, soft: paint.soft, radius: brush.radius, strength: brush.strength }; },
    // what gizmo.js shows of the selected part in the workspace: the arrows only on demand (W, G), its size handles
    // unless S hid them, and no ring at every other shape (the hover does that here)
    arrows: () => api.active() && mode === 'shape' && arrows,
    rings: () => api.active() && mode === 'shape' && rings,
    sizes: () => !api.active() || (mode === 'shape' && sizes),
    partIds: () => parts().map((p) => p.id), // (one per part; a Model in it once per shape)
    get marks() { return marks; }, // (where the faint dots are, in the frame of the picture)
    get lightLocked() { return light.lock; },
    brush, get cursor() { return cursor; },
    get turning() { return turning; }, get drawing() { return drawing; }, setDrawing(shape) { drawing = shape; mode = 'shape'; draw(); },
    get busy() { return !!drag; },
    picture, // (a picture dropped on the workspace, studio.js: parts of the Model, pictureoutline.js)
    get pictureParts() { return madeNow(); },
    parts, facts, // (for the tests)
    // where a part is on the screen (its middle, in pixels of the window), for the tests
    // (where a place in space is on the page, for tests: the snaps are a few pixels wide)
    // the way the view looks, through the middle of the picture (towards the scene)
    looking() { const ps = parts(), eye = eyeFor(ps), f = F(); return eye ? norm3(rayAt(f, eye, [f.l + f.w / 2, f.t + f.h / 2]).d) : null; },
        // the clay read back from the page (for how many strokes, and how often it was read)
    clayRead: () => ({ text: clayRead?.text.length ?? 0, reads }),
        screenAt(Q) { const ps = parts(), eye = eyeFor(ps), f = F(), q = eye?.to(Q); return q ? toScreen(f, q.at).map((v, i) => v + (i ? f.oy : f.ox)) : null; },
    guides: () => (drag?.guides || []).map((h) => ({ axis: h.axis, what: h.target.what, label: h.target.label })),
    // A hand on the Model (a drag, the gesture of the brush): the step of an agent waits for it (studio.js follow).
    busy: () => !!drag || !!gesture,
    // What the step of an agent changed (ids at this level): its parts lit in lime for a moment.
    flash(ids) { flashIds = new Set(ids); flashUntil = performance.now() + 2500; draw(); setTimeout(() => draw(), 2600); },
    get flashing() { return performance.now() < flashUntil ? [...flashIds] : []; },
    // (the pins on the screen, for a test: [x, y] in the window)
    pinsOnScreen() { const st = poseNow(), f = F(), eye = st && eyeFor(parts()); return st && eye ? st.pins.map((p) => { const q = pinScreen(eye, f, p.at); return q && [q[0] + f.ox, q[1] + f.oy]; }) : []; },
    screenOf(id) { const ps = parts(), eye = eyeFor(ps), p = ps.find((q) => q.id === id), f = F(), q = p && eye?.to(p.P); return q ? toScreen(f, q.at).map((v, i) => v + (i ? f.oy : f.ox)) : null; },
    ring: () => { const ps = parts(), eye = eyeFor(ps), f = F(), r = eye && ringOf(ps, eye, f); if (!r) return null; const m = eye.to(r.p.P), mc = m ? toScreen(f, m.at) : r.c, far = r.pts.reduce((a, q) => (Math.hypot(q[0] - mc[0], q[1] - mc[1]) > Math.hypot(a[0] - mc[0], a[1] - mc[1]) ? q : a)); return { c: [r.c[0] + f.ox, r.c[1] + f.oy], at: [far[0] + f.ox, far[1] + f.oy], units: r.units }; }, // (at: the point of the ring furthest from the part, where it is not behind it)
    // the part (not a cutter) at a place of the window, for the tests
    partAt(x, y) { const ps = parts().filter((q) => !q.cuts), eye = eyeFor(ps), f = F(); return eye ? pick(ps, rayAt(f, eye, [x - f.ox, y - f.oy]))?.part.id ?? null : null; },
    hovered: () => hover?.id ?? null, label: () => (tag.hidden ? '' : tag.textContent),
  };
}
