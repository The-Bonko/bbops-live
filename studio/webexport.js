// bbops live studio — Export for web: a work as a folder that plays on a site of your own.
//
//   <name>/index.html            the work on the whole page, with the lines to change it from the page
//   <name>/project.live.json     the project; the files it uses are named there as assets/<name>
//   <name>/assets/…              films, sound takes, pictures and fonts (as in a .live.zip)
//   <name>/runtime/src/…         the runtime: embed.js and every module it reaches, as the studio reads them
//   <name>/studio/fonts/…        the house font the runtime may set text in
//   <name>/README.txt            how to put it on a site: the folder as it is, an iframe, or embed() in a page
//
// The runtime is the one the studio runs, module by module, so it is always the same as what was made. For a site
// that should load faster, `node tools/webexport.mjs <folder>` makes it one file with only its nodes (runtime/src/core/live.js, as the
// pages of bbops.live have it).
//
//   const files = await webFiles({ read, project, assets, name, slim })
//     read(path) → Blob of a file of the studio's tree (path from its root, such as 'runtime/src/index.js')
//     project    the text of project.live.json; assets: [{ name: 'assets/…', blob }]; name: the folder
//     slim       { NODES, compile, fronts, also: [compiledLibrary()] } of this library: the runtime then holds only the nodes of the work
//                (slimcut.js), when the work compiles to the same kernels with only those; else every node
//   → [{ name, blob }] for zip() of core/package.js

import { published } from '../runtime/src/graph/published.js';
import { describe } from '../runtime/src/graph/nodes.js';
import { namesOf } from '../runtime/src/embed.js';
import { keepFor, LIBRARY_PATH, proveTypes, slimTexts } from './slimcut.js';

export const ENTRY = 'runtime/src/embed.js';

// What a project publishes, listens to and tells: for the README.
export function aboutOf(project) {
  const graph = project.graph || (project.comps || []).find((c) => c.id === project.main)?.graph || project.comps?.[0]?.graph;
  let controls = [];
  try { controls = (graph && published(graph, describe())?.controls) || []; } catch { /* a graph this library cannot read: no list */ }
  return { controls: controls.map((c) => ({ name: c.name, kind: c.kind, min: c.min, max: c.max, choices: c.choices })), inputs: [...namesOf(project, 'pagein')], events: [...namesOf(project, 'eventout')] };
}

