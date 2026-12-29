// bbops live studio — the Values view of the context panel: the values of the project (runtime/src/graph/vars.js).
//
// A row per value: its name, what it is at the start, whether the visitor's browser keeps it, and what it is now while
// the work plays. "+ Value" adds one. A value is read by name: a Page In with that name, a Text with {name}; it is set by
// an Event Out with that name (its count, or what is wired into its "value") and by the host page. The list is part of
// the graph (graph.vars), so undo and saving go with it; changing it builds the graph again.
//
// io: { graph(): the graph the page plays, locked(): true when it cannot be changed, write(list): the new list (the
// studio keeps it in the graph, in the history, and sends the graph again) }.

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const VALID = /^[A-Za-z_][\w-]*$/;
// What is typed as a start value: a number when it reads as one, else the words.
const parsed = (s) => { const t = String(s).trim(); return t !== '' && Number.isFinite(Number(t)) ? Number(t) : t; };

export function createValues(host, io) {
  const list = el('div', { className: 'vlist' }), add = el('button', { type: 'button', className: 'vadd', textContent: '+ Value', title: 'A value of the project: a number or words with a name, that every part can read and set by that name' });
  const help = el('p', { className: 'hint', textContent: 'Read a value with a Page In of the same name, or in a Text with {name}. Set it with an Event Out of that name (its count, or its "value"), or from the page: bbopsLive.input(name, value).' });
  host.append(list, add, help);
  let now = {}, shown = false;
  const vars = () => (Array.isArray(io.graph()?.vars) ? io.graph().vars : []);
  const write = (next) => { if (!io.locked()) io.write(next.length ? next : null); };
  const freeName = () => { let i = 1; while (vars().some((v) => v.name === 'value' + i)) i++; return 'value' + i; };
  add.onclick = () => write([...vars(), { name: vars().length ? freeName() : 'score', v: 0 }]);

  function draw() {
    if (!shown) return;
    const all = vars();
    add.disabled = io.locked();
    list.replaceChildren(...all.map((v, i) => {
      const set = (patch) => write(all.map((x, j) => (j === i ? { ...x, ...patch } : x)));
      const name = el('input', { className: 'vname', value: v.name, spellcheck: false, ariaLabel: 'name', title: 'the name it is read and set by' });
      name.onchange = () => { const t = name.value.trim(); if (VALID.test(t) && !all.some((x, j) => j !== i && x.name === t)) set({ name: t }); else name.value = v.name; };
      const start = el('input', { className: 'vstart', value: String(v.v ?? 0), spellcheck: false, ariaLabel: 'start', title: 'what it is at the start: a number, or words' });
      start.onchange = () => set({ v: parsed(start.value) });
      const keep = el('input', { type: 'checkbox', checked: !!v.keep, title: 'kept in the browser of the visitor: the next visit starts from what it was' });
      keep.onchange = () => set({ keep: keep.checked || undefined });
      const live = el('span', { className: 'vnow', title: 'what it is now, while the work plays', textContent: v.name in now ? String(now[v.name]) : '' });
      live.dataset.name = v.name;
      const gone = el('button', { type: 'button', className: 'vgone', textContent: '×', title: 'take this value away', onclick: () => write(all.filter((_, j) => j !== i)) });
      const own = el('input', { type: 'checkbox', checked: !!v.each, title: 'every instance of a comp has its own: an Event Out of this name in a comp sets it for that instance alone, and its Page In reads that one' });
      own.onchange = () => set({ each: own.checked || undefined });
      return el('div', { className: 'vrow' }, name, start, el('label', { className: 'vkeep' }, keep, 'keep'), el('label', { className: 'vkeep veach' }, own, 'per instance'), live, gone);
    }));
  }
  return {
    show(on) { shown = on; host.hidden = !on; if (on) draw(); },
    draw,
    // What the page says the values are now (runtime/src/studio.js, about 15 times a second).
    heard(values) { now = values || {}; if (!shown) return; for (const s of list.querySelectorAll('.vnow')) s.textContent = s.dataset.name in now ? String(now[s.dataset.name]) : ''; },
  };
}
