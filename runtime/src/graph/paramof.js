// bbops live — the value of a parameter of a node as its definition allows it: the value the graph gives, or the default
// when there is none or when a choice gives a word that is not one of its choices (an older graph, a typo of an agent).
// The recipes that put nodes together read their own parameters with it. (Until 30 Dec 2026 it was written out in each.)
export const paramOf = (def, params, k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };
