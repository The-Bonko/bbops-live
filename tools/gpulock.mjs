// A queue for the GPU, for the whole machine: one headless Chrome that draws at a time (more with BBOPS_GPU_SLOTS), from any checkout or
// worktree. Too many at once took the graphics driver down (21 Dec 2026, a bugcheck of the NVIDIA driver with about ten
// test runs at the same time). Every tool that starts Chrome takes a slot first and gives it back when it closes.
//
//   const free = await gpuSlot('test.mjs');   waits until a slot is free, then holds it
//   free();                                   gives it back (also done when the process ends)
//
// The slots are files in the home folder (.bbops-gpu/slot-<n>), holding the pid of who has it; BBOPS_GPU_DIR puts them in another
// folder (for an agent in a sandbox that cannot write in the home folder; all runs on one machine should use the same one). A slot
// whose process is gone is taken over, so a run that was killed does not block the others.
// BBOPS_GPU_SLOTS sets how many (1 when not set: two driver crashes on 21 Dec with 2 and 3). BBOPS_GPU_FIRST=1 goes before the others (below).
//
// Room for the rest of the machine (22 Dec 2026: a long benchmark made the whole PC stutter). A run that has a slot leaves
// about a fifth of the GPU free, three ways:
//   - the process that holds a slot drops to below-normal priority, and lowerChrome(pid) puts the Chrome it starts there too;
//   - PACE goes into every page (Page.addScriptToEvaluateOnNewDocument): for each 50 ms it waited on the GPU it rests a
//     quarter of that. The rest is taken out of performance.now, so the timings a page measures stay about the same
//     (window.__bbopsAway() gives the rest so far, in ms);
//   - owe(ms) after each evaluate and rested() before the next: a call that kept the GPU busy for ms waits ms / 4 before
//     the next one (also for WebGL2, which reads back without an await).
// BBOPS_GPU_SHARE sets the part a run may take (0.8 when not set, 1 turns all three off).
//
// A limit, so that one run that hangs does not hold up all the others (23 Dec 2026: twice a test that hung kept the queue
// shut for half an hour). The limit is on silence, not on the length of a run, so a long render that keeps answering goes on:
//   - inTime(promise, what) around every call to the browser: no answer within BBOPS_CALL_LIMIT seconds (300 when not set)
//     and the call fails with a line that says which one;
//   - every answer is a sign of life (beat()), written on the slot at most every ten seconds. A run that holds a slot and
//     hears nothing from its browser for the limit and a minute (BBOPS_GPU_GRACE, in seconds) stops itself (exit code 124), with its Chrome;
//   - a run that waits takes a slot over when its sign of life is older than the limit and two minutes, and stops the
//     process that held it (a run whose own loop is stuck cannot stop itself). Only for a slot written by this version: a
//     run of an older checkout gives no sign of life, so it is left alone and named once.
// A tool that holds the GPU for minutes without asking its browser anything calls beat() itself.

import { openSync, writeSync, closeSync, readFileSync, readdirSync, unlinkSync, mkdirSync, statSync, utimesSync } from 'node:fs';
import { homedir, setPriority, constants } from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';

