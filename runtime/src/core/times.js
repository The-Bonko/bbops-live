// bbops live — what the passes cost on the video card, for both backends.
//
// A backend hands in what every pass of one picture took. The browser rounds these times (in Chrome to 0.1 ms, so that
// a page cannot use them as a spy), and one picture says little. The mean over many is right, because where a pass
// starts between two ticks is different every time. So nothing is said before ENOUGH pictures are in, and the number
// is the mean over at most the last few seconds.
const ENOUGH = 30, LONG = 300;

export function createTimes() {
  let sum = new Map(), count = 0, last = null;
  const t = {
    on: false,
    start(on) { if (on === t.on) return; t.on = on; sum = new Map(); count = 0; last = null; },
    // list: [[pass, ms]] of one picture. A pass may be in it more than once (two steps in one picture).
    add(list) {
      if (!t.on) return;
      for (const [name, ms] of list) if (ms >= 0) sum.set(name, (sum.get(name) || 0) + ms); // (a clock that ran back says nothing)
      if (++count < ENOUGH) return;
      last = Object.fromEntries([...sum].map(([name, ms]) => [name, ms / count]));
      if (count >= LONG) { for (const [name, ms] of sum) sum.set(name, ms / 2); count /= 2; } // the older half counts less and less
    },
    read: () => (t.on ? last : null),
  };
  return t;
}
