// bbops live — the ear of a live Audio In, on the audio thread (input.js loads it).
//
// It hands every sample it hears to the page, in pieces of 1024 (the channels mixed), so the page can look at every
// 1/60 s of sound once, in order, also when a frame runs several steps at once (core/audiolive.js).

class Ear extends AudioWorkletProcessor {
  constructor() { super(); this.piece = new Float32Array(1024); this.at = 0; }
  process(inputs) {
    const ch = inputs[0];
    if (ch?.length) {
      const n = ch[0].length, k = 1 / ch.length;
      for (let i = 0; i < n; i++) {
        let v = 0;
        for (let c = 0; c < ch.length; c++) v += ch[c][i];
        this.piece[this.at++] = v * k;
        if (this.at === this.piece.length) { this.port.postMessage(this.piece, [this.piece.buffer]); this.piece = new Float32Array(1024); this.at = 0; }
      }
    }
    return true;
  }
}
registerProcessor('bbops-ear', Ear);
