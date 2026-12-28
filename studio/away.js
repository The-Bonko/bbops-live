// bbops live studio — what closes on a click beside it (plan/click-outside-28-dec-2026.md).
//
// Every popup of the studio is in one list here, with one rule: a press beside it closes it, over the graph, over the
// picture and over the space around the picture, with the picture behind the nodes or beside them. There are two kinds:
//
//   menu   the Tab palette, a right-click menu, a menu of the top bar, the keys panel (?), the window over a cut or a key.
//          A press beside it closes it. Over the picture that press does nothing else: it does not orbit, paint, drag a
//          handle or press a Button of the work.
//   panel  the parameters of the selected node, the numbers of the selected wire. A click (a press that does not move
//          and is let go soon) beside it on the picture lets go of the selection, as a click on the empty graph does,
//          and like that click it also reaches the work. A drag there stays the work's (orbit, paint) and the panel
//          stays, so a node can be tuned while the camera moves. A press on a handle of the node (#gizmos) is the node's.
//          Only a real hand counts: presses that a script sends into the work leave the panel open.
//          A node that feels a click (itself or upstream: a Button, a Pointer, a Drive on Click; runtime clicks.js) keeps
//          its parameters on a click in the picture, so the click can be tried while the node is tuned.
//
// Not in the list: the panels that are docked (Library and Context on the left, the Project, Style and Renders panels,
// Projects), a pinned parameter panel, the parameters in a window of their own, and everything in Play mode for panels
// (the work has the mouse then). The graph, the menus and the timeline close their own popups on a press in the studio;
// this file adds what they cannot hear: the picture is a window of its own (an iframe), so its presses never reach them.
//
//   popup({ name, kind, open(), close(), inside(target) })  put one in the list (inside: the popup and what opens it)
//   menusOpen(), closeMenus(), panelsOpen(), closePanels(), anyOpen(), closeAll()
//   watchPicture(win, { play, eaten })  the picture's window: its presses
//   watchStudio(win, { picture })       the studio's window: presses over the picture's area (#stage, #gizmos), and
//                                       Escape and presses beside the popups that close nowhere else

const list = [];
export function popup(p) { list.push({ kind: 'menu', inside: () => false, ...p }); return p; }

const opened = (kind) => list.filter((p) => p.kind === kind && p.open());
export const menusOpen = () => opened('menu').length > 0;
export const panelsOpen = () => opened('panel').length > 0;
export const anyOpen = () => menusOpen() || panelsOpen();
export function closeMenus(t = null) { for (const p of opened('menu')) if (!t || !p.inside(t)) p.close(); }
export function closePanels(t = null) { for (const p of opened('panel')) if (!t || !p.inside(t)) p.close(); }
export function closeAll() { closeMenus(); closePanels(); }

// The press that closed a menu does nothing else: its pointerup, mouseup and click are eaten too.
function swallowClick(win) {
  const eat = (e) => { e.stopPropagation(); e.preventDefault(); };
  for (const t of ['pointerup', 'mouseup', 'click']) win.addEventListener(t, eat, { capture: true, once: true });
  // (a pointerup that never comes, a drag off the window: the next press is free again)
  win.addEventListener('pointerdown', () => { for (const t of ['pointerup', 'mouseup', 'click']) win.removeEventListener(t, eat, true); }, { capture: true, once: true });
}

// A click and not a drag: the same measure as a click on the empty graph that is given to the work (studio.js).
// Only a press of a hand counts (isTrusted): events that a script sends into the work (a tool, an agent, a test that
// clicks a Button of the work) are the work's input, not a click beside the panel.
const CLICK_PX = 4, CLICK_MS = 600;
function clicks(win, on, play) {
  let press = null;
  win.addEventListener('pointerdown', (e) => {
    press = e.isTrusted && e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !play() && panelsOpen() && on(e) ? { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId } : null;
  }, true);
  win.addEventListener('pointerup', (e) => {
    const p = press; press = null;
    if (p && e.pointerId === p.id && Math.hypot(e.clientX - p.x, e.clientY - p.y) <= CLICK_PX && performance.now() - p.t <= CLICK_MS) closePanels(e.target);
  }, true);
  win.addEventListener('pointercancel', () => { press = null; }, true);
}

// The picture's own window. eaten(alt) is told when a press closed a menu: the page reports an Alt drag of the camera
// by message before this listener hears the press, so the studio drops that drag where the messages come in.
export function watchPicture(win, { play = () => false, eaten = () => {} } = {}) {
  win.addEventListener('pointerdown', (e) => {
    if (!menusOpen()) { eaten(false); return; }
    closeMenus(); e.stopImmediatePropagation(); e.preventDefault(); swallowClick(win); eaten(e.altKey);
  }, true);
  clicks(win, () => true, play);
}

// The studio's window. picture(target): is this target the picture's area (the space around the canvas, a handle)?
// handle(target): a handle of the selected node, which is the node's own and lets its panel stay.
export function watchStudio(win, { picture, handle = () => false, play = () => false } = {}) {
  const doc = win.document;
  win.addEventListener('pointerdown', (e) => {
    if (!menusOpen()) return;
    if (picture(e.target) && !e.target.closest?.('.addmenu, .rowmenu, .curvepop')) {
      closeMenus(); e.stopImmediatePropagation(); e.preventDefault(); swallowClick(win); return;
    }
    // Elsewhere in the studio the graph, the menus and the timeline close their own: here only those that do not.
    for (const p of opened('menu')) if (p.here && !p.inside(e.target)) p.close();
  }, true);
  clicks(win, (e) => picture(e.target) && !handle(e.target), play);
  doc.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const top = opened('menu').filter((p) => p.here);
    if (!top.length) return;
    top[top.length - 1].close(); e.preventDefault(); e.stopPropagation();
  }, true);
}
