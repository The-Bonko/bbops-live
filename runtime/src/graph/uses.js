// bbops live — what every node is good for: two situations that are really different.
//
// The rule of the library (CONCEPT.md): a node belongs in it when it is of use in at least two very different
// situations. An arrangement for one purpose is a recipe, a subnet of those nodes with presets. Something you need once
// is code, in a Kernel or a Point Code. Writing the two down is the test: when the second one is hard to find, it is
// no node. tools/edit.mjs asks for it, for every node that can be added.
//
// Every node says it in its own definition: uses: ['…', '…']. (Until 30 Dec 2026 this file held them for 195 nodes; what
// is left here are the nodes whose definition is written in two places, so the script that moved the rest could not tell
// which is the one.)

export const USES = {
  falloff: ['a glow around a distance field', 'an influence that gets weaker away from the pointer'],
  glow: ['a lamp that blooms', 'a soft look over a whole film'],
  pointcode: ['a formula for a spiral of your own', 'a rule that only one scene needs, such as every third letter red'],
  blockbegin: ['a feedback tunnel', 'a reaction that grows like coral'],
  blockend: ['a picture that slowly eats itself', 'a counter per place that fills up'],
  pointer: ['a glow under the finger', 'a click that starts an animation'],
  blendspace: ['a homepage with four worlds around a quiet middle, mixed by where the pointer is', 'one shape that morphs between four styles of type as a slider moves'],
  subnet: ['a part of a graph with its own sliders', 'a tool that is used in several projects'],
  output: ['the picture on a page', 'a file in portrait and one in landscape'],
};