const DIR = process.env.BBOPS_GPU_DIR || join(homedir(), '.bbops-gpu'); // in the home folder: a session may have a temp folder of its own
const SLOTS = Math.max(1, +process.env.BBOPS_GPU_SLOTS || 1);
export const CALL = Math.max(1, +process.env.BBOPS_CALL_LIMIT || 300) * 1000; // how long a browser may stay silent
const GRACE = Math.max(1, +process.env.BBOPS_GPU_GRACE || 60) * 1000; // on top of that before a run stops itself; twice that before another run stops it
const MARK = 'beats'; // a slot of this version: its file time is the last sign of life
const held = new Set(), chromes = new Set();
let last = Date.now(), wrote = 0, watch = null, holder = 'a tool';
const stop = (pid) => { try { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); else process.kill(pid, 'SIGKILL'); } catch {} };
// A sign of life: something came back from the browser.
export function beat() {
  last = Date.now();
  if (last - wrote < 10000 || !held.size) return;
  wrote = last; for (const f of held) { try { utimesSync(f, new Date(), new Date()); } catch {} }
}
// A call to the browser that has to answer within ms: the answer is a sign of life, no answer is an error that names the call.
export function inTime(promise, what = 'a call', ms = CALL) {
  let t;
  const late = new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`${what}: no answer from the browser in ${Math.round(ms / 1000)} s`)), ms); });
  return Promise.race([promise, late]).then((v) => { clearTimeout(t); beat(); return v; }, (e) => { clearTimeout(t); throw e; });
}
function watching() {
  if (watch) return;
  watch = setInterval(() => {
    if (!held.size) { last = Date.now(); return; }
    if (Date.now() - last < CALL + GRACE) return;
    console.error(`(${holder}: nothing came back from its browser for ${Math.round((Date.now() - last) / 1000)} s while it held the GPU. Stopped, so that the others can go on.)`);
    process.exit(124);
  }, Math.min(5000, CALL)); watch.unref();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

const named = new Set();
function take(file, who) {
  try {
    const fd = openSync(file, 'wx');
    writeSync(fd, `${process.pid} ${who} ${new Date().toISOString()} ${MARK}`); closeSync(fd);
    return true;
  } catch (e) {
    // (On Windows a slot that another run is just letting go of cannot be opened for a moment: EPERM. Busy, then.)
    if (e.code === 'EPERM' || e.code === 'EBUSY') return false;
    if (e.code !== 'EEXIST') throw e;
    let pid, text;
    try { text = readFileSync(file, 'utf8'); pid = parseInt(text, 10); } catch { return false; }
    if (pid && pid !== process.pid && !alive(pid)) { try { unlinkSync(file); } catch {} } // left behind by a run that was killed
    else if (pid && pid !== process.pid) {
      let quiet = 0; try { quiet = Date.now() - statSync(file).mtimeMs; } catch { return false; }
      const [, its = 'a tool'] = text.split(' ');
      if (text.trim().endsWith(MARK) && quiet > CALL + 2 * GRACE) { // alive, and silent for longer than any call may take: it hangs
        console.log(`(${who}: ${its} (process ${pid}) held the GPU without a sign of life for ${Math.round(quiet / 60000)} minutes. Stopped it and took its place.)`);
        stop(pid); try { unlinkSync(file); } catch {}
      } else if (!text.trim().endsWith(MARK) && quiet > 20 * 60000 && !named.has(pid)) { named.add(pid);
        console.log(`(${who}: ${its} (process ${pid}) of an older checkout holds the GPU for ${Math.round(quiet / 60000)} minutes; that version has no limit. If it hangs: taskkill /PID ${pid} /T /F)`);
      }
    }
    else if (!pid) { try { unlinkSync(file); } catch {} } // half written: try again
    return false;
  }
}

function release(file) {
  if (!held.delete(file)) return;
  try { if (parseInt(readFileSync(file, 'utf8'), 10) === process.pid) unlinkSync(file); } catch {}
}
process.on('exit', () => { for (const f of [...held]) release(f); for (const pid of chromes) { try { process.kill(pid); } catch {} } }); // (its Chrome goes with it: a run that failed left one drawing)
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit(130));

// BBOPS_GPU_FIRST=1 (the agents of a round against code): while such a run waits it leaves a file first-<pid>, and every
// other run lets it go first. It still takes one slot and leaves a fifth of the GPU free, as any run.
const FIRST = process.env.BBOPS_GPU_FIRST === '1';
const othersFirst = () => { try { return readdirSync(DIR).some((f) => { const m = /^first-(\d+)$/.exec(f); if (!m || +m[1] === process.pid) return false; if (alive(+m[1])) return true; try { unlinkSync(join(DIR, f)); } catch {} return false; }); } catch { return false; } };
export async function gpuSlot(who = 'a tool') {
  mkdirSync(DIR, { recursive: true });
  let told = false; const t0 = Date.now();
  const mine = join(DIR, `first-${process.pid}`);
  if (FIRST) { try { closeSync(openSync(mine, 'w')); } catch {} }
  const unmark = () => { if (FIRST) try { unlinkSync(mine); } catch {} };
  for (;;) {
    if (FIRST || !othersFirst()) for (let i = 0; i < SLOTS; i++) {
      const file = join(DIR, `slot-${i}`);
      if (!held.has(file) && take(file, who)) { unmark(); if (told) console.log(`(${who}: the GPU was free after ${((Date.now() - t0) / 1000).toFixed(0)} s of waiting)`); held.add(file); holder = who; last = wrote = Date.now(); watching(); lower(); return () => release(file); }
    }
    if (!told) { console.log(`(${who}: waiting for the GPU, ${SLOTS} browser runs at a time on this machine)`); told = true; }
    await sleep(400 + Math.random() * 400);
  }
}

