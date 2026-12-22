// bbops live studio — Ask: a plain sentence in the search of the library, and chains of nodes as the answer.
//
// The first answers come from here: recipes, the examples and what you kept (recipes.js), at once and without a
// network. Only a click on "Ask Claude" sends something out, through the local server (ask.py, which holds the key);
// on a page without that server the button is not there. What an answer may do: add nodes. It is shown as a ghost in
// the graph first, and is one step to undo once placed.
//
//   const ask = createAsk({ editor, library, thumbs, examples, undo, redraw });
//   ask.draw(question)   the elements to show for a question
//   ask.first()          put the best answer on; when one is on: place it
//   ask.follow()         the selection may have changed; ask.leave(): another list is shown
//   ask.pictures()       there are new pictures

import { checkChain, readAnswer, libraryText, nodeDetails, relevantTypes, usesSel, SEL } from '../runtime/src/graph/chain.js';
import { answers } from './recipes.js';
import { FRAMES } from './thumbs.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const button = (textContent, className, title, onclick) => el('button', { type: 'button', className, title, textContent, onclick });
const FEW = 3;

export function createAsk({ editor, library, thumbs, examples, undo, redraw, ground = () => null, url = new URL('../ask', import.meta.url).href }) {
  let server = null, looked = false; // what the server says: { ready, why }
  let asked = '', local = [], many = FEW, on = null, seenKey = '', placed = null, root = null;
  const kept = new Map(); // answer -> its title in My nodes
  let talk = null; // with Claude: { question, subject, turns, answers, busy, error, missing, cost }
  let run = 0, placing = false;

  async function look() {
    looked = true;
    try { const r = await fetch(url); server = r.ok && r.headers.get('content-type')?.includes('json') ? await r.json() : null; } catch { server = null; }
    if (asked && server) redraw();
  }
  const subject = () => editor()?.subject || null;
  const keyOf = (s) => (s ? s.id + JSON.stringify(s.seen) : '');
  // The graph of an answer by itself, for its film: the selected node stands in for 'sel'.
  function whole(a) {
    const nodes = { ...a.chain.nodes };
    if (usesSel(a.chain)) nodes[SEL] = JSON.parse(JSON.stringify(a.node));
    // on the ground of the project, as it will stand there (a Text in ink is not seen on the black of a bare canvas)
    return { format: 2, ...(ground() ? { ground: ground() } : null), nodes, wires: a.chain.wires };
  }
  function find() {
    const s = subject(), lib = library();
    local = answers(asked, { examples: examples(), saved: editor().saved(), library: lib, selected: s?.node, most: 9 })
      .filter((a) => a.saved || !checkChain(a.chain, lib, s?.node).length).map((a) => ({ ...a, node: s?.node, key: a.id + (!a.saved && usesSel(a.chain) ? keyOf(s) : '') }));
    seenKey = keyOf(s);
  }

  // The same for another selection; what was just placed stays on the list.
  function refresh() {
    const act = on?.id;
    find();
    if (placed && !placed.a.claude) { const i = local.findIndex((a) => a.id === placed.a.id); if (i < 0) local.unshift(placed.a); else local[i] = placed.a; }
    on = all().find((a) => a.id === act && a !== placed?.a && usable(a)) || null;
    redraw();
  }

  // ---- placing
  const usable = (a) => !a.claude || !usesSel(a.chain) || subject()?.id === a.owner;
  const show = (a) => editor()?.ghost(a && !a.saved && a !== placed?.a && usable(a) ? a.chain : null);
  function place(a) {
    placing = true; // the selection moves along: not now
    const r = a.saved ? editor().add('my:' + a.saved) && { shown: false } : editor().addChain(a.chain);
    placing = false;
    if (!r) return;
    placed = { a, shown: r.shown }; on = null; refresh();
  }
  function back() { placing = true; undo(); placing = false; placed = on = null; refresh(); }
  function keep(a) { const title = editor().keepChain(a.chain, a.question || asked); if (title) { kept.set(a.key, title); redraw(); } }

  // ---- Claude
  // Asks, checks what comes back, and asks once more with what was wrong. An answer that still does not fit is left out.
  async function claude(question, more = false) {
    const mine = ++run, lib = library(), s = more ? talk.subject : subject(), was = more ? talk : null;
    talk = { question, subject: s, turns: was?.turns || [], answers: was?.answers || [], busy: true, error: '', missing: '', cost: was ? was.cost : 0 };
    redraw();
    // The list says every node in a line; the full entry (start values, ranges, help) goes along for the nodes the question is about.
    const withDetails = (text, extra = []) => { const d = nodeDetails(lib, [...relevantTypes(lib, question), ...(s?.seen?.type ? [s.seen.type] : []), ...extra]); return d ? `${text}\n\nDetails of the nodes that matter most here:\n\n${d}` : text; };
    const send = async (text, extra = []) => {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ library: libraryText(lib), sees: s?.seen || null, turns: talk.turns, question: withDetails(text, extra) }) });
      const got = await r.json().catch(() => ({ error: 'The server gave no answer.' }));
      if (mine !== run) return null;
      if (!r.ok || got.error) throw new Error(got.error || 'The server gave no answer.');
      talk.turns = [...talk.turns, { question: text, answer: got.text }];
      talk.cost = got.cost == null || talk.cost == null ? null : talk.cost + got.cost;
      return got.answer;
    };
    const read = (got) => (got.answers || []).slice(0, 3).map((x, i) => {
      const { chain, errors } = readAnswer(x, lib), key = `claude/${mine}/${i}`;
      return { a: { id: key, key, chain, node: s?.node, owner: s?.id, question: asked, claude: true }, errors: errors.length ? errors : checkChain(chain, lib, s?.node, true) };
    });
    try {
      let got = await send(question);
      if (!got) return;
      let list = read(got);
      const wrong = list.filter((x) => x.errors.length);
      if (wrong.length) {
        const used = wrong.flatMap((x) => Object.values(x.a.chain.nodes || {}).map((n) => n.type));
        got = await send(`The studio checked your answer and found this:\n${wrong.map((x) => `"${x.a.chain.title}": ${x.errors.slice(0, 8).join('; ')}`).join('\n')}\nGive all answers again, corrected.`, used);
        if (!got) return;
        list = read(got);
      }
      const good = list.filter((x) => !x.errors.length).map((x) => x.a);
      Object.assign(talk, { busy: false, missing: got.missing || '', answers: good.length ? good : talk.answers, error: good.length || got.missing ? '' : 'Claude gave a chain that does not fit this library, also after a second try. Say it in other words, or with fewer things at once.' });
      on = good.find(usable) || null;
    } catch (e) { if (mine !== run) return; Object.assign(talk, { busy: false, error: e.message }); }
    redraw();
  }
  function stop() { run++; talk = talk.answers.length ? { ...talk, busy: false } : null; redraw(); }

  // ---- what it looks like
  const all = () => [...(talk?.answers || []), ...local];
  function names(a) {
    if (a.saved) return [];
    const lib = library();
    return [...(usesSel(a.chain) ? [[lib[a.node?.type]?.title || 'Selected', true]] : []), ...Object.values(a.chain.nodes).filter((n) => n.type !== 'output').map((n) => [n.title || lib[n.type]?.title || n.type])];
  }
  function card(a) {
    const done = placed?.a === a, film = el('div', { className: 'afilm' }), chain = names(a), can = usable(a);
    const go = button('Place', 'go', can ? 'Add these nodes to the graph; what is there stays' : 'Select the node again that this goes on from', () => place(a));
    go.disabled = !can;
    const second = a.saved || a.example ? [] : [kept.has(a.key) ? el('span', { className: 'akept', textContent: 'Kept in My nodes' }) : button('Keep', '', 'Keep this chain in My nodes, as one node. Ask finds it again by this question', () => keep(a))];
    const c = el('div', { className: 'acard' + (a === on ? ' on' : '') + (done ? ' done' : '') }, film,
      el('div', { className: 'abody' }, el('b', { textContent: a.chain.title }), el('p', { textContent: a.chain.why || '' }),
        el('div', { className: 'achain' }, ...chain.slice(0, 7).map(([t, old]) => el('span', { className: old ? 'old' : '', textContent: t })), ...(chain.length > 7 ? [el('span', { className: 'old', textContent: `+${chain.length - 7}` })] : []))),
      el('div', { className: 'ado' }, ...(done ? [el('span', { textContent: placed.shown ? 'Placed' : 'Placed. Press R to see it' }), button('Undo', '', 'Take these nodes away again', back)] : [go]), ...second));
    c.onpointerenter = () => show(a);
    c.onpointerleave = () => show(on);
    c.dataset.id = a.id; film.dataset.key = a.key;
    paint(film, a);
    return c;
  }
  function paint(film, a) {
    const src = a.saved || usesSel(a.chain) && !a.node ? null : thumbs.film(a.key, whole(a));
    film.hidden = src === null; film.classList.toggle('wait', !src);
    if (src) { film.style.backgroundImage = `url(${src})`; film.style.setProperty('--frames', FRAMES); }
  }
  function pictures() { for (const f of root?.querySelectorAll('.afilm') || []) { const a = all().find((x) => x.key === f.dataset.key); if (a) paint(f, a); } }

  // What stands under the answers: Claude, when the server has it.
  function cloud() {
    if (!server) return [];
    if (!server.ready) return [el('p', { className: 'hint', textContent: `Claude can answer here as well, but is not set up: ${server.why}` })];
    if (talk?.busy) return [el('p', { className: 'abusy', textContent: talk.answers.length ? 'Claude is changing it …' : 'Claude is thinking …' }), button('Stop waiting', 'atext', 'The question was sent already, so it may still cost something', stop)];
    const out = [], s = subject();
    if (talk?.error) out.push(el('p', { className: 'awrong', textContent: talk.error }));
    if (talk?.missing) out.push(el('p', { className: 'hint', textContent: 'Missing in the library: ' + talk.missing }));
    if (talk?.answers.length) {
      const field = el('input', { type: 'text', className: 'achange', placeholder: 'Change it: calmer, bigger, with colour …', ariaLabel: 'Change this answer' });
      field.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && field.value.trim()) claude(field.value.trim(), true); };
      out.push(field, button('More like this', 'atext', 'Ask Claude for other ways to do the same', () => claude('Give other ways to do the same, different from the ones before.', true)));
    } else out.push(button(talk ? 'Ask Claude again' : 'Ask Claude', 'aclaude', 'Sends this to Claude', () => claude(asked)),
      el('p', { className: 'asends', textContent: `Sends your sentence, the list of nodes${s ? ` and ${s.seen.title} with its sliders and what hangs on it` : ''} to Claude. It costs a few cents.` }));
    if (talk?.cost) out.push(el('p', { className: 'acost', textContent: `This cost $${talk.cost.toFixed(talk.cost < 0.01 ? 4 : 2)}` }));
    return out;
  }
  function draw(question) {
    if (!looked) look();
    if (question !== asked) { asked = question; many = FEW; on = null; placed = null; talk = null; run++; find(); }
    const s = subject(), n = s?.seen.near.length, c = cloud(), mine = local.slice(0, many).map(card);
    root = el('div', { className: 'ask' }, el('p', { className: 'asees' }, 'Sees: ', el('b', { textContent: s ? s.seen.title : 'nothing selected' }), s ? ` and ${n} ${n === 1 ? 'wire' : 'wires'} on it` : ', so a new chain'));
    if (talk) root.append(...talk.answers.map(card), ...c);
    if (mine.length) root.append(...(talk?.answers.length ? [el('h3', { textContent: 'From your own examples' })] : []), ...mine, ...(local.length > many ? [button(`${local.length - many} more`, 'atext', '', () => { many = 9; redraw(); })] : []));
    else if (!talk?.answers.length) root.append(el('p', { className: 'hint', textContent: 'None of the recipes or examples makes this.' + (server?.ready ? '' : ' Say what it looks like, in a few words: "letters that fall apart", "colours that flow".') }));
    if (!talk) root.append(...c);
    show(on);
    return [root];
  }
  return {
    draw, pictures,
    first() { if (on) place(on); else { on = all().find((a) => a !== placed?.a && usable(a)) || null; redraw(); } },
    follow() { if (asked && !placing && root?.isConnected && keyOf(subject()) !== seenKey) refresh(); },
    leave() { if (!root) return; editor()?.ghost(null); root = null; asked = ''; talk = on = placed = null; run++; },
  };
}
