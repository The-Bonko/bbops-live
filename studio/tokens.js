// bbops live studio: the design tokens of studio.css, for the canvases that cannot use a CSS variable.
const cache = new Map();
export const token = (name) => {
  if (!cache.has(name)) cache.set(name, getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  return cache.get(name);
};
