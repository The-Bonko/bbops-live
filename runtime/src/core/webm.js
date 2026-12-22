// A small WebM writer: one VP9 video track, encoded by the browser (WebCodecs), with or without alpha.
//
//   const film = await createWebm({ width, height, fps, alpha, quantizer, sink });
//   await film.add(rgba, i);        // picture i, in order: its pixels as RGBA bytes
//   await film.finish();
//
// sink: { write(bytes), patch(position, bytes), close() }, all may be async (as for studio/mp4.js). blobSink() below
// keeps it in memory, for a Blob.
//
// Alpha. A browser cannot encode a picture with alpha yet ("Alpha encoding is not currently supported"). WebM keeps
// alpha the way VP8 and VP9 always did: as a second picture, grey, its brightness the coverage, in a BlockAdditional
// beside each picture (AlphaMode 1 on the track). So there are two encoders here that get the same settings and the
// same key pictures: one for the colour, one for the coverage. Chrome, Firefox, ffmpeg and the tools that read WebM with
// alpha (After Effects with a plugin, DaVinci Resolve, OBS) put them together again. The colour is straight, not times
// its alpha, as WebM wants it.
//
// Every picture is as fine as the others ("quantizer"), so two renders of the same pictures are the same file.
// A key picture every two seconds, and a Cluster for each, with Cues at the end: the film can be scrubbed.
//
// Also for the picture of a live camera in a take (core/take.js, films.js): add(frame, i, time) takes a VideoFrame
// and the time it belongs to, in seconds, instead of i / fps.

const ID = {
  EBML: 0x1a45dfa3, EBMLVersion: 0x4286, EBMLReadVersion: 0x42f7, EBMLMaxIDLength: 0x42f2, EBMLMaxSizeLength: 0x42f3, DocType: 0x4282, DocTypeVersion: 0x4287, DocTypeReadVersion: 0x4285,
  Segment: 0x18538067, SeekHead: 0x114d9b74, Seek: 0x4dbb, SeekID: 0x53ab, SeekPosition: 0x53ac, Void: 0xec,
  Info: 0x1549a966, TimecodeScale: 0x2ad7b1, Duration: 0x4489, MuxingApp: 0x4d80, WritingApp: 0x5741,
  Tracks: 0x1654ae6b, TrackEntry: 0xae, TrackNumber: 0xd7, TrackUID: 0x73c5, TrackType: 0x83, FlagLacing: 0x9c, CodecID: 0x86, DefaultDuration: 0x23e383,
  Video: 0xe0, PixelWidth: 0xb0, PixelHeight: 0xba, AlphaMode: 0x53c0, Colour: 0x55b0, Range: 0x55b9,
  Cluster: 0x1f43b675, Timecode: 0xe7, SimpleBlock: 0xa3, BlockGroup: 0xa0, Block: 0xa1, BlockAdditions: 0x75a1, BlockMore: 0xa6, BlockAddID: 0xee, BlockAdditional: 0xa5, ReferenceBlock: 0xfb,
  Cues: 0x1c53bb6b, CuePoint: 0xbb, CueTime: 0xb3, CueTrackPositions: 0xb7, CueTrack: 0xf7, CueClusterPosition: 0xf1,
};

const cat = (parts) => { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o; };
const idBytes = (id) => { const o = []; for (let v = id; v > 0; v = Math.floor(v / 256)) o.unshift(v & 255); return new Uint8Array(o); };
// A size as an EBML number: the shortest that holds it, or eight bytes when asked.
function size(n, eight = false) {
  let len = 1;
  while (!eight && n >= 2 ** (7 * len) - 1 && len < 8) len++;
  if (eight) len = 8;
  const o = new Uint8Array(len);
  for (let i = len - 1, v = n; i >= 0; i--) { o[i] = v % 256; v = Math.floor(v / 256); }
  o[0] |= 1 << (8 - len);
  return o;
}
const uint = (v, bytes = 0) => { const o = []; for (let x = v; x > 0 || !o.length; x = Math.floor(x / 256)) o.unshift(x & 255); while (o.length < bytes) o.unshift(0); return new Uint8Array(o); };
const signed = (v) => { const o = new Uint8Array(2); new DataView(o.buffer).setInt16(0, v); return o; };
const float = (v) => { const o = new Uint8Array(8); new DataView(o.buffer).setFloat64(0, v); return o; };
const text = (s) => new TextEncoder().encode(s);
const el = (id, ...parts) => { const body = cat(parts); return cat([idBytes(id), size(body.length), body]); };
const u = (id, v, bytes) => el(id, uint(v, bytes));