// The relative addresses a module asks for: imports, exports from, dynamic imports with a plain text, and files it
// reaches with new URL('…', import.meta.url). Comments are left out first (the help in them names example paths).
export function asksFor(text) {
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const out = new Set();
  for (const re of [/\b(?:import|export)\s[^'";]*?\bfrom\s*['"]([^'"]+)['"]/g, /\bimport\s*['"]([^'"]+)['"]/g, /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g, /new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url/g]) {
    for (const m of code.matchAll(re)) if (/^\.\.?\//.test(m[1])) out.add(m[1]);
  }
  return [...out];
}
const join = (from, rel) => { const parts = from.split('/').slice(0, -1); for (const p of rel.split('/')) { if (p === '..') parts.pop(); else if (p !== '.') parts.push(p); } return parts.join('/'); };

// Every file the runtime reaches from embed.js, by its path from the root.
export async function runtimeFiles(read) {
  const seen = new Map(), todo = [ENTRY];
  while (todo.length) {
    const path = todo.pop();
    if (seen.has(path)) continue;
    const blob = await read(path);
    if (!blob) throw new Error(`the runtime asks for ${path}, which the studio cannot read`);
    seen.set(path, blob);
    if (/\.m?js$/.test(path)) for (const rel of asksFor(await blob.text())) todo.push(join(path, rel));
  }
  return [...seen].map(([name, blob]) => ({ name, blob }));
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function indexHtml(title) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
  html, body { margin: 0; height: 100%; background: #08090b; overflow: hidden; }
  #stage { position: fixed; inset: 0; }
</style>
</head>
<body>
<div id="stage"></div>
<script type="module">
  // Made with bbops live (https://bbops.live). README.txt says how to put this on a site of your own.
  import { embed } from './runtime/src/embed.js';
  // (urlParams: ?backend=webgl2 or ?q=low in the address, to try another backend or quality)
  // (a work that cannot be built here: embed() says what is wrong in the console and one quiet line in the stage)
  const work = await embed('#stage', 'project.live.json', { urlParams: true }).catch(() => null);
  window.work = work; // (to try things in the console of the browser)

  // What the work publishes, and the names it listens to and tells:
  if (work) console.log('bbops live: controls', work.controls.map((c) => c.name), 'inputs', work.inputs, 'events', work.events);
  // work.set('glow', 0.8);          a control by its name; else a value or Page In; else 'Path/To/Node.param'
  // work.input('scene', 2);         a number for every Page In called "scene"
  // work.on('done', (e) => {});     every time an Event Out called "done" fires
</script>
</body>
</html>
`;
}

export function readme(title, { controls = [], inputs = [], events = [], slim = null } = {}) {
  const list = (xs) => (xs.length ? xs.map((x) => '  ' + x).join('\n') : '  (none)');
  return `${title}, exported from bbops live
${'='.repeat(title.length + 26)}

This folder plays as it is on any web server (not from a file opened by double click: browsers do not
run modules from file://). To try it on your own computer: open a terminal in this folder and run
    python -m http.server 8000
and open http://localhost:8000.

On a site of your own, three ways:

1. The folder as it is. Put it on the server (Netlify, GitHub Pages, your own host) and link to it.

2. In a frame, inside any page or CMS:
    <iframe src="${title}/index.html" style="width:100%;aspect-ratio:16/9;border:0" allow="autoplay; midi; camera; microphone"></iframe>

3. In your own page, with the work answering the page:
    <div id="stage" style="width:100%;height:80vh"></div>
    <script type="module">
      import { embed } from './${title}/runtime/src/embed.js';
      const work = await embed('#stage', './${title}/project.live.json');
      work.set('glow', 0.8);                       // a control the work publishes
      work.set('score', 3);                        // else a value of the project or a Page In of that name
      work.set('Card/Title.size', 40);             // else a node by its path (subnets, comps) and a parameter
      work.input('scene', 2);                      // a number for its Page In nodes
      work.on('done', (e) => console.log(e));      // when one of its Event Out nodes fires
    </script>
   One work per page: the runtime draws one graph at a time.

work.set(name, value) looks in this order: a control below, a value of the project or a Page In, then a node
by its path ('Card/Title.size'). A node inside a comp changes in every instance of that comp; one instance alone
changes what the comp publishes, through its Comp node.

What this work publishes (its Input node), for work.set(name, value):
${list(controls.map((c) => `${c.name} (${c.kind}${c.kind === 'slider' ? `, ${c.min} to ${c.max}` : ''}${c.choices ? ': ' + c.choices.join(', ') : ''})`))}

Its Page In nodes, for work.input(name, value):
${list(inputs)}

Its Event Out nodes, for work.on(name, f):
${list(events)}

${slim ? `The runtime holds only the ${slim.nodes} nodes this work uses, of ${slim.of}: it plays this work and no other.
` : ''}A faster first picture: with Node.js and bbops live's tools, \`node tools/webexport.mjs <this folder>\` puts the
runtime in one file, with only the nodes this work uses (about 40% smaller). That page then plays this work only;
add --whole to keep every node.
`;
}

// The runtime with only the nodes of the work: the texts of the library without the others, and only the modules that
// are still reached from embed.js. Gives { files, nodes, of }, or null when the work does not come out the same.
export async function slimFiles(files, project, { NODES, compile, fronts, also = [] }) {
  const types = proveTypes(project, NODES, compile, fronts, { also });
  if (!types) return null;
  const texts = new Map();
  for (const f of files) if (/\.m?js$/.test(f.name)) texts.set(f.name, await f.blob.text());
  const keep = keepFor([...texts].filter(([p]) => LIBRARY_PATH.test(p)).map(([, t]) => t), types), changed = slimTexts(texts, keep);
  const byName = new Map(files.map((f) => [f.name, f]));
  for (const [p, t] of changed) byName.set(p, { name: p, blob: new Blob([t], { type: 'text/javascript' }) });
  const seen = new Set(), todo = [ENTRY];
  while (todo.length) {
    const p = todo.pop();
    if (seen.has(p) || !byName.has(p)) continue;
    seen.add(p);
    if (/\.m?js$/.test(p)) for (const rel of asksFor(changed.get(p) ?? texts.get(p))) todo.push(join(p, rel));
  }
  return { files: [...byName.values()].filter((f) => seen.has(f.name)), nodes: [...keep].filter((k) => Object.hasOwn(NODES, k)).length, of: Object.keys(NODES).length };
}

export async function webFiles({ read, project, assets = [], name, about = aboutOf(JSON.parse(project)), slim = null }) {
  const whole = await runtimeFiles(read), lean = slim ? await slimFiles(whole, JSON.parse(project), slim) : null, runtime = lean?.files || whole;
  if (lean) about = { ...about, slim: lean };
  const inside = (f) => ({ name: `${name}/${f.name}`, blob: f.blob, pack: /\.(m?js|json|html|txt|css|svg)$/i.test(f.name) });
  const out = [
    { name: `${name}/index.html`, blob: new Blob([indexHtml(name)], { type: 'text/html' }) },
    { name: `${name}/project.live.json`, blob: new Blob([project], { type: 'application/json' }) },
    { name: `${name}/README.txt`, blob: new Blob([readme(name, about)], { type: 'text/plain' }) },
    ...assets.map(inside), ...runtime.map(inside),
  ];
  out.slim = lean; // (what the runtime holds: { nodes, of }, or null for all of it)
  return out;
}
