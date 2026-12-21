// A small MP4 writer for a render: one H.264 video track, encoded by the
// browser (WebCodecs) and written to the file as it comes, so a long film does
// not have to fit in memory.
//
//   const film = await createFilm({ width, height, fps, quantizer, bitrate, sink });
//   await film.add(rgba, i);        // picture i, in order: its pixels as RGBA bytes
//   await film.finish();
//
// sink: { write(bytes), patch(position, bytes), close() }, all may be async.
//
// The file is laid out as: ftyp, mdat (every picture, in the order it was
// encoded), moov (the table of contents, written last, when the sizes are
// known). No sound.

const LEVELS = [ // level, most macroblocks a second, most macroblocks a picture
  [0x1f, 108000, 3600], [0x28, 245760, 8192], [0x2a, 522240, 8704], [0x32, 589824, 22080],
  [0x33, 983040, 36864], [0x34, 2073600, 36864], [0x3c, 4177920, 139264], [0x3d, 8355840, 139264], [0x3e, 16711680, 139264],
];
const PRIMARIES = { bt709: 1, bt470bg: 5, smpte170m: 6 }, TRANSFER = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, MATRIX = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };

const cat = (parts) => { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o; };
const u32 = (...v) => { const o = new Uint8Array(v.length * 4), d = new DataView(o.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return o; };
const u16 = (...v) => { const o = new Uint8Array(v.length * 2), d = new DataView(o.buffer); v.forEach((x, i) => d.setUint16(i * 2, x)); return o; };
const u64 = (v) => u32(Math.floor(v / 4294967296), v >>> 0);
const str = (s) => new TextEncoder().encode(s);
const box = (type, ...parts) => { const p = cat(parts); return cat([u32(p.length + 8), str(type), p]); };
const full = (type, version, flags, ...parts) => box(type, u32(version * 16777216 + flags), ...parts);

// The first codec this browser can encode at this size and speed, lowest level first.
// Two choices come before the size:
// - The encoder of the browser itself rather than the one of the video card.
// - A fixed fineness per picture ("quantizer") rather than a number of bits per second. An encoder
//   that has to hit a number of bits steers on its own speed as well, and then two renders of the
//   same pictures are not the same file. With a fixed fineness they are, and every picture is as
//   good as the others, whatever moves in it.
export async function pickCodec({ width, height, fps, bitrate }) {
  if (typeof VideoEncoder === 'undefined') throw new Error('this browser cannot encode video (no WebCodecs)');
  const mbs = Math.ceil(width / 16) * Math.ceil(height / 16);
  for (const bitrateMode of ['quantizer', 'variable']) {
    for (const hardwareAcceleration of ['prefer-software', 'no-preference']) {
      for (const [level, perSecond, perPicture] of LEVELS) {
        if (mbs > perPicture || mbs * fps > perSecond) continue;
        for (const profile of ['6400', '4d00', '4200']) {
          const cfg = { codec: `avc1.${profile}${level.toString(16)}`, width, height, framerate: fps, latencyMode: 'quality', bitrateMode, hardwareAcceleration, avc: { format: 'avc' } };
          if (bitrateMode !== 'quantizer') cfg.bitrate = bitrate;
          try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch { /* not this one */ }
        }
      }
    }
  }
  throw new Error(`this browser has no H.264 encoder for ${width} x ${height} at ${fps} fps`);
}

// quantizer: how coarse a picture may be, 0 (as it is) to 51; bitrate: for an encoder that cannot do that.
export async function createFilm({ width, height, fps, bitrate, quantizer = 20, sink }) {
  if (width % 2 || height % 2) throw new Error('a film needs an even width and height');
  const cfg = await pickCodec({ width, height, fps, bitrate });
  const sizes = [], keys = [];
  let avcC = null, colour = null, error = null, lastT = -1, bytes = 0;
  let tail = Promise.resolve();
  const put = (b) => { tail = tail.then(() => sink.write(b)); bytes += b.length; };

  const ftyp = box('ftyp', str('isom'), u32(0x200), str('isomiso2avc1mp41'));
  put(ftyp);
  put(cat([u32(1), str('mdat'), u64(0)])); // the size follows when it is known
  const dataAt = ftyp.length + 16;

  const enc = new VideoEncoder({
    output(chunk, meta) {
      const d = meta?.decoderConfig;
      if (d?.description) avcC = new Uint8Array(d.description.buffer || d.description, d.description.byteOffset || 0, d.description.byteLength);
      if (d?.colorSpace) colour = d.colorSpace;
      if (chunk.timestamp <= lastT) error = new Error('the encoder gave pictures out of order (B-frames), which this writer does not handle');
      lastT = chunk.timestamp;
      const b = new Uint8Array(chunk.byteLength);
      chunk.copyTo(b);
      if (chunk.type === 'key') keys.push(sizes.length + 1);
      sizes.push(b.length);
      put(b);
    },
    error(e) { error = e; },
  });
  enc.configure(cfg);

  return {
    codec: cfg.codec + (cfg.hardwareAcceleration === 'prefer-software' ? ' software' : ' video card') + (cfg.bitrateMode === 'quantizer' ? ', fixed quality' : ', bits per second'),
    // picture i (0, 1, 2, …): the pixels of width x height as RGBA bytes. Bytes of our own, not a
    // canvas: the encoder works behind our back, and a picture it still has to read must not be
    // the canvas the next picture is already being drawn on.
    async add(rgba, i) {
      if (error) throw error;
      const frame = new VideoFrame(rgba, { format: 'RGBA', codedWidth: width, codedHeight: height, timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      enc.encode(frame, { keyFrame: i % (fps * 2) === 0, ...(cfg.bitrateMode === 'quantizer' ? { avc: { quantizer } } : null) });
      frame.close();
      while (enc.encodeQueueSize > 3) await new Promise((r) => setTimeout(r, 1));
      await tail; // never further ahead of the disk than a few pictures
      if (error) throw error;
    },
    async finish() {
      await enc.flush();
      enc.close();
      if (error) throw error;
      if (!avcC) throw new Error('the encoder gave no description of the film');
      const N = sizes.length, W = width, H = height;
      const matrix = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
      const colr = colour && PRIMARIES[colour.primaries] && TRANSFER[colour.transfer] && colour.matrix in MATRIX
        ? box('colr', str('nclx'), u16(PRIMARIES[colour.primaries], TRANSFER[colour.transfer], MATRIX[colour.matrix]), new Uint8Array([colour.fullRange ? 0x80 : 0])) : new Uint8Array(0);
      const moov = box('moov',
        full('mvhd', 0, 0, u32(0, 0, 1000, Math.round(N * 1000 / fps), 0x10000), u16(0x100, 0), u32(0, 0), matrix, u32(0, 0, 0, 0, 0, 0, 2)),
        box('trak',
          full('tkhd', 0, 3, u32(0, 0, 1, 0, Math.round(N * 1000 / fps), 0, 0), u16(0, 0, 0, 0), matrix, u32(W * 65536, H * 65536)),
          box('mdia',
            full('mdhd', 0, 0, u32(0, 0, fps, N), u16(0x55c4, 0)),
            full('hdlr', 0, 0, u32(0), str('vide'), u32(0, 0, 0), str('bbops live\0')),
            box('minf',
              full('vmhd', 0, 1, u16(0, 0, 0, 0)),
              box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
              box('stbl',
                full('stsd', 0, 0, u32(1), box('avc1', u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(W, H), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(0x18, 0xffff), box('avcC', avcC), colr)),
                full('stts', 0, 0, u32(1, N, 1)),
                full('stss', 0, 0, u32(keys.length, ...keys)),
                full('stsc', 0, 0, u32(1, 1, N, 1)),
                full('stsz', 0, 0, u32(0, N, ...sizes)),
                full('stco', 0, 0, u32(1, dataAt)))))));
      const mdatSize = bytes - ftyp.length;
      put(moov);
      await tail;
      await sink.patch(ftyp.length + 8, u64(mdatSize));
      await sink.close();
      return { frames: N, bytes };
    },
    // Stop without a film: the file is closed as far as it got.
    async abort() { try { enc.close(); } catch { /* closed already */ } await tail.catch(() => {}); await sink.close().catch(() => {}); },
  };
}
