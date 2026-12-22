// Can a WebGPU picture be copied off its canvas in this browser? Not in a Chrome with --disable-gpu-compositing (22 Dec 2026,
// an agent in a sandbox): the graph runs and every number is right, but the canvas reads as empty when it is drawn onto
// another canvas, and a screenshot or a render of it is empty too. A small canvas is cleared to orange and read back.
// Gives null when it can (or when there is no WebGPU at all: the backend says that itself), else a sentence why not.
//
// In a page: import { webgpuCopies } from './copycheck.js'. From node over CDP: evaluate(`(${webgpuCopies})()`); the
// function uses nothing from outside itself.
export async function webgpuCopies() {
  try {
    const adapter = await navigator.gpu?.requestAdapter(); if (!adapter) return null;
    const device = await adapter.requestDevice(), c = new OffscreenCanvas(4, 4), ctx = c.getContext('webgpu');
    ctx.configure({ device, format: navigator.gpu.getPreferredCanvasFormat(), alphaMode: 'premultiplied' });
    const e = device.createCommandEncoder();
    e.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 1, g: 0.5, b: 0, a: 1 } }] }).end();
    device.queue.submit([e.finish()]); await device.queue.onSubmittedWorkDone();
    const two = new OffscreenCanvas(4, 4).getContext('2d', { willReadFrequently: true }); two.drawImage(c, 0, 0);
    const d = two.getImageData(1, 1, 1, 1).data; device.destroy();
    return d[0] > 200 && d[1] > 90 && d[1] < 170 && d[2] < 40 && d[3] > 200 ? null : `a WebGPU picture cannot be copied off its canvas in this browser (it reads as ${[...d].join(' ')}); a flag such as --disable-gpu-compositing does that`;
  } catch { return null; }
}
