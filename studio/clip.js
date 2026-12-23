// A short clip of what the Player shows, with a small watermark, for sharing from a phone (TikTok, Instagram).
//
//   const clip = createClip({ api, pane });   // null when this browser cannot record
//   clip.start();  …  const file = await clip.stop();   // a File: MP4 where the browser can, else WebM
//
// Every picture the runtime draws is copied to a canvas of its own (api.tap), with the HTML text of the graph on it
// (api.drawText) and the mark, and the browser records that canvas. No sound: the apps add their own.

const LONG = 1280; // the longest side of the clip, in pixels
const TYPES = ['video/mp4;codecs="avc1.42E01F"', 'video/mp4;codecs="avc1.64001F"', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
export const MOST_SECONDS = 15;

export const clipType = () => (typeof MediaRecorder === 'undefined' ? '' : TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || '');

export function mark(g, w, h) {
  const s = Math.max(14, Math.round(Math.min(w, h) * 0.042)), x = Math.round(w * 0.05), y = Math.round(h * 0.085);
  g.save();
  g.font = `700 ${s}px Anybody, Inter, system-ui, sans-serif`; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = s / 3;
  g.fillStyle = '#ffffff'; g.fillText('bbops', x, y);
  const a = g.measureText('bbops').width;
  g.fillStyle = '#ddff75'; g.fillText('.live', x + a, y);
  g.restore();
}

export function createClip({ api, pane, canvas }) {
  const type = clipType();
  if (!type || !canvas.captureStream || !canvas.width) return null;
  const k = Math.min(1, LONG / Math.max(canvas.width, canvas.height));
  // A wide picture goes into an upright clip, in the middle, as the apps want it.
  const wide = canvas.width > canvas.height;
  const w = wide ? 720 : Math.round(canvas.width * k / 2) * 2, h = wide ? 1280 : Math.round(canvas.height * k / 2) * 2;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const g = out.getContext('2d', { alpha: false });
  const draw = (source) => {
    g.fillStyle = '#08090b'; g.fillRect(0, 0, w, h);
    const fit = Math.min(w / source.width, h / source.height), dw = source.width * fit, dh = source.height * fit; // (the screen can turn while it records)
    g.drawImage(source, (w - dw) / 2, (h - dh) / 2, dw, dh);
    g.save(); g.translate((w - dw) / 2, (h - dh) / 2); api.drawText(g, dw / pane.w); g.restore();
    mark(g, w, h);
  };
  let rec = null, parts = [];
  return {
    start() {
      draw(canvas);
      parts = [];
      rec = new MediaRecorder(out.captureStream(30), { mimeType: type, videoBitsPerSecond: 8e6 });
      rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      api.tap(draw);
      rec.start(1000);
    },
    stop() {
      return new Promise((done) => {
        rec.onstop = () => {
          const plain = type.split(';')[0], ext = plain === 'video/mp4' ? 'mp4' : 'webm';
          done(new File(parts, `bbops-live.${ext}`, { type: plain }));
        };
        api.tap(null); rec.stop();
      });
    },
  };
}