// The first VP9 this browser encodes at this size (the level is only a promise about the size).
export async function pickVp9({ width, height, fps, realtime = false }) {
  if (typeof VideoEncoder === 'undefined') throw new Error('this browser cannot encode video (no WebCodecs)');
  for (const hardwareAcceleration of ['prefer-software', 'no-preference']) {
    for (const level of ['10', '11', '20', '21', '30', '31', '40', '41', '50', '51', '52', '60', '61', '62']) {
      const cfg = { codec: `vp09.00.${level}.08`, width, height, framerate: fps, latencyMode: realtime ? 'realtime' : 'quality', bitrateMode: 'quantizer', hardwareAcceleration, alpha: 'discard' };
      try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch { /* not this one */ }
    }
  }
  throw new Error(`this browser has no VP9 encoder for ${width} x ${height} at ${fps} fps`);
}

// quantizer: how coarse a picture may be, 0 (as it is) to 63.
// realtime: an encoder that keeps up with a live camera, rather than the finest one.
export async function createWebm({ width, height, fps, alpha = false, quantizer = 24, keyEvery = fps * 2, sink, realtime = false }) {
  if (width % 2 || height % 2) throw new Error('a WebM film needs an even width and height');
  const cfg = await pickVp9({ width, height, fps, realtime });
  let error = null, bytes = 0, tail = Promise.resolve(), duration = 0;
  const put = (b) => { tail = tail.then(() => sink.write(b)); bytes += b.length; };
  const got = { colour: new Map(), alpha: new Map() }; // timestamp -> { data, key }
  const encoder = (into) => {
    const e = new VideoEncoder({ output(chunk) { const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); into.set(chunk.timestamp, { data: b, key: chunk.type === 'key' }); }, error(x) { error = x; } });
    e.configure(cfg);
    return e;
  };
  const colourEnc = encoder(got.colour), alphaEnc = alpha ? encoder(got.alpha) : null;

  // The head: EBML, then the Segment with a size that is filled in at the end, a SeekHead that is too, Info and Tracks.
  put(el(ID.EBML, u(ID.EBMLVersion, 1), u(ID.EBMLReadVersion, 1), u(ID.EBMLMaxIDLength, 4), u(ID.EBMLMaxSizeLength, 8), el(ID.DocType, text('webm')), u(ID.DocTypeVersion, 4), u(ID.DocTypeReadVersion, 2)));
  const segmentSizeAt = bytes + 4;
  put(cat([idBytes(ID.Segment), size(0, true)]));
  const segmentStart = bytes;
  const seek = (id, at) => el(ID.Seek, el(ID.SeekID, idBytes(id)), u(ID.SeekPosition, at, 8));
  const seekHead = (info, tracks, cues) => el(ID.SeekHead, seek(ID.Info, info), seek(ID.Tracks, tracks), seek(ID.Cues, cues));
  const seekAt = bytes, seekLength = seekHead(0, 0, 0).length;
  put(seekHead(0, 0, 0));
  const infoAt = bytes - segmentStart;
  const durationAt = () => infoAt + segmentStart + 4 + 1 + 7 + 2 + 1; // (Info id 4, its size 1, TimecodeScale 3+1+3, Duration id 2 and size 1)
  put(el(ID.Info, u(ID.TimecodeScale, 1000000, 3), el(ID.Duration, float(0)), el(ID.MuxingApp, text('bbops live')), el(ID.WritingApp, text('bbops live'))));
  const tracksAt = bytes - segmentStart;
  put(el(ID.Tracks, el(ID.TrackEntry, u(ID.TrackNumber, 1), u(ID.TrackUID, 1), u(ID.TrackType, 1), u(ID.FlagLacing, 0), el(ID.CodecID, text('V_VP9')),
    u(ID.DefaultDuration, Math.round(1e9 / fps)), el(ID.Video, u(ID.PixelWidth, width), u(ID.PixelHeight, height), ...(alpha ? [u(ID.AlphaMode, 1)] : [])))));

  const cues = [];
  let pending = []; // the pictures of the cluster that is being made: { t (µs), i }
  // The pictures so far as one Cluster: both encoders are flushed first, so every picture has its alpha.
  async function cluster() {
    if (!pending.length) return;
    await colourEnc.flush(); if (alphaEnc) await alphaEnc.flush();
    if (error) throw error;
    const base = Math.round(pending[0].t / 1000), blocks = [];
    let before = null; // a picture that is not a key says which one it builds on, or a player takes it for a key
    for (const { t } of pending) {
      const c = got.colour.get(t), a = alpha ? got.alpha.get(t) : null;
      got.colour.delete(t); got.alpha.delete(t);
      if (!c || (alpha && !a)) throw new Error('the encoder left out a picture');
      const head = new Uint8Array([0x81, 0, 0, 0]), rel = Math.round(t / 1000) - base;
      new DataView(head.buffer).setInt16(1, rel);
      if (!alpha) { head[3] = c.key ? 0x80 : 0; blocks.push(el(ID.SimpleBlock, head, c.data)); continue; }
      const ref = c.key || before === null ? [] : [el(ID.ReferenceBlock, signed(before - rel))];
      before = rel;
      blocks.push(el(ID.BlockGroup, el(ID.Block, head, c.data), ...ref, el(ID.BlockAdditions, el(ID.BlockMore, u(ID.BlockAddID, 1), el(ID.BlockAdditional, a.data)))));
    }
    cues.push([base, bytes - segmentStart]);
    put(el(ID.Cluster, u(ID.Timecode, base), ...blocks));
    pending = [];
    await tail;
  }
  let n = 0;
  const grey = alpha ? new Uint8Array(width * height * 3 / 2) : null; // the coverage as the brightness of a grey I420 picture
  if (grey) grey.fill(128, width * height);

  return {
    codec: cfg.codec + (cfg.hardwareAcceleration === 'prefer-software' ? ' software' : ' video card') + (alpha ? ', with alpha' : '') + ', fixed quality',
    // picture i: RGBA bytes of width x height (or a VideoFrame of that size), shown at "time" seconds (i / fps when left out).
    async add(picture, i, time = i / fps) {
      if (error) throw error;
      const t = Math.round(time * 1e6), key = n % keyEvery === 0;
      if (key && n) await cluster();
      const frame = picture instanceof VideoFrame ? picture : new VideoFrame(picture, { format: 'RGBA', codedWidth: width, codedHeight: height, timestamp: t, duration: Math.round(1e6 / fps) });
      const own = frame === picture ? new VideoFrame(picture, { timestamp: t }) : frame;
      colourEnc.encode(own, { keyFrame: key, vp9: { quantizer } });
      if (alphaEnc) {
        for (let p = 0, k = 3; p < width * height; p++, k += 4) grey[p] = picture[k];
        const a = new VideoFrame(grey, { format: 'I420', codedWidth: width, codedHeight: height, timestamp: t, duration: Math.round(1e6 / fps) });
        alphaEnc.encode(a, { keyFrame: key, vp9: { quantizer } });
        a.close();
      }
      own.close();
      pending.push({ t, i });
      duration = Math.max(duration, t / 1000 + 1000 / fps);
      n++;
      while (colourEnc.encodeQueueSize > 3 || (alphaEnc && alphaEnc.encodeQueueSize > 3)) await new Promise((r) => setTimeout(r, 1));
      if (error) throw error;
    },
    async finish() {
      await cluster();
      colourEnc.close(); alphaEnc?.close();
      const cuesAt = bytes - segmentStart;
      put(el(ID.Cues, ...cues.map(([time, at]) => el(ID.CuePoint, u(ID.CueTime, time), el(ID.CueTrackPositions, u(ID.CueTrack, 1), u(ID.CueClusterPosition, at))))));
      await tail;
      await sink.patch(segmentSizeAt, size(bytes - segmentStart, true));
      const head = seekHead(infoAt, tracksAt, cuesAt);
      if (head.length !== seekLength) throw new Error('the SeekHead changed its size');
      await sink.patch(seekAt, head);
      await sink.patch(durationAt(), float(duration));
      await sink.close();
      return { frames: n, bytes };
    },
    get waiting() { return colourEnc.encodeQueueSize + (alphaEnc?.encodeQueueSize || 0); },
    async abort() { try { colourEnc.close(); alphaEnc?.close(); } catch { /* closed already */ } await tail.catch(() => {}); await sink.close().catch(() => {}); },
  };
}

// A sink in memory: blob() gives what was written, with the patches in their places.
export function blobSink() {
  const parts = [], patches = [];
  let all = null;
  return {
    write: async (b) => { parts.push(b); }, patch: async (at, b) => { patches.push([at, b]); }, close: async () => {},
    blob(type = 'video/webm') {
      if (!all) { let n = 0; for (const p of parts) n += p.length; all = new Uint8Array(n); let k = 0; for (const p of parts) { all.set(p, k); k += p.length; } for (const [at, b] of patches) all.set(b, at); }
      return new Blob([all], { type });
    },
  };
}
