// bbops live — the rows of a Table from an address: CSV as it is, JSON made into rows.
//
//   [{ a, b }, …]                 a row for each
//   { list: [{ a, b }, …], … }    a row for each of that list, when it is the only list of things in there
//   { time: […], price: […] }     columns: a row for each number in them
//   { a, b: { c } }               one row, with the columns "a" and "b.c"
//
// "part" says which part to read ("hourly", "data.stations"). The browser reads the address, so the other side has to
// allow other pages to (CORS), and nothing secret belongs in it: everybody who opens the page can read it.

const MOST = 4000000, DEEP = 4, plain = (v) => v === null || typeof v !== 'object', thing = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const cell = (v) => { const s = String(v ?? '').replace(/[\t\r\n]+/g, ' ').trim(); return s.startsWith('"') ? '"' + s.replace(/"/g, '""') + '"' : s; };

function flat(v, at = '', out = {}, deep = 0) {
  if (plain(v)) { if (at) out[at] = v; return out; }
  if (deep < DEEP) for (const [k, q] of Object.entries(v)) flat(q, at ? `${at}.${k}` : k, out, deep + 1);
  return out;
}
export function rowsOf(json, part = '') {
  let v = json;
  for (const k of String(part).split('.').map((s) => s.trim()).filter(Boolean)) {
    if (plain(v) || !(k in v)) throw new Error(`there is no "${k}" in it${plain(v) ? '' : `: it has ${Object.keys(v).slice(0, 12).join(', ')}`}`);
    v = v[k];
  }
  if (thing(v)) {
    const all = Object.values(v), lists = all.filter((q) => Array.isArray(q) && q.length && q.every(thing)), long = Math.max(0, ...all.filter(Array.isArray).map((q) => q.length));
    if (lists.length === 1) v = lists[0];
    else if (all.length && long && all.every((q) => Array.isArray(q) && q.length === long && q.every(plain))) v = Array.from({ length: long }, (_, i) => Object.fromEntries(Object.entries(v).map(([k, q]) => [k, q[i]])));
  }
  const rows = (Array.isArray(v) ? v : [v]).map((q) => (plain(q) ? { value: q } : flat(q))), names = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  // (a name that is a number would pass for a row without names above it)
  const head = names.map((n) => (Number.isFinite(+n) ? '_' + n : cell(n)));
  return [head, ...rows.map((r) => names.map((n) => cell(r[n])))].map((r) => (r.length > 1 ? r.join('\t') : r[0]?.includes(',') ? `"${r[0]}"` : r[0] || '""')).join('\n');
}

// Tables that ask for the same thing at the same moment ask once.
const asking = new Map();
export function readRows(src, part = '') {
  const key = src + '\n' + part;
  if (!asking.has(key)) asking.set(key, get(src, part).finally(() => asking.delete(key)));
  return asking.get(key);
}
async function get(src, part) {
  const url = new URL(src, document.baseURI);
  if (!/^(https?|data|blob):$/.test(url.protocol)) throw new Error('that is no address of a page');
  let r;
  try { r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(20000) }); } catch (e) {
    throw new Error(e.name === 'TimeoutError' ? 'no answer within 20 seconds' : navigator.onLine === false ? 'there is no network' : 'no answer, or that site does not let other pages read it');
  }
  if (!r.ok) throw new Error(`the answer was ${r.status}`);
  const text = (await r.text()).replace(/^\uFEFF/, '');
  if (text.length > MOST) throw new Error('it is larger than 4 MB');
  if (/^\s*[[{]/.test(text)) { let json; try { json = JSON.parse(text); } catch { throw new Error('it is no JSON and no CSV'); } return rowsOf(json, part); }
  if (/^\s*</.test(text)) throw new Error('it is a web page, no CSV and no JSON');
  if (!text.trim()) throw new Error('it is empty');
  return text;
}
