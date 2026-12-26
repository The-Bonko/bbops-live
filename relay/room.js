// bbops live relay: the room. The same code runs in the small relay on this computer (tools/relay.mjs) and in the relay
// on the web (relay/worker.js, a Cloudflare Durable Object per room).
//
// The relay carries what the studios in a room say to each other and reads none of it: every frame is encrypted in the
// browser with a key that stands after # in the link (studio/room.js), and that part of a link never reaches a server.
// What the relay knows is how many are in a room, the random id each studio gives itself, and a fingerprint of the key
// to steer. A room is forgotten a day after the last one left.
//
// One connection, one studio:
//   first a text   { hello: 1, me: '<id>', steer: '<key to steer>' | absent, make: '<fingerprint of it>' | absent }
//                  make: the first one in a room sets the fingerprint; after that a key to steer is checked against it.
//   answer         { ok: 1, steer: true | false, others: [ids] }  or  { no: '<why>' } and the connection is closed
//   then binary    byte 0 is the kind, the rest is what was encrypted:
//                    0  from anybody: who is where (cursors, names); passed on, not kept
//                    1  from one who may steer: the work; passed on, and the last one is kept for whoever comes in later
//                    2  from one who may steer: the time, the wheel; passed on, not kept
//   the relay says { came: id } and { left: id } as texts.

export const KIND = { WHO: 0, WORK: 1, STEER: 2 };
export const MAX_FRAME = 4 * 1024 * 1024, MAX_PEOPLE = 32, FORGET_MS = 24 * 3600 * 1000;

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const fingerprint = async (key) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));
const ID = /^[\w-]{4,40}$/;

// conn: { send(data), close(code, reason) }. store (optional): { get(k), put(k, v) } that outlives the room in memory.
export function createRoom({ store = null, now = () => Date.now() } = {}) {
  const people = new Map(); // conn → { me, steer }
  let lock = null, last = null, left = now(), loaded = false;
  async function load() {
    if (loaded || !store) { loaded = true; return; }
    loaded = true;
    const was = await store.get('room');
    if (was && now() - was.left < FORGET_MS) { lock = was.lock; last = was.last ? new Uint8Array(was.last) : null; }
  }
  const keep = () => store?.put('room', { lock, last: last ? [...last] : null, left: now() });
  const others = (conn) => [...people].filter(([c]) => c !== conn);
  const text = (conn, value) => { try { conn.send(JSON.stringify(value)); } catch { /* gone */ } };
  return {
    get size() { return people.size; },
    get idle() { return !people.size && now() - left > FORGET_MS; },
    async hello(conn, said) {
      await load();
      if (!people.size && now() - left > FORGET_MS) { lock = null; last = null; } // (a room nobody used for a day starts again)
      let m; try { m = JSON.parse(said); } catch { m = null; }
      if (!m?.hello || !ID.test(m.me || '')) { text(conn, { no: 'that is no studio' }); conn.close(1008, 'hello'); return false; }
      if (people.size >= MAX_PEOPLE) { text(conn, { no: 'the room is full' }); conn.close(1008, 'full'); return false; }
      if (!lock && typeof m.make === 'string' && /^[0-9a-f]{64}$/.test(m.make)) { lock = m.make; keep(); }
      const steer = !!(lock && typeof m.steer === 'string' && (await fingerprint(m.steer)) === lock);
      people.set(conn, { me: m.me, steer });
      text(conn, { ok: 1, steer, others: others(conn).map(([, p]) => p.me) });
      for (const [c] of others(conn)) text(c, { came: m.me });
      if (last) try { conn.send(last); } catch { /* gone */ }
      return true;
    },
    message(conn, data) {
      const p = people.get(conn);
      if (!p || typeof data === 'string') return;
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
      if (bytes.length < 2 || bytes.length > MAX_FRAME) return;
      const kind = bytes[0];
      if (kind !== KIND.WHO && !p.steer) return; // (only who has the key to steer changes the work)
      if (kind > KIND.STEER) return;
      if (kind === KIND.WORK) { last = bytes.slice(); keep(); }
      for (const [c] of others(conn)) { try { c.send(bytes); } catch { /* gone */ } }
    },
    leave(conn) {
      const p = people.get(conn);
      if (!p) return;
      people.delete(conn); left = now();
      for (const [c] of others(conn)) text(c, { left: p.me });
      keep();
    },
  };
}
