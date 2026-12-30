// bbops live studio — the strip at the bottom of the graph inside a Model (runtime/src/graph/model.js).
//
// The graph of the Model as a list of steps, from the first shape to the last step: a part that joins a step stands
// just before it, with its op and blend. A click on a step shows the model as it is there (the display flag on that
// node) and selects it; a click on "Model" or Escape in the picture shows all of it again. Nothing else in a Model
// shows less than the whole model (graph.js setView): selecting, adding and Display leave the picture as it is. A step of the trunk can be dragged to another place
// (edit.js, moveStep: the trunk is wired again). Tab on a step goes to it in the real graph. Nothing here is kept
// apart from the graph: every step is a node, every op a slider. A Sculpt (the clay of Clay, key 2) says how many
// strokes it has, and a slider beside it turns them back and forth (its "played"): the sculpt as it was, stroke by stroke.
// While a Sculpt on bricks replays its strokes in the background (core/sculpts.js), it says "cooking" and how far it is.

import { modelSteps } from '../runtime/src/graph/model.js';
import { defOf } from '../runtime/src/graph/subnet.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const SHAPE_WORDS = { shape3d: (n) => n.params?.shape || 'sphere' };
const strokesIn = (n) => String(n.params?.strokes || '').split('\n').filter((l) => l.trim()).length;

// agent(): the ids an agent changed in its last step (a file it wrote, taken over: studio.js takeFile); they have a lilac edge.
export function createModelStrip(host, editor, library, { set = null, done = null, changed = null, cooking = null, agent = () => null } = {}) {
  let drawn = '';
  // (cooking(): what the page says, [{ id, done, of, full }]; one Sculpt in a Model, so the first that cooks is it)
  const cookWords = () => { const c = cooking?.() || []; const k = c.find((x) => x.of > 0); return k ? `cooking ${k.done} of ${k.of}` : c.some((x) => x.full) ? 'bricks full' : ''; };
  if (cooking) setInterval(() => { if (host.hidden) return; const t = cookWords(); for (const n of host.querySelectorAll('.cooking')) if (n.textContent !== t) { n.textContent = t; n.hidden = !t; } }, 250);
  const nameOf = (id) => {
    const n = editor().graph.nodes[id], d = editor().def(id), word = SHAPE_WORDS[n?.type]?.(n);
    return n?.title || (word ? word[0].toUpperCase() + word.slice(1) : d?.title || id);
  };
  function draw() {
    const ed = editor(), owner = ed?.level.owner;
    if (!ed || owner?.kind !== 'model' || ed.level.locked) { if (!host.hidden) { host.hidden = true; host.replaceChildren(); } drawn = ''; return; }
    const g = ed.graph, steps = modelSteps(g, (n) => defOf(n, library()));
    const shown = ed.shown, picked = ed.selected;
    const by = agent() || new Set(), key = JSON.stringify([steps, shown, picked, [...by], steps.map((s) => nameOf(s.id)), steps.map((s) => (g.nodes[s.id]?.type === 'sculpt' ? strokesIn(g.nodes[s.id]) : 0))]);
    if (key === drawn) return; // (this runs at every draw of the graph)
    drawn = key;
    host.hidden = false;
    const trunk = steps.filter((s) => s.role === 'trunk').map((s) => s.id);
    const chip = (s) => {
      const at = trunk.indexOf(s.id), moves = at > 0;
      const b = el('button', { type: 'button', className: `step ${s.role}${shown === s.id ? ' shown' : ''}${picked === s.id ? ' picked' : ''}${by.has(s.id) ? ' agent' : ''}`, draggable: moves,
        title: `${nameOf(s.id)}: click to see the model as it is here${moves ? ', drag to move this step' : ''}, Tab to go to it in the graph` },
      s.role === 'part' ? el('i', { textContent: '+' }) : '', el('span', { textContent: nameOf(s.id) }),
      s.op ? el('small', { textContent: s.op === 'as mode' ? 'as mode' : `${s.op} ${Math.round(+s.blend)}` }) : '',
      g.nodes[s.id]?.type === 'sculpt' ? el('small', { textContent: `${strokesIn(g.nodes[s.id])} strokes` }) : '',
      g.nodes[s.id]?.type === 'sculpt' ? el('small', { className: 'cooking', textContent: cookWords(), hidden: !cookWords(), title: 'The strokes are worked out again in the background (something before the last stroke, or the shape it sculpts on, changed); the clay as it was stays in sight until then' }) : '');
      b.dataset.id = s.id;
      b.onclick = () => { const e = editor(); if (e.shown !== s.id) e.setView(s.id, { step: true }); e.select(s.id); };
      b.onkeydown = (e) => {
        if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); editor().focus(s.id); document.getElementById('graph')?.focus({ preventScroll: true }); }
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); (e.key === 'ArrowRight' ? b.nextElementSibling : b.previousElementSibling)?.focus(); }
        else if (e.key === 'Escape') { e.preventDefault(); editor().leave(); }
        e.stopPropagation();
      };
      if (moves) b.ondragstart = (e) => { e.dataTransfer.setData('text/x-bbops-step', s.id); e.dataTransfer.effectAllowed = 'move'; host.classList.add('dragging'); };
      b.ondragend = () => host.classList.remove('dragging');
      if (at >= 0) {
        b.ondragover = (e) => { if (at > 0 && e.dataTransfer.types.includes('text/x-bbops-step')) { e.preventDefault(); b.classList.add('over'); } };
        b.ondragleave = () => b.classList.remove('over');
        b.ondrop = (e) => { e.preventDefault(); b.classList.remove('over'); const id = e.dataTransfer.getData('text/x-bbops-step'); if (id && id !== s.id) editor().moveStep(id, at); };
      }
      if (g.nodes[s.id]?.type !== 'sculpt' || !set) return b;
      // (the strokes of the clay turned back: "played", written as a hand writes it, one step back per drag)
      const n = g.nodes[s.id], r = el('input', { type: 'range', min: 0, max: 1, step: 0.001, value: String(n.params?.played ?? 1), className: 'played', title: 'Turn the strokes back: the clay as it was, stroke by stroke ("played" of the Sculpt)' });
      r.oninput = () => set(s.id, 'played', +r.value); r.onchange = () => { done?.(s.id); changed?.(); };
      r.onkeydown = (e) => e.stopPropagation();
      return el('span', { className: 'clay' }, b, r);
    };
    const whole = el('button', { type: 'button', className: 'step whole' + (!shown || !g.nodes[shown] ? ' shown' : ''), textContent: 'Model', title: 'Show the whole model again' });
    whole.onclick = () => { const e = editor(); if (e.shown && g.nodes[e.shown]) e.setView(e.shown, { step: true }); };
    host.replaceChildren(el('b', { textContent: 'Steps' }), ...steps.filter((s) => s.role !== 'more').map(chip), el('i', { className: 'arrow', textContent: '→' }), whole,
      ...steps.filter((s) => s.role === 'more').map(chip));
  }
  return { draw };
}
