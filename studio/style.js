// bbops live studio: the style of the project (runtime/src/graph/style.js).
//
// The panel Style holds the list: colours, kinds of type and sizes, each with a name. In the parameters of a node a
// field can follow such a name (mark, typeRow). A change here goes to every comp of the project at once.

import { BOXED, PARTS, STYLES, TYPE_FIELDS, addMode, addTo, differs, dropFrom, dropMode, follow, followed, goBack, inMode, partOf, renameIn, renameMode, setIn, useMode, usesOf } from '../runtime/src/graph/style.js';
import { fromTokens, toTokens } from '../runtime/src/graph/tokens.js';
import { STRETCH, familyOf } from '../runtime/src/graph/textfit.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const FONTS = ['Inter, "Segoe UI", system-ui, sans-serif', 'system-ui, sans-serif', 'Georgia, serif', '"Helvetica Neue", Arial, sans-serif', '"Arial Black", Impact, sans-serif', '"Courier New", monospace', '"Times New Roman", serif'];
const RANGE = { size: [1, 80], weight: [100, 900], tracking: [-0.1, 1], leading: [0.6, 2.5] };
const HELP = { size: 'height of the letters, in % of the canvas height', weight: '100 is thin, 400 normal, 900 black (when the font has it)', tracking: 'space between the letters, in em', leading: 'height of a line' };
const BOX_HELP = { solid: 'how much of the fill there is: 0 leaves only the line', thick: 'how thick the line is, in pixels. 0 is no line', corners: 'how round the corners are, in pixels' }, BOX_RANGE = { solid: [0, 1], thick: [0, 12], corners: [0, 60] };
const SIZE_HELP = { gap: 'the space between two blocks, in % of the shorter side of the canvas', edge: 'the space around everything, in % of the shorter side of the canvas' };

