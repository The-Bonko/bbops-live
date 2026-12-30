// bbops live — start from the page itself, without writing JavaScript:
//
//   <html data-live-feature="smoke" data-live-quality="auto"
//         data-live-params="rise: 80; color: #88aaff">
//
// or with a preset file saved by the studio (a page that names neither shows nothing, and says so in the console):
//
//   <html data-live-src="hero.live.json">
//   …
//   <script type="module" src="…/bbops-live/src/auto.js"></script>

import { mount } from './index.js';

const d = document.documentElement.dataset;
const params = {};
for (const part of (d.liveParams || '').split(';')) {
  const i = part.indexOf(':');
  if (i > 0) params[part.slice(0, i).trim()] = part.slice(i + 1).trim();
}
mount({
  feature: d.liveFeature, // (none and no data-live-src: an empty graph, index.js)
  quality: d.liveQuality,
  into: d.liveInto,
  layer: d.liveLayer,
  tone: d.liveTone,
  src: d.liveSrc,
  params,
}).catch((e) => console.error(e));
