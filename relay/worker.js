// bbops live relay on the web: a Cloudflare Worker with a Durable Object per room. The room itself is relay/room.js,
// the same as in the relay on this computer (tools/relay.mjs). It reads nothing of what goes through: the studios
// encrypt it with a key that never leaves the link.
//
//   wss://<relay>/room/<id>     a room; anything else answers with a line of text
//
// Deploy from this folder: npx wrangler deploy (relay/wrangler.toml), or let Cloudflare build it from the public repository
// (Workers Builds, root directory relay). Try it here: npx wrangler dev --port 8787, then
// BBOPS_RELAY=ws://127.0.0.1:8787 node tools/room.mjs.

import { createRoom } from './room.js';

export default {
  async fetch(request, env) {
    const id = /^\/room\/([\w-]{8,64})$/.exec(new URL(request.url).pathname)?.[1];
    if (!id || request.headers.get('Upgrade') !== 'websocket') return new Response('bbops live relay\n', { headers: { 'Access-Control-Allow-Origin': '*' } });
    return env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(request);
  },
};

export class Room {
  constructor(state) {
    this.room = createRoom({ store: { get: (k) => state.storage.get(k), put: (k, v) => state.storage.put(k, v) } });
  }
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const conn = { send: (d) => server.send(d), close: (c, r) => server.close(c, r) };
    let greeted = false;
    server.addEventListener('message', async (e) => {
      if (!greeted) { greeted = true; await this.room.hello(conn, typeof e.data === 'string' ? e.data : ''); return; }
      if (typeof e.data === 'string') return;
      // (a binary frame comes as a Blob or as an ArrayBuffer, depending on the runtime)
      this.room.message(conn, new Uint8Array(e.data instanceof ArrayBuffer ? e.data : await e.data.arrayBuffer()));
    });
    const gone = () => this.room.leave(conn);
    server.addEventListener('close', gone); server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}