// io: get() the style or null; graphs() of every comp; put(style, done) a change, done: it is finished;
// applied(done) a node follows something else; held() a value is being dragged; valueRow, rgb, hex, embed: of the studio.
export function createStyle(host, io) {
  let open = null; // [part, name]: what is unfolded in the panel
  const names = (part) => Object.keys(io.get()?.[part] || {});
  const finish = (style) => { io.put(style, true); draw(true); };

  // now: something in the panel itself asks for it. Else what is held or typed in stays as it is.
  function draw(now = false) {
    if (host.hidden || io.held() || (!now && host.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName))) return;
    const style = io.get();
    const begin = el('div', { className: 'stylepresets' }, ...Object.entries(STYLES).map(([name, s]) => el('button', { type: 'button', title: `Put the values of ${name} in. Names of your own stay; Undo brings back what was there`,
      onclick: () => { open = null; finish(Object.fromEntries([...PARTS, 'modes'].map((p) => [p, { ...style?.[p], ...structuredClone(s[p]) }]))); } },
    el('span', { className: 'chips' }, ...['ground', 'text', 'accent', 'box'].map((c) => { const i = el('i'); i.style.background = s.colours[c]; return i; })), name)));
    if (!style) {
      host.replaceChildren(el('section', { className: 'block' }, el('h2', { textContent: 'Style' }),
        el('p', { className: 'hint', textContent: 'Colours, type and space with a name, for the whole project. Change a name here and everything that follows it changes along, in every comp. Begin with one of these:' }), begin));
      return;
    }
    host.replaceChildren(modeBlock(style), ...['colours', 'type', 'boxes', 'sizes', 'times'].map((part) => partBlock(inMode(style), part)), cssBlock(style), fileBlock(style), el('section', { className: 'block' }, el('h2', { textContent: 'Other values' }), begin,
      el('div', { className: 'buttons' }, el('button', { type: 'button', textContent: 'No style', title: 'Take the style out of the project. Everything keeps the look it has now', onclick: () => { open = null; io.put(null, true); draw(true); } }))));
  }
  // The modes: which one counts now. What is changed while one is chosen goes into that mode only.
  function modeBlock(style) {
    const pick = (name) => el('button', { type: 'button', className: (style.mode || '') === name ? 'on' : '', textContent: name || 'base', title: name ? `See the project in ${name}, and change what differs there` : 'The style itself: what every mode begins with', onclick: () => finish(useMode(io.get(), name)) });
    const block = el('section', { className: 'block' }, el('h2', { textContent: 'Modes' }), el('div', { className: 'seg wide modes' }, pick(''), ...Object.keys(style.modes || {}).map(pick),
      el('button', { type: 'button', textContent: '+', title: 'A new mode, such as night', ariaLabel: 'A new mode', onclick: () => { finish(addMode(io.get(), 'mode')); host.querySelector('.modename')?.select(); } })));
    if (!style.mode) return block;
    const field = el('input', { type: 'text', className: 'stylename modename', value: style.mode, spellcheck: false, maxLength: 24, ariaLabel: 'Name of the mode' });
    field.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') field.blur(); };
    field.onchange = () => { const next = renameMode(io.get(), style.mode, field.value, io.graphs()); if (next) finish(next); else field.value = style.mode; };
    block.append(el('div', { className: 'param line' }, el('label', { textContent: 'name' }), field, el('button', { type: 'button', className: 'styledrop', textContent: '×', title: 'Take this mode out of the style', onclick: () => finish(dropMode(io.get(), style.mode)) })),
      el('p', { className: 'hint', textContent: `What you change below only counts in ${style.mode}; a dot says it differs. The node Style Mode goes there while it runs, with keys or with a click.` }));
    return block;
  }
  // The way back to what the style itself says, for a name the mode differs in.
  const backRow = (part, name) => (differs(io.get(), part, name) ? [el('div', { className: 'buttons' }, el('button', { type: 'button', textContent: 'As in base', title: 'Let this mode say nothing of its own here', onclick: () => finish(setIn(io.get(), part, name, io.get()[part][name])) }))] : []);
  // CSS that every HTML node of the project has before its own (runtime/src/graph/html.js): classes written once.
  function cssBlock(style) {
    const field = el('textarea', { className: 'stylecss', value: style.css || '', spellcheck: false, rows: 6, placeholder: '.card { padding: 1em; border-radius: 1em; background: var(--live-box-fill); }', ariaLabel: 'CSS for every HTML node' });
    field.onkeydown = (e) => e.stopPropagation(); // (a key typed here is no shortcut)
    field.onchange = () => { const { css: _was, ...rest } = io.get(); finish(field.value.trim() ? { ...rest, css: field.value } : rest); };
    return el('section', { className: 'block' }, el('h2', { textContent: 'CSS' }), field,
      el('p', { className: 'hint', textContent: 'Comes before the CSS of every HTML node, so a class written here once works in all of them. The colours, type and boxes above are there as var(--live-…).' }));
  }
  function fileBlock(style) {
    const note = el('p', { className: 'hint', textContent: 'The Design Tokens format, made to carry a style from one design tool to another.' });
    const save = () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(toTokens(style), null, 2)], { type: 'application/json' })), download: 'style.tokens.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
    const load = () => {
      const input = el('input', { type: 'file', accept: '.json' });
      input.onchange = async () => { if (!input.files[0]) return; let got = null; try { got = fromTokens(JSON.parse(await input.files[0].text()), io.get()); } catch { /* said below */ } if (got) { open = null; finish(got); } else note.textContent = 'There is no style in that file.'; };
      input.click();
    };
    return el('section', { className: 'block' }, el('h2', { textContent: 'File' }), el('div', { className: 'buttons' }, el('button', { type: 'button', textContent: 'Save…', title: 'The whole style as a file, for another project or another tool', onclick: save }), el('button', { type: 'button', textContent: 'Load…', title: 'A file of tokens, or a project: its values come in. Undo brings back what was there', onclick: load })), note);
  }
  const isOpen = (part, name) => open?.[0] === part && open[1] === name;
  const plus = (style, part, wish, title) => el('button', { type: 'button', className: 'styleadd', textContent: '+', title, ariaLabel: title, onclick: () => { const made = addTo(io.get(), part, wish); /* (the style itself, not as a mode shows it: else the mode's values became those of every mode) */ open = [part, made.name]; finish(made.style); host.querySelector('.stylename')?.select(); } });
  function partBlock(style, part) {
    const block = el('section', { className: 'block' }, el('h2', { textContent: { colours: 'Colours', type: 'Type', boxes: 'Boxes', sizes: 'Space', times: 'Movement' }[part] }));
    const uses = (name) => { const n = usesOf(io.graphs(), part, name); return n ? `used ${n}×` : 'not used yet'; };
    const toggle = (name) => () => { open = isOpen(part, name) ? null : [part, name]; draw(true); };
    if (part === 'colours') {
      const list = el('div', { className: 'stylecolours' });
      for (const [name, value] of Object.entries(style.colours)) {
        const swatch = el('i'); swatch.style.background = value;
        list.append(el('button', { type: 'button', className: 'stylecolour' + (isOpen(part, name) ? ' on' : ''), title: `${name}, ${value}, ${uses(name)}`, onclick: toggle(name) }, ...dot(part, name), swatch, el('span', { textContent: name })));
      }
      list.append(plus(style, part, 'colour', 'A colour of your own'));
      block.append(list);
      if (open?.[0] === part && open[1] in style.colours) block.append(colourEditor(style, open[1], list.children[Object.keys(style.colours).indexOf(open[1])].firstChild));
    } else if (part === 'type') {
      for (const [name, t] of Object.entries(style.type)) {
        const word = el('span', { className: 'specimen', textContent: name }), s = word.style, big = el('small');
        const dress = (v) => { s.fontFamily = familyOf(v); s.fontWeight = v.weight; s.letterSpacing = v.tracking + 'em'; s.fontStretch = (STRETCH[v.stretch] || 100) + '%'; s.fontSize = Math.max(12, Math.min(30, 9 + v.size * 1.3)) + 'px'; big.textContent = `${+v.size.toFixed(1)}%`; };
        dress(t);
        block.append(el('button', { type: 'button', className: 'styletype' + (isOpen(part, name) ? ' on' : ''), title: `${name}, ${uses(name)}`, onclick: toggle(name) }, ...dot(part, name), word, big));
        if (isOpen(part, name)) block.append(typeEditor(name, dress));
      }
      block.append(plus(style, part, 'type', 'A kind of type of your own'));
    } else if (part === 'boxes') {
      const list = el('div', { className: 'stylecolours' });
      for (const [name, b] of Object.entries(style.boxes || {})) {
        const look = el('i'), dress = (v) => { const now = inMode(io.get()).colours, c = (x) => now[x] || (x.startsWith('#') ? x : 'transparent'); Object.assign(look.style, { background: `color-mix(in srgb, ${c(v.fill)} ${v.solid * 100}%, transparent)`, boxShadow: v.thick ? `inset 0 0 0 ${Math.min(6, v.thick)}px ${c(v.line)}` : 'none', borderRadius: Math.min(13, v.corners) + 'px' }); };
        dress(b);
        list.append(el('button', { type: 'button', className: 'stylecolour stylebox' + (isOpen(part, name) ? ' on' : ''), title: `${name}, ${uses(name)}`, onclick: toggle(name) }, ...dot(part, name), look, el('span', { textContent: name })));
        look.dress = dress;
      }
      list.append(plus(style, part, 'box', 'A box of your own'));
      block.append(list);
      if (open?.[0] === part && style.boxes?.[open[1]]) block.append(boxEditor(open[1], list.children[Object.keys(style.boxes).indexOf(open[1])].querySelector('i').dress));
    } else if (part === 'times') {
      for (const [name, v] of Object.entries(style.times || {})) {
        block.append(io.valueRow({ name, help: `in seconds; ${uses(name)}`, value: v, base: v, range: [0, 3], put: (n) => io.put(setIn(io.get(), 'times', name, n), false), done: () => io.put(io.get(), true) }));
        block.lastChild.querySelector('label')?.addEventListener('dblclick', toggle(name));
        if (isOpen(part, name)) block.append(el('div', { className: 'styleedit' }, nameRow(style, part, name)));
      }
      block.append(plus(style, part, 'time', 'A time of your own. Double-click its name to change that'));
    } else {
      for (const [name, v] of Object.entries(style.sizes)) block.append(io.valueRow({ name, help: `${SIZE_HELP[name] || 'in % of the shorter side of the canvas'}; ${uses(name)}`, value: v, base: v, range: [0, 20], put: (n) => io.put(setIn(io.get(), 'sizes', name, n), false), done: () => io.put(io.get(), true) }));
    }
    return block;
  }
  const dot = (part, name) => (differs(io.get(), part, name) ? [el('b', { className: 'styledot', title: `It differs in ${io.get().mode}` })] : []);
  // The name of an entry, and the way out of it.
  function nameRow(style, part, name) {
    const field = el('input', { type: 'text', className: 'stylename', value: name, spellcheck: false, maxLength: 24, ariaLabel: 'Name' });
    field.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') field.blur(); else if (e.key === 'Escape') { field.value = name; field.blur(); } };
    field.onchange = () => { const next = field.value.trim() === name ? null : renameIn(io.get(), part, name, field.value, io.graphs()); if (!next) { field.value = name; return; } open = [part, field.value.trim()]; finish(next); };
    return el('div', { className: 'param line' }, el('label', { textContent: 'name' }), field,
      el('button', { type: 'button', className: 'styledrop', textContent: '×', title: 'Take this name out of the style. What follows it keeps the look it has now', onclick: () => { open = null; finish(dropFrom(io.get(), part, name)); } }), ...backRow(part, name));
  }
  function boxEditor(name, dress) {
    const now = () => inMode(io.get()).boxes[name], start = now(), set = (k, v, done) => { io.put(setIn(io.get(), 'boxes', name, { ...now(), [k]: v }), done); dress(now()); };
    const box = el('div', { className: 'styleedit' }, nameRow(io.get(), 'boxes', name)), colours = inMode(io.get()).colours;
    for (const k of ['fill', 'line']) {
      const chips = el('div', { className: 'stylepick' }, ...Object.entries(colours).map(([c, v]) => { const i = el('i'); i.style.background = v; return el('button', { type: 'button', className: start[k] === c ? 'on' : '', onclick: () => { set(k, c, true); draw(true); } }, i, c); }));
      box.append(el('div', { className: 'param line' }, el('label', { textContent: k, title: k === 'fill' ? 'the colour inside' : 'the colour of the line around it' }), chips));
    }
    for (const k of ['solid', 'thick', 'corners']) box.append(io.valueRow({ name: k, help: BOX_HELP[k], value: start[k], base: start[k], range: BOX_RANGE[k], put: (v) => set(k, v, false), done: () => io.put(io.get(), true) }));
    return box;
  }
  function colourEditor(style, name, swatch) {
    const value = style.colours[name];
    return el('div', { className: 'styleedit' }, nameRow(style, 'colours', name), io.valueRow({ name: 'colour', value: io.rgb(value), base: io.rgb(value),
      put: (v) => { swatch.style.background = io.hex(v); io.put(setIn(io.get(), 'colours', name, io.hex(v)), false); }, done: () => io.put(io.get(), true) }));
  }
  function typeEditor(name, dress) {
    const now = () => inMode(io.get()).type[name], set = (k, v, done) => { io.put(setIn(io.get(), 'type', name, { ...now(), [k]: v }), done); dress(now()); };
    const start = now(), box = el('div', { className: 'styleedit' }, nameRow(io.get(), 'type', name));
    const font = el('input', { type: 'text', value: start.font, spellcheck: false }); font.setAttribute('list', 'stylefonts');
    font.onchange = () => set('font', font.value.trim() || 'system-ui, sans-serif', true);
    const file = el('button', { type: 'button', textContent: start.file ? 'Another file…' : 'Choose a file…', title: 'A font of your own: it travels in the project, once. Only use a font you may put on the web', onclick: () => {
      const input = el('input', { type: 'file', accept: '.woff2,.woff,.ttf,.otf' });
      input.onchange = async () => { if (!input.files[0]) return; try { set('file', await io.embed(input.files[0], '.woff2,.woff,.ttf,.otf'), true); draw(true); } catch (e) { file.textContent = e.message; } };
      input.click();
    } });
    box.append(el('datalist', { id: 'stylefonts' }, ...FONTS.map((value) => el('option', { value }))), el('div', { className: 'param line' }, el('label', { textContent: 'font' }), font),
      el('div', { className: 'buttons filepick' }, file, ...(start.file ? [el('button', { type: 'button', textContent: 'No file', onclick: () => { set('file', '', true); draw(true); } })] : [])));
    for (const k of ['size', 'weight', 'tracking', 'leading']) box.append(io.valueRow({ name: k, help: HELP[k], value: start[k], base: start[k], range: RANGE[k], put: (v) => set(k, v, false), done: () => io.put(io.get(), true) }));
    const wide = el('select', {}, ...Object.keys(STRETCH).map((c) => el('option', { value: c, textContent: c }))); wide.value = start.stretch; wide.onchange = () => set('stretch', wide.value, true);
    box.append(el('div', { className: 'param choice' }, el('label', { textContent: 'stretch' }), wide));
    return box;
  }

  // ------------------------------------------------------------- in the parameters of a node
  // Which name a Text takes its type from: above its font.
  function typeRow(node, word = 'type') {
    const list = names(partOf(node, word)), now = node.style?.[word] || '';
    if (!list.length && !now) return null;
    const pick = el('select', { className: 'pickstyle' }, el('option', { value: '', textContent: 'its own' }), ...list.map((n) => el('option', { value: n, textContent: n })), ...(now && !list.includes(now) ? [el('option', { value: now, textContent: `${now} (not in the style)` })] : []));
    pick.value = now;
    pick.onchange = () => { follow(node, word, pick.value || null); io.applied(true); };
    return el('div', { className: 'param choice' }, el('label', { textContent: word, title: word === 'box' ? 'A box from the style of the project: its fill, line and corners. What you change below lets go, only that field' : 'A kind of type from the style of the project: its font, size, weight and spacing. What you change below lets go, only that field' }), pick);
  }
  // A row of a field that can follow a name: it says which, and when it was changed by hand there is a way back.
  function mark(row, node, k) {
    const isColour = !!row.querySelector('input[type=color]'), word = isColour || ['sizes', 'times'].includes(partOf(node, k));
    if (!word && !followed(node, k)) return;
    const undo = row.querySelector('.undo') || el('button', { type: 'button', className: 'undo', textContent: '↺' }), was = undo.onclick;
    if (!undo.parentElement) { row.append(undo); row.classList.add('withback'); }
    let chip = null;
    if (word && (names(partOf(node, k)).length || followed(node, k))) {
      chip = el('button', { type: 'button', className: 'stylechip', onclick: () => choose(row, node, k) });
      const text = row.querySelector('input[type=text]');
      if (isColour) { const cell = el('span', { className: 'stylecell' }); text.replaceWith(cell); cell.append(text, chip); } else { row.querySelector('label').append(chip); chip.addEventListener('click', (e) => e.stopPropagation()); }
      row.classList.add('canstyle');
    }
    const label = row.querySelector('label'), title = label.title;
    row.restyle = () => {
      const f = followed(node, k);
      row.classList.toggle('styled', !!f && !f.own); row.classList.toggle('letgo', !!f?.own);
      if (f && !f.own) row.classList.remove('changed');
      undo.title = f?.own ? `Follow "${f.name}" of the style again` : 'Back to the default';
      label.title = f ? `${title}\n${f.own ? 'Changed by hand; it followed' : 'Follows'} "${f.name}" of the style` : title;
      if (chip) { chip.textContent = f ? f.name : '◇'; chip.title = f ? `${f.own ? 'Changed by hand. It followed' : 'Follows'} "${f.name}" of the style. Click to choose` : 'Follow a name of the style'; }
    };
    undo.onclick = (e) => { if (followed(node, k)?.own) { goBack(node, k); io.applied(true); } else was?.call(undo, e); };
    row.restyle();
  }
  // The names to choose from, right under the row.
  function choose(row, node, k) {
    if (row.nextElementSibling?.classList.contains('stylepick')) { row.nextElementSibling.remove(); return; }
    const part = partOf(node, k), f = followed(node, k), style = inMode(io.get());
    const to = (name) => () => { follow(node, k, name); io.applied(true); };
    row.after(el('div', { className: 'stylepick' }, ...names(part).map((name) => {
      const b = el('button', { type: 'button', className: f?.name === name && !f.own ? 'on' : '', onclick: to(name) });
      if (part === 'colours') { const i = el('i'); i.style.background = style.colours[name]; b.append(i); }
      b.append(name); return b;
    }), ...(f ? [el('button', { type: 'button', textContent: 'its own', title: 'Follow nothing; it keeps the value it has now', onclick: to(null) })] : [])));
  }
  // The first field of a node that takes a box: there the choice stands.
  const boxField = (node) => Object.keys(BOXED[node.type] || {})[0];
  return { draw, mark, typeRow, boxField, fields: TYPE_FIELDS };
}
