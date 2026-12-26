// bbops live studio: a work in a link.
//
// The project, packed small (deflate) and written in letters that an address takes as they are, stands after #live= in
// the address of the studio. The part after # never goes to a server: whoever opens the link gets the work from the link
// itself, and nothing is kept anywhere. A film or a sound kept in this browser does not go along (it is not in the
// project); for those there is the .live.zip.
//
//   linkOf(text, base)   { link, size, long } for the project text; base is the address of the studio
//   sharedIn(hash)       the code in a hash such as location.hash, or null
//   readLink(code)       the project text again
//   localFiles(project)  the files the project names that are kept in this browser only

import { assetsIn } from '../runtime/src/core/package.js';

export const MARK = 'live=';
// A link longer than this is cut by many mail and chat programs; one longer than LIMIT does not open in every browser.
export const LONG = 64 * 1024, LIMIT = 1.5 * 1024 * 1024;

export const pump = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export const packBytes = (bytes) => pump(bytes, new CompressionStream('deflate-raw'));
export const unpackBytes = (bytes) => pump(bytes, new DecompressionStream('deflate-raw'));
// Base64 with - and _ and no padding: the letters an address keeps as they are.
export function letters(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function bytesOf(code) {
  const s = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export async function linkOf(text, base) {
  const code = letters(await pump(new TextEncoder().encode(text), new CompressionStream('deflate-raw')));
  const url = new URL(base); url.search = ''; url.hash = MARK + code;
  const link = url.href;
  return { link, size: link.length, long: link.length > LONG, tooLong: link.length > LIMIT };
}

export function sharedIn(hash) {
  const h = (hash || '').replace(/^#/, '');
  return h.startsWith(MARK) && h.length > MARK.length ? h.slice(MARK.length) : null;
}

export async function readLink(code) {
  let bytes;
  try { bytes = bytesOf(code); } catch { throw new Error('the link is not whole (it may have been cut off when it was sent)'); }
  try { const text = new TextDecoder().decode(await pump(bytes, new DecompressionStream('deflate-raw'))); JSON.parse(text); return text; }
  catch { throw new Error('the link is not whole (it may have been cut off when it was sent)'); }
}

export const localFiles = (project) => assetsIn(project).filter((v) => v.startsWith('local:'));
