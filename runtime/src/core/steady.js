// bbops live — numbers with a memory that come to rest.
//
// A Follow glides towards the number that comes in. When that number stays where it is, the Follow gets there and its
// step gives back what it had: from then on every step does, as long as what it reads does not change. Its grid is then
// left as it is, so the light and the picture that read it can rest as well (compile.js "steady", still.js).
//
// That a step changed nothing is only known on the video card, so its grid is read now and then (readLater, without
// holding up the picture). Two readings that are the same, both taken while what it reads stayed the same, say it is at
// rest:
// - one step apart: the step gave back what it had;
// - more steps apart, for a node whose step is "monotone" (a Follow on "smooth": a larger number never gives a smaller
//   one, in each rounding too): such a step cannot go round in a circle, so coming back is standing still.
// Whatever it reads changing (a slider, the pointer, a grid it reads, a reset) wakes it at that very step, so the state
// is the same to the bit as when every step ran.

export function createSteady(backend, still, list) {
  const by = new Map(list.map((n) => [n.id, { ...n, sig: null, since: 0, fixed: false, last: null, reading: 0 }]));
  // forget all: steps were taken that were not asked about here (or the grids were put back)
  const forget = () => { for (const e of by.values()) { e.sig = null; e.fixed = false; e.last = null; } };
  const same = (a, b) => { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && !(a[i] !== a[i] && b[i] !== b[i])) return false; return true; };
  return {
    forget,
    // In the plan, for every step: may its passes be left out? U(slot): the numbers of a step, frame: the step it makes.
    at(id, item, slot, frame, U, extra) {
      const e = by.get(id); if (!e) return false;
      const sig = still.outside(item.items.map((it) => ({ ...it, slot })), item.own, U, extra);
      if (sig !== e.sig) { e.sig = sig; e.since = frame; e.fixed = false; e.last = null; }
      return e.fixed;
    },
    // After a picture: read the grids of those that ran and are not at rest yet. frame: the last step taken.
    read(frame) {
      for (const e of by.values()) {
        if (e.fixed || e.reading > 2 || e.sig === null || frame < e.since) continue; // (a few on their way at once: a spring needs two steps one after the other)
        const sig = e.sig;
        e.reading++;
        backend.readLater(e.grid, 1).then((r) => {
          e.reading--;
          const data = r?.data || r;
          if (e.sig !== sig || frame < e.since || !data?.length || (e.last && e.last.frame >= frame)) return; // (it was woken in between; or a later one came first)
          const was = e.last;
          if (was && was.frame >= e.since && was.frame < frame && (frame - was.frame === 1 || e.monotone) && same(was.data, data)) e.fixed = true;
          else e.last = { frame, data: Array.from(data) };
        }, () => { e.reading--; });
      }
    },
    stats: (all) => Object.fromEntries([...by.values()].map((e) => [e.id, all ? { fixed: e.fixed, since: e.since, last: e.last && { frame: e.last.frame, data: e.last.data.slice(0, 8) }, reading: e.reading } : e.fixed])),
  };
}
