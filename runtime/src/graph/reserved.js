// bbops live — names a kernel may not give to a value or a function of its own.
//
// WGSL keeps a long list of words for later ("where", "filter", "target", "from", "of", "new", "set", "get", "type",
// "use", "self", "active", "mod", …), and GLSL, which is made from the same text, keeps some more ("input", "output",
// "sample", "out"). A kernel that calls a value so is refused by the video card on one backend or on both, and the graph
// then starts without that node and without a word. This finds such names in kernel text before a browser sees it:
// check (tools/agent.mjs) says it for a graph, and tools/reserved.mjs for every graph and example there is.

const WGSL = 'alias break case const const_assert continue continuing default diagnostic discard else enable false fn for if let loop override requires return struct switch true var while ' +
  'NULL Self abstract active alignas alignof as asm asm_fragment async attribute auto await become cast catch class co_await co_return co_yield coherent column_major common compile compile_fragment concept const_cast consteval constexpr constinit crate debugger decltype delete demote demote_to_helper do dynamic_cast enum explicit export extends extern external fallthrough filter final finally friend from fxgroup get goto groupshared highp impl implements import inline instanceof interface layout lowp macro macro_rules match mediump meta mod module move mut mutable namespace new nil noexcept noinline nointerpolation non_coherent noncoherent noperspective null nullptr of operator package packoffset partition pass patch pixelfragment precise precision premerge priv protected pub public readonly ref regardless register reinterpret_cast require resource restrict self set shared sizeof smooth snorm static static_assert static_cast std subroutine super target template this thread_local throw trait try type typedef typeid typename typeof union unless unorm unsafe unsized use using varying virtual volatile wgsl where with writeonly yield';
const GLSL = 'in out inout input output sample sampler uniform buffer flat centroid invariant half fixed unsigned superp long short double float int uint bool void atomic_uint';
export const RESERVED = new Set([...WGSL.split(' '), ...GLSL.split(' ')]);

// The reserved words a piece of kernel text gives to a value, a function or what a function takes: [name, …], each once.
export function reservedNames(code) {
  const text = String(code || '').replace(/\/\/[^\n]*/g, ''), found = new Set();
  const take = (name) => { if (RESERVED.has(name)) found.add(name); };
  for (const m of text.matchAll(/\b(?:let|var|const|override)\s*(?:<[^>]*>)?\s+([A-Za-z_]\w*)/g)) take(m[1]);
  for (const m of text.matchAll(/\bfn\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/g)) { take(m[1]); for (const part of m[2].split(',')) { const n = /^\s*([A-Za-z_]\w*)\s*:/.exec(part); if (n) take(n[1]); } }
  for (const m of text.matchAll(/\bfor\s*\(\s*var\s+([A-Za-z_]\w*)/g)) take(m[1]);
  return [...found];
}

// Every kernel of a compiled graph (compileGraph) that does so: [{ pass, names }].
export const reservedIn = (feature) => Object.entries(feature?.passes || {}).map(([pass, p]) => ({ pass, names: reservedNames([p?.code, p?.frag, typeof p === 'string' ? p : ''].filter((s) => typeof s === 'string').join('\n')) })).filter((r) => r.names.length);
