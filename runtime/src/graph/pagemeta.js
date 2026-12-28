// bbops live — Page: what a graph that is a whole web page tells search engines and the apps a link is shared in.
//
// A page that comes out of a graph is, to a search engine, mostly an empty canvas. The Page node holds the rest: the
// title, a sentence about the page, a picture for a shared link (WhatsApp, Slack, social media), the one address of
// the page and whether search engines may list it. No kernel reads it. Two things do:
//   - the runtime, when a graph is mounted as the whole page (mount({ head: true })): it writes the title and the meta
//     tags into the head of the document, for crawlers that run the page;
//   - tools/pagebake.mjs when publishing: the same tags go into the HTML file itself, and the words and links of the
//     graph (its Texts, and the rows of the Table a card Text reads) as plain HTML in the page, which the canvas covers
//     once the graph runs. That is the version a crawler reads without running anything.
import { htmlNode as NODES_HTML, staticHtml } from './html.js';

export const pageNode = {
  group: 'Page', title: 'Page', mask: false,
  also: ['SEO', 'Search', 'Meta', 'Meta tags', 'Title', 'Description', 'Share image', 'Social image', 'Open Graph', 'og:image', 'Link preview', 'Head', 'Canonical', 'Google', 'noindex', 'Website'],
  help: 'What a graph that is a whole web page tells search engines and the apps a link is shared in: the title, a sentence about the page, a picture for a shared link and the one address of the page. ' +
    'It needs no wires: one Page anywhere in the graph is enough. When the graph is mounted as the page (mount with head: true) the runtime puts it in the head of the document; ' +
    'when publishing, tools/pagebake.mjs writes it into the HTML file, with the words and links of the graph as plain HTML beside the canvas, so a search engine reads them without running the page.',
  uses: ['a home page that shows a title and a picture when its link is shared', 'a kiosk page that search engines leave out'],
  in: [],
  types: {},
  params: {
    title: { v: '', text: true, help: 'the title in the browser tab and in search results; empty takes the title of the project. Keep it under about 60 letters' },
    description: { v: '', text: true, help: 'one or two sentences about the page, shown under the title in search results and under a shared link. About 150 letters' },
    image: { v: '', text: true, help: 'the picture of a shared link: a path beside the page or a full address, best 1200 x 630. Empty: tools/pagebake.mjs makes a still of the canvas when publishing' },
    url: { v: '', text: true, help: 'the address of this page on the web, as https://bbops.live/. Search engines take it as the one address of the page, also when it is reached by another' },
    site: { v: '', text: true, help: 'the name of the site the page belongs to, shown above a shared link' },
    kind: { v: 'website', choice: ['website', 'app', 'article'], help: 'what the page is for search engines: a website, an app that runs in the browser (a tool, a game, a kiosk) or an article' },
    index: { v: 'on', choice: ['on', 'off'], help: 'off asks search engines to leave the page out of their results (a kiosk, a test page)' },
    prerender: { v: 'on', choice: ['on', 'off'], help: 'on: when publishing, the words and links of the graph go into the page as plain HTML, for search engines and for a browser without a GPU' },
  },
  out: {},
};

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const absolute = (u, base) => { try { return base ? new URL(u, base).href : u; } catch { return u; } };

// The Page of a graph with its values filled in (the defaults where it has none), or null when it has none. A Page
// inside a block or a comp does not count: the page is the top graph.
export function pageOf(project) {
  const graph = project?.graph || project, nodes = graph?.nodes || {};
  const id = Object.keys(nodes).find((k) => nodes[k]?.type === 'page' && !nodes[k].bypass);
  if (!id) return null;
  const out = {};
  for (const [k, p] of Object.entries(pageNode.params)) out[k] = nodes[id].params?.[k] ?? p.v;
  if (!out.title) out.title = project?.title || '';
  return out;
}

