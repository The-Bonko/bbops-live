// bbops live studio — variants an agent offers for a Model: a row of small pictures above the strip of its steps.
//
// An agent writes them on the Model ("variant m "bigger head" "blend head 6; material head gloss"", tools/agent.mjs):
// a title and the sentences of the suite (studio/modelsay.js) that make it, kept on the node as "variants" (no slider:
// the kernels never see them). The studio makes a picture of each off screen (thumbs.sheet) from a copy of the project
// with those sentences done; a click on one does them for real, as one step that Ctrl+Z takes back, and the row goes.
// × lets them all go. Nothing here changes the graph by itself.
//
//   createVariants({ host, thumbs, io }) → { draw() }
//   io: { model(): { id, node } | null      the Model whose suite is open, or null
//         job(sentences): { graph, comps, look, seed } | null   a copy of the project with them done (null: they fail)
//         size(): [w, h]                    the size of a picture
//         use(i), clear()                   do variant i (and let the others go), let them all go }

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

export function createVariants({ host, thumbs, io }) {
  let drawn = '', serial = 0;
  const pics = new Map(); // key -> data address, '' (it could not be made) or undefined (waiting)
  function draw() {
    const m = io.model(), list = Array.isArray(m?.node?.variants) ? m.node.variants.filter((v) => v && typeof v.do === 'string') : [];
    const key = JSON.stringify([m?.id, list]);
    if (!list.length) { if (!host.hidden) { host.hidden = true; host.replaceChildren(); drawn = ''; } return; }
    host.hidden = false;
    if (key !== drawn) {
      drawn = key; serial++;
      const mine = serial, [w, h] = io.size();
      const cards = list.map((v, i) => {
        const img = el('img', { alt: '' }), card = el('button', { type: 'button', className: 'variant', title: `${v.title || `Variant ${i + 1}`}: ${v.do}\nA click makes it so (Ctrl+Z goes back)` }, img, el('span', { textContent: v.title || `Variant ${i + 1}` }));
        card.onclick = () => io.use(i);
        const pk = `${m.id}:${v.do}`, have = pics.get(pk);
        if (have) img.src = have;
        else if (have === undefined) {
          const job = io.job(v.do);
          if (!job) { card.classList.add('wrong'); card.title += '\n(these sentences do not apply to the Model as it is now)'; } else {
            card.classList.add('waiting');
            thumbs.sheet(`variant:${mine}:${i}`, { ...job, w, h, frames: 2 }, (src) => { pics.set(pk, src || ''); if (mine === serial && src) { img.src = src; card.classList.remove('waiting'); } });
          }
        }
        return card;
      });
      const shut = el('button', { type: 'button', className: 'variantsoff', textContent: '×', title: 'Let these variants go' });
      shut.onclick = () => io.clear();
      host.replaceChildren(el('b', { textContent: 'From the agent' }), ...cards, shut);
    }
  }
  return { draw };
}
