// A demo shows its poster (a still of its first picture, tools/posters.mjs) before anything else has loaded, in the place of
// the canvas; the runtime takes it over and fades the live picture in over it (plan/first-picture-27-dec-2026.md).
{ const k = new URLSearchParams(location.search).get('demo');
  if (k && /^[\w-]+$/.test(k)) {
    const i = new Image(); i.className = 'bbops-live-poster'; i.dataset.early = ''; i.alt = ''; i.setAttribute('aria-hidden', 'true');
    i.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;pointer-events:none';
    // The poster stands on the screen from its own load, not from when the runtime has loaded and takes it over:
    // that is the time of the marks (the runtime does not mark again). High priority: it is the first thing seen.
    i.fetchPriority = 'high';
    try { performance.setResourceTimingBufferSize(1000); } catch {} // (the Player reads some 300 modules: its poster stays in the list)
    i.onload = () => { const c = document.getElementById('cover'); if (c && c.querySelector('.card.start')) c.hidden = true;
      requestAnimationFrame(() => { try { performance.mark('bbops:poster'); performance.mark('bbops:picture'); } catch {} }); };
    i.onerror = () => i.remove();
    i.src = 'demos/posters/' + k + '.webp'; document.body.prepend(i);
  } }
