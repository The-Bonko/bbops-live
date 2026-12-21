// bbops live studio: the ramps to start from, grouped by what they are for.
// A stop is [place, colour] with, when it needs them, its alpha and its way to the next stop.

export const PRESETS = {
  Basic: {
    'Black to white': [[0, '#000000'], [1, '#ffffff']],
    'Fade in': [[0, '#ffffff', 0], [1, '#ffffff', 1]],
    'Soft edge': [[0.35, '#000000'], [0.65, '#ffffff']],
  },
  'Fire and glow': {
    Ember: [[0, '#0b0405'], [0.3, '#4f0f16'], [0.58, '#cf3a1d'], [0.82, '#ff9447'], [1, '#ffe8c2']],
    Forge: [[0, '#07060c'], [0.28, '#471428'], [0.52, '#d8491a'], [0.74, '#ffbf47'], [1, '#eef7ff']],
    Candle: [[0, '#120a06'], [0.4, '#6e3512'], [0.75, '#eda84e'], [1, '#fff3d6']],
    'Flame, clear': [[0, '#8f1508', 0], [0.35, '#d9381a', 0.55], [0.7, '#ff9a3d', 1], [1, '#fff1c9', 1]],
  },
  'Smoke and mist': {
    Ash: [[0, '#0e0f12'], [0.4, '#3f4046'], [0.75, '#918c85'], [1, '#ebe5da']],
    Steam: [[0, '#18222d'], [0.45, '#587083'], [0.8, '#b7c8d2'], [1, '#fbfdff']],
    'Smoke, clear': [[0, '#2a2c33', 0], [0.5, '#6a6c74', 0.5], [1, '#d9d6d0', 0.95]],
  },
  'Water and ice': {
    Lagoon: [[0, '#04202b'], [0.4, '#0b6b75'], [0.75, '#4cc9b0'], [1, '#f2f7d5']],
    Trench: [[0, '#01030b'], [0.5, '#0a2a57'], [0.8, '#2374a8'], [1, '#a6e3ee']],
    Glacier: [[0, '#13263f'], [0.4, '#3f7da6'], [0.7, '#a5d6e4'], [1, '#ffffff']],
  },
  'Sky and light': {
    'First light': [[0, '#141a3a'], [0.35, '#5a4a86'], [0.62, '#e2837f'], [0.84, '#ffc58a'], [1, '#fff3d9']],
    'Last light': [[0, '#100b24'], [0.3, '#4a1f5e'], [0.58, '#c23b62'], [0.8, '#f78b4b'], [1, '#ffd98c']],
    'Clear noon': [[0, '#1c5fa8'], [0.55, '#6fb4e3'], [1, '#eaf6fb']],
  },
  'Land and stone': {
    Island: [[0, '#0a2d4d'], [0.34, '#2f8fa3', 1, 'constant'], [0.38, '#e0cf9a'], [0.46, '#5f8a3f'], [0.72, '#6d5a45'], [0.88, '#a39a90'], [1, '#ffffff']],
    Canyon: [[0, '#2b1216'], [0.3, '#7c2f22'], [0.6, '#c86b3c'], [0.82, '#e6ad74'], [1, '#f7e6c8']],
    Moss: [[0, '#0d130c'], [0.4, '#33491f'], [0.75, '#8a9a45'], [1, '#e8e6b0']],
  },
  'Neon and print': {
    Arcade: [[0, '#0a0618'], [0.3, '#4b16b5'], [0.6, '#ff2e93'], [0.82, '#ff9f5a'], [1, '#fff6a8']],
    Signal: [[0, '#04120f'], [0.45, '#007a5e'], [0.8, '#39f2a1'], [1, '#f0ffe0']],
    'Oil film': [[0, '#12123a'], [0.2, '#3658c9'], [0.4, '#27c2b4'], [0.6, '#e7d65a'], [0.8, '#f0568a'], [1, '#5a2aa8']],
    'Ink on paper': [[0, '#16181d', 1, 'ease in'], [0.55, '#3c4251', 1, 'ease out'], [1, '#f4efe4']],
    'Three inks': [[0, '#1d2a5c', 1, 'constant'], [0.34, '#f0533f', 1, 'constant'], [0.67, '#f7e9d0', 1, 'constant'], [1, '#f7e9d0']],
  },
  'To read values': {
    'Low to high': [[0, '#1b1038'], [0.25, '#2e4a8c'], [0.5, '#1f8f8a'], [0.75, '#8fc85a'], [1, '#fbf3a3']],
    'Cold to hot': [[0, '#1f4e9c'], [0.28, '#85b6dd'], [0.5, '#f3f1ec'], [0.72, '#eb9a76'], [1, '#a3222e']],
    'Five bands': [[0, '#22335c', 1, 'constant'], [0.2, '#2f7b8c', 1, 'constant'], [0.4, '#7dbb7a', 1, 'constant'], [0.6, '#f0cf63', 1, 'constant'], [0.8, '#d9573f', 1, 'constant'], [1, '#d9573f']],
  },
};
