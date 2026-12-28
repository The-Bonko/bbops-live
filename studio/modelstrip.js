// bbops live studio — the strip at the bottom of the graph inside a Model (runtime/src/graph/model.js).
//
// The graph of the Model as a list of steps, from the first shape to the last step: a part that joins a step stands
// just before it, with its op and blend. A click on a step shows the model as it is there (the display flag on that
// node) and selects it; a click on "Model" shows all of it again. A step of the trunk can be dragged to another place
// (edit.js, moveStep: the trunk is wired again). Tab on a step goes to it in the real graph. Nothing here is kept
// apart from the graph: every step is a node, every op a slider.

import { modelSteps } from '../runtime/src/graph/model.js';
import { defOf } from '../runtime/src/graph/subnet.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const SHAPE_WORDS = { shape3d: (n) => n.params?.shape || 'sphere' };

export function createModelStrip(host, editor, library) {
  let drawn = '';
  const nameOf = (id) => {
    const n = editor().graph.nodes[id], d = editor().def(id), word = SHAPE_WORDS[n?.type]?.(n);
    return n?.title || (word ? word[0].toUpperCase() + word.slice(1) : d?.title || id);
  };
  function draw() {
    const ed = editor(), owner = ed?.level.owner;
    if (!ed || owner?.kind !== 'model' || ed.level.locked) { if (!host.hidden) { host.hidden = true; host.replaceChildren(); } drawn = ''; return; }
    const g = ed.graph, steps = modelSteps(g, (n) => defOf(n, library()));
    const shown = ed.shown, picked = ed.selected;
    const key = JSON.stringify([steps, shown, picked, steps.map((s) => nameOf(s.id))]);
    if (key === drawn) return; // (this runs at every draw of the graph)
    drawn = key;
    host.hidden = false;
    const trunk = steps.filter((s) => s.role === 'trunk').map((s) => s.id);
    const chip = (s) => {
      const at = trunk.indexOf(s.id), moves = at > 0;
      const b = el('button', { type: 'button', className: `step ${s.role}${shown === s.id ? ' shown' : ''}${picked === s.id ? ' picked' : ''}`, draggable: moves,
        title: `${nameOf(s.id)}: click to see the model as it is here${moves ? ', drag to move this step' : ''}, Tab to go to it in the graph` },
      s.role === 'part' ? el('i', { textContent: '+' }) : '', el('span', { textContent: nameOf(s.id) }),
      s.op ? el('small', { textContent: s.op === 'as mode' ? 'as mode' : `${s.op} ${Math.round(+s.blend)}` }) : '');
      b.dataset.id = s.id;
      b.onclick = () => { const e = editor(); if (e.shown !== s.id) e.setView(s.id); e.select(s.id); };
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
      return b;
    };
    const whole = el('button', { type: 'button', className: 'step whole' + (!shown || !g.nodes[shown] ? ' shown' : ''), textContent: 'Model', title: 'Show the whole model again' });
    whole.onclick = () => { const e = editor(); if (e.shown && g.nodes[e.shown]) e.setView(e.shown); };
    host.replaceChildren(el('b', { textContent: 'Steps' }), ...steps.filter((s) => s.role !== 'more').map(chip), el('i', { className: 'arrow', textContent: '→' }), whole,
      ...steps.filter((s) => s.role === 'more').map(chip));
  }
  return { draw };
}
