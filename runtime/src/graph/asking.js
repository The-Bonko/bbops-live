// Nodes found by the words of a whole sentence, as an agent or a maker asks: each word counts as much as it is rare
// among the nodes, times where it stands (its name, its other names, its text). The agent tools (tools/asking.mjs),
// the Tab of the studio (library.js) and Ask (recipes.js answers) use it; tools/findbench.mjs measures it.
import { wordsOf, STOP, alike } from './catalogue.js';

// Words that say almost nothing about which node is meant in a question to an agent.
const PLAIN = new Set('get use show give gives just also all every each other very much many more less new way look looks there then them its their than so if but not no only about over after before same'.split(' '));
// Where a word of the question stands in a node, and how much that says: its name, its other names, its text.
const FIELDS = [['title', 3], ['also', 2.6], ['first', 1.2], ['uses', 0.8], ['topics', 0.8], ['help', 0.7], ['params', 0.6]];

// What everyday things are made of here, for a question that names the thing and not the technique: the words after
// it are added to the question at half weight. Kept broad on purpose (things, materials, movements), not a list of
// the sentences that once failed.
export const MADE_OF = Object.entries({
  'particles points': 'stars star galaxy snow snowflakes rain raindrops confetti bubbles bubble sparks spark dust sand grains pollen fireflies firefly birds bird fish swarm insects bees flies ashes embers petals leaves leaf seeds glitter sparkles crowd people dots specks pebbles marbles beads',
  'force gravity': 'fall falls falling drop drops dropping rise rises rising float floats floating sink sinks blown blow blowing gust gusts drift drifts',
  'spin pull force': 'spinning spins whirl whirling swirl swirling orbit orbiting circling galaxy vortex tornado whirlpool',
  'pull force burst': 'burst bursts explode explodes exploding explosion blast firework fireworks scatter shatter pop pops',
  'collide floor': 'land lands landing settle settles pile piles heap stack stacks bounce bounces roll rolls',
  'kill': 'pop pops vanish vanishes disappear disappears fade fades',
  'target home': 'assemble assembles gather gathers form forms come together',
  'smoke fluid ink': 'milk coffee cream steam vapour vapor mist incense',
  'liquid fluid water': 'pour pours poured spill splash splashes drip drips honey syrup lava',
  'hold together rope': 'pendulum chain necklace string strings tentacles vine vines',
  'cloth sheet': 'curtain flag sail fabric towel paper sheet blanket',
  'noise warp': 'wobble wobbly wavy jitter shake shaky organic',
  'stagger letters': 'typewriter cascade ripple',
  'shape 3d shade': 'crystal gem diamond facets marble statue',
  'average blur': 'mean average',
}).flatMap(([to, from]) => from.split(' ').map((w) => [w, to.split(' ')]));
export const EXTRA = new Map();
for (const [w, to] of MADE_OF) EXTRA.set(w, [...new Set([...(EXTRA.get(w) || []), ...to])]);


// entries: (a part of) catalogue(library). Gives nodesFor(question): [{ entry, score }], best first, 1 is every word
// in the name of the node.
export function wordScorer(entries, library) {
  // ---------------------------------------------------------------- nodes by the words of a sentence
  // Every node as bags of words, once. A word of the question counts as much as it is rare among the nodes (a word
  // that every node has says nothing), times the weight of the place where it stands best.
  const pool = entries.filter((e) => !e.chain && e.kind !== 'choice');
  const bags = pool.filter((e) => e.kind === 'node').map((e) => {
    const d = library[e.type] || {}, [first, ...more] = (e.help || '').split(/(?<=\.)\s/);
    const params = Object.entries(d.params || {}).filter(([, p]) => !p.hidden).flatMap(([k, p]) => [k, p.label || '', ...(p.choice || []).map(String)]);
    const words = { title: wordsOf(`${e.title} ${e.type}`), also: wordsOf(e.also.join(' ')), uses: wordsOf((d.uses || []).join(' ')), first: wordsOf(first || ''), topics: wordsOf(e.topics.join(' ')), help: wordsOf(more.join(' ')), params: wordsOf(params.join(' ')) };
    return { e, words, name: wordsOf(e.title).filter((w) => !STOP.has(w)), others: e.also.map((a) => wordsOf(a).filter((w) => !STOP.has(w))).filter((a) => a.length && a.join('').length >= 5), all: new Set(Object.values(words).flat()) };
  });
  const fits = (w, h) => (h === w ? 1 : w.length >= 4 && h.startsWith(w) ? 0.9 : alike(w, h));
  const rare = new Map();
  const rarity = (w) => {
    if (!rare.has(w)) { const n = bags.filter((b) => [...b.all].some((h) => fits(w, h) > 0)).length; rare.set(w, Math.log(1 + bags.length / Math.max(n, 1))); } // a word no node has counts as the rarest: against every node alike
    return rare.get(w);
  };
  // [{ entry, score }], best first: 1 is every word in the name of the node.
  function nodesFor(q) {
    const words = [...new Set(wordsOf(q))].filter((w) => !STOP.has(w) && !PLAIN.has(w) && w.length > 1);
    const weights = words.map(rarity), total = weights.reduce((a, x) => a + x, 0);
    if (!total) return [];
    // The words of what the things are made of, at half weight: they help, but never outweigh the question.
    const more = [...new Set(words.flatMap((w) => EXTRA.get(w) || []))].filter((w) => !words.includes(w));
    words.push(...more); weights.push(...more.map((w) => rarity(w) * 0.5));
    return bags.map((b) => {
      let score = 0;
      words.forEach((w, k) => {
        if (!weights[k]) return;
        let best = 0;
        for (const [field, weight] of FIELDS) for (const h of b.words[field]) best = Math.max(best, fits(w, h) * weight);
        score += weights[k] * Math.min(best, 3) / 3;
      });
      // A node whose whole name stands in the question is meant more than one that only shares its words.
      const named = b.name.length && b.name.every((h) => words.some((w) => fits(w, h) >= 0.9));
      // So is one that the question calls by another of its names ("gyroid", "murmuration"), a little less.
      const called = !named && b.others.some((a) => a.every((h) => words.some((w) => fits(w, h) >= 0.9)));
      return { entry: b.e, score: score / total + (named ? 0.3 : called ? 0.1 : 0) };
    }).filter((x) => x.score > 0.2).sort((a, b) => b.score - a.score);
  }

  return nodesFor;
}
