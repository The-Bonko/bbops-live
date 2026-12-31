// bbops live — the clock on the wall, for "day" and "left" of a Time.
//
// The kernels count seconds since the start. What they need besides is what time it was at step 0: the seconds since
// midnight (dayAt) and the seconds until a moment (leftAt). Live that follows the clock of the computer, also after the
// graph stood still or went back to its start. A render starts at the time the node gives, so it is the same every time.

const DAY = 86400000;
// "2027-01-01 18:00:30", "2027-01-01" or "18:00": { date: [y, m, d] or null, ms since midnight }, or null.
export function readMoment(text) {
  const m = /^\s*(?:(\d{4})-(\d{1,2})-(\d{1,2}))?(?:(?:^|\s+|T)\s*(\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*$/.exec(String(text ?? ''));
  if (!m || !m[1] && !m[4]) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map((x) => (x === undefined ? undefined : +x));
  if (h > 23 || mi > 59 || s > 59 || mo > 12 || d > 31 || mo === 0 || d === 0) return null;
  return { date: m[1] ? [y, mo - 1, d] : null, ms: ((h || 0) * 3600 + (mi || 0) * 60 + (s || 0)) * 1000 };
}
const on = (date, ms) => new Date(...date, 0, 0, 0, ms).getTime();
const dateOf = (t) => { const d = new Date(t); return [d.getFullYear(), d.getMonth(), d.getDate()]; };
const sinceMidnight = (t) => { const d = new Date(t); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000; };

// Seconds from "now" (ms) until a moment; only a time is the next time it is that late.
export function until(moment, now) {
  if (!moment) return 0;
  let t = on(moment.date || dateOf(now), moment.ms);
  if (!moment.date && t <= now) t = on(dateOf(on(dateOf(now), 0) + DAY * 1.5), moment.ms);
  return (t - now) / 1000;
}

// list: [{ id, moment, starts }]. put(key, v): into the numbers of the kernels and the curves.
export function createClocks(list, { put }) {
  const last = new Map();
  let wrong = [];
  const read = (c, k, fallback) => { const got = readMoment(c[k]); if (!got && c[k].trim()) wrong.push([c.id, `"${c[k]}" is no time: write 2027-01-01 18:00, or only 18:00.`]); return got || fallback; };
  const check = () => { wrong = []; for (const c of list) { c.to = read(c, 'moment', null); c.first = read(c, 'starts', { date: null, ms: DAY / 2 }); } last.clear(); };
  check();
  return {
    has: (key) => list.some((c) => key === c.id + '_moment' || key === c.id + '_starts'),
    set(key, v) { const c = list.find((x) => key === x.id + '_moment' || key === x.id + '_starts'); c[key.slice(c.id.length + 1)] = String(v); check(); },
    get problems() { return wrong; },
    // Before the steps of a picture. time: the seconds of the step that comes now; live: the clock of the graph runs along
    // with the one of the computer; fixed: a render, or steps made by hand.
    at(time, { live, fixed }) {
      for (const c of list) {
        const was = last.get(c.id);
        if (was && (fixed || !live) && was.fixed === fixed) continue; // (standing still, its clock stands still too)
        const now = fixed ? on(c.first.date || c.to?.date || [2026, 0, 1], c.first.ms) : Date.now(), at = fixed ? 0 : time;
        const day = sinceMidnight(now) - at, left = until(c.to, now) + at;
        if (was && was.fixed === fixed && Math.abs(was.day - day) < 0.1 && Math.abs(was.left - left) < 0.1) continue; // (no trembling)
        last.set(c.id, { day, left, fixed });
        put(c.id + '_dayAt', day); put(c.id + '_leftAt', left);
      }
    },
  };
}