export const SHARE = Math.min(1, Math.max(0.2, +process.env.BBOPS_GPU_SHARE || 0.8));
const REST = (1 - SHARE) / SHARE; // rest per unit of drawing: 0.25 at a share of 0.8

function lower() {
  if (SHARE >= 1) return;
  try { setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL); } catch {} // (Chrome started later inherits it)
}

// The waits between evaluates: a call of ms (at least a tenth of a second) owes ms * REST (at most 3 s), paid just before
// the next call. So the time a tool measures around one call has no wait in it.
let debt = 0;
export const owe = (ms) => { beat(); if (SHARE < 1 && ms > 100) debt = Math.min(3000, ms * REST); };
export const rested = () => { const d = debt; debt = 0; return d ? sleep(d) : Promise.resolve(); };

// In the page: the time the page waits for the GPU (mapAsync, onSubmittedWorkDone) is time the GPU was busy. After 50 ms of
// such waits the page sleeps waits * REST (at most 1 s), and performance.now skips that sleep. A page that waits little for
// the GPU (most of a frame on the CPU) hardly rests at all.
export const PACE = SHARE >= 1 ? '' : `(() => {
  if (window.__bbopsPace) return; window.__bbopsPace = true;
  const REST = ${REST}, now0 = performance.now.bind(performance); let away = 0, waited = 0, open = 0, since = 0, resting = null;
  performance.now = () => now0() - away; window.__bbopsAway = () => away;
  const rest = () => { if (!resting && waited >= 50) { const ms = Math.min(1000, waited * REST), r = now0(); waited = 0;
    resting = new Promise((go) => setTimeout(go, ms)).then(() => { away += now0() - r; resting = null; }); } return resting; };
  const after = (p) => { if (open++ === 0) since = now0(); // (waits that overlap count once)
    const done = () => { if (--open === 0) waited += now0() - since; return rest(); };
    return p.then((v) => { const w = done(); return w ? w.then(() => v) : v; }, (e) => { done(); throw e; }); };
  if (window.GPUQueue) { const d = GPUQueue.prototype.onSubmittedWorkDone; GPUQueue.prototype.onSubmittedWorkDone = function (...a) { return after(d.apply(this, a)); }; }
  if (window.GPUBuffer) { const m = GPUBuffer.prototype.mapAsync; GPUBuffer.prototype.mapAsync = function (...a) { return after(m.apply(this, a)); }; }
})();`;

// Chrome puts its GPU process above normal by itself, so after the start the whole Chrome (pid and all it started) is put
// below normal from outside, once its GPU process is there. Nothing waits for this.
export function lowerChrome(pid) {
  if (pid) chromes.add(pid); // (stopped with this run, however it ends)
  if (SHARE >= 1 || process.platform !== 'win32') return;
  const ps = `$ErrorActionPreference='SilentlyContinue'; for ($i = 0; $i -lt 40; $i++) { $k = @(Get-CimInstance Win32_Process -Filter 'ParentProcessId=${pid}'); if ($k | ? { $_.CommandLine -like '*type=gpu-process*' }) { Start-Sleep 1; break }; Start-Sleep -Milliseconds 250 }; foreach ($p in @(${pid}) + @((Get-CimInstance Win32_Process -Filter 'ParentProcessId=${pid}').ProcessId)) { (Get-Process -Id $p).PriorityClass = 'BelowNormal' }`;
  try { spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')], { stdio: 'ignore', windowsHide: true }).unref(); } catch {}
}