// bbops live studio — "My nodes": subnets and Models saved from the editor, kept in this browser (localStorage), not in a
// project file: a graph that uses one holds its own copy, so a file never depends on what is saved here. The editor
// (graph.js) lists them in the palette and keeps them in step with their linked copies (linked.js); this file is only how
// they are kept and taken to another browser as a file. (Inside graph.js until 30 Dec 2026.)
export const MINE = 'bbops-live-studio:mynodes';
export const MINE_KIND = 'bbops-live-mynodes'; // the kind of a file of My nodes
const clone = (v) => JSON.parse(JSON.stringify(v));

// What is kept: every entry with a title and a graph.
export function savedNodes() {
  let v; try { v = JSON.parse(localStorage.getItem(MINE)); } catch { return []; }
  return Array.isArray(v) ? v.filter((e) => e && typeof e.title === 'string' && e.graph) : [];
}
// Keep this list (private mode, no room: not kept).
export const keepMine = (list) => { try { localStorage.setItem(MINE, JSON.stringify(list)); } catch { /* not kept */ } };
// A key that links the copies of a saved block.
export const newKey = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
// My nodes as a file. Importing adds them; one with a name that is there already and is not the same gets a number, so
// nothing that is saved here is written over.
export const exportMine = () => JSON.stringify({ kind: MINE_KIND, version: 1, nodes: savedNodes() }, null, 1);
export function importMine(text) {
  let data; try { data = JSON.parse(text); } catch { throw new Error('this is not a JSON file'); }
  const list = Array.isArray(data) ? data : data?.kind === MINE_KIND ? data.nodes : null;
  if (!Array.isArray(list)) throw new Error('there are no My nodes in this file');
  const have = savedNodes(), out = [...have];
  let added = 0, same = 0;
  for (const e of list) {
    if (!e || typeof e.title !== 'string' || !e.graph?.nodes) continue;
    const text = JSON.stringify(e);
    if (have.some((h) => JSON.stringify(h) === text)) { same++; continue; }
    let title = e.title.trim() || 'Subnet', n = 1;
    while (out.some((h) => h.title === title)) title = `${e.title.trim() || 'Subnet'} ${++n}`;
    out.push({ ...clone(e), title }); added++;
  }
  if (added) { try { localStorage.setItem(MINE, JSON.stringify(out)); } catch { throw new Error('this browser has no room to keep them'); } }
  return { added, same };
}