// The tags for the head, as [tag, attributes] pairs, so the runtime can set them as elements and the bake tool can
// write them as text. image and url come out as full addresses when url is given (a shared link needs a full one).
export function headTags(page) {
  if (!page) return [];
  const url = page.url || '', image = page.image ? absolute(page.image, url) : '';
  const t = [];
  if (page.description) t.push(['meta', { name: 'description', content: page.description }]);
  if (url) t.push(['link', { rel: 'canonical', href: url }]);
  if (page.index === 'off') t.push(['meta', { name: 'robots', content: 'noindex' }]);
  t.push(['meta', { property: 'og:type', content: page.kind === 'article' ? 'article' : 'website' }]);
  if (page.title) t.push(['meta', { property: 'og:title', content: page.title }]);
  if (page.description) t.push(['meta', { property: 'og:description', content: page.description }]);
  if (url) t.push(['meta', { property: 'og:url', content: url }]);
  if (page.site) t.push(['meta', { property: 'og:site_name', content: page.site }]);
  if (image) t.push(['meta', { property: 'og:image', content: image }]);
  t.push(['meta', { name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' }]);
  return t;
}

// Structured data (schema.org, as JSON-LD): what kind of thing the page is, for the rich results of a search engine.
export function structured(page) {
  if (!page) return null;
  const kind = { website: 'WebSite', app: 'WebApplication', article: 'Article' }[page.kind] || 'WebSite';
  const d = { '@context': 'https://schema.org', '@type': kind, name: page.kind === 'article' ? undefined : page.title, headline: page.kind === 'article' ? page.title : undefined, description: page.description || undefined, url: page.url || undefined };
  if (page.image) d.image = absolute(page.image, page.url);
  if (kind === 'WebApplication') Object.assign(d, { applicationCategory: 'MultimediaApplication', operatingSystem: 'Any (a browser with WebGPU or WebGL2)', offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' } });
  if (page.site && kind !== 'WebSite') d.isPartOf = { '@type': 'WebSite', name: page.site };
  return JSON.parse(JSON.stringify(d));
}

// The head as HTML text (tools/pagebake.mjs).
export function headHTML(page) {
  const lines = headTags(page).map(([tag, a]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${esc(v)}"`).join(' ')}>`);
  const ld = structured(page);
  if (ld) lines.push(`<script type="application/ld+json" data-live-page>${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
  return lines.join('\n');
}

// The runtime: the same tags into a live document. A tag of the same kind that is there already is replaced, so the
// page's own HTML and the Page node do not both say it.
export function applyPage(doc, project) {
  const page = pageOf(project);
  if (!page || !doc?.head) return null;
  if (page.title) doc.title = page.title;
  for (const [tag, a] of headTags(page)) {
    const key = a.rel ? `link[rel="${a.rel}"]` : a.property ? `meta[property="${a.property}"]` : `meta[name="${a.name}"]`;
    const el = doc.head.querySelector(key) || doc.head.appendChild(doc.createElement(tag));
    for (const [k, v] of Object.entries(a)) el.setAttribute(k, v);
  }
  const ld = structured(page);
  if (ld) {
    const el = doc.head.querySelector('script[type="application/ld+json"][data-live-page]') || doc.head.appendChild(Object.assign(doc.createElement('script'), { type: 'application/ld+json' }));
    el.dataset.livePage = ''; el.textContent = JSON.stringify(ld);
  }
  return page;
}

// The words and links of a graph as plain HTML (tools/pagebake.mjs). A Text whose "data" is wired from a Table gives
// one item per row, with its {column}s filled in and its link; another Text gives its words.
// It is a reading of the graph, not a picture of it: no layout, just what a reader or a crawler needs.
export function contentHTML(project, { heading } = {}) {
  const graph = project?.graph || project, nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const into = (id, port) => wires.find((w) => w.to?.[0] === id && w.to?.[1] === port)?.from?.[0];
  const out = [];
  if (heading) out.push(`<h1>${esc(heading)}</h1>`);
  for (const [id, n] of Object.entries(nodes)) {
    if (n.type === 'html' && !n.bypass) { const h = staticHtml(n.params?.html ?? NODES_HTML.params.html.v); if (h) out.push(`<section>${h}</section>`); continue; } // (its own HTML: html.js)
    if (n.type !== 'text' || n.bypass || n.params?.field) continue;
    const text = String(n.params?.text ?? '');
    const src = into(id, 'data'), table = src && nodes[src]?.type === 'table' ? rowsOf(nodes[src].params?.rows) : null;
    if (!table) { if (text.trim() && !/\{\w+\}/.test(text)) out.push(`<p>${esc(text).replace(/\n/g, '<br>')}</p>`); continue; }
    const fill = (s, r) => s.replace(/\{(\w+)\}/g, (_, k) => r[k] ?? '');
    const link = n.params?.link, pic = n.params?.picture;
    out.push('<ul>' + table.map((r) => {
      const [head, ...rest] = fill(text, r).split('\n'), href = link && r[link], img = pic && r[pic];
      const body = `${img ? `<img src="${esc(img)}" alt="" loading="lazy" width="160" height="90">` : ''}<b>${esc(head)}</b>${rest.length ? ` ${esc(rest.join(' '))}` : ''}`;
      return `<li>${href && /^(https?:|mailto:|tel:|#|\/)/i.test(String(href).trim()) ? `<a href="${esc(href)}">${body}</a>` : body}</li>`; // (no javascript: in a page that is published)
    }).join('') + '</ul>');
  }
  return out.join('\n');
}

// The rows of a Table as objects: the first line names the columns, cells are split by ";" (or ","), quotes keep one together.
function rowsOf(text) {
  const lines = String(text || '').split('\n').filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = lines[0].includes(';') ? ';' : ',';
  const split = (l) => { const c = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === sep && !q) { c.push(cur.trim()); cur = ''; } else cur += ch; } c.push(cur.trim()); return c; };
  const names = split(lines[0]);
  return lines.slice(1).map((l) => Object.fromEntries(split(l).map((v, i) => [names[i], v])));
}
