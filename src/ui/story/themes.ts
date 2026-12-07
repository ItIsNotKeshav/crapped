import type { CardTheme } from './types';

/** Original palette: bold solids and gradients, one per card. (No brand greens.) */
export const THEMES = {
  ultraviolet: {
    bg: 'linear-gradient(165deg, #2a0b8f 0%, #6a1bd8 45%, #ff3d8b 100%)',
    fg: '#ffffff',
    accent: '#ffe14d',
    muted: 'rgba(255,255,255,0.72)',
    panel: 'rgba(255,255,255,0.14)',
  },
  lemon: {
    bg: '#ffe14d',
    fg: '#1a1033',
    accent: '#ff2e63',
    muted: 'rgba(26,16,51,0.68)',
    panel: 'rgba(26,16,51,0.09)',
  },
  cobalt: {
    bg: 'linear-gradient(175deg, #0a1a7a 0%, #1f4dff 100%)',
    fg: '#ffffff',
    accent: '#ffb4e1',
    muted: 'rgba(255,255,255,0.72)',
    panel: 'rgba(255,255,255,0.13)',
  },
  tomato: {
    bg: '#ff5a36',
    fg: '#1c0905',
    accent: '#fff3b0',
    muted: 'rgba(28,9,5,0.7)',
    panel: 'rgba(28,9,5,0.1)',
  },
  lavender: {
    bg: '#efe0ff',
    fg: '#24093f',
    accent: '#7b2fff',
    muted: 'rgba(36,9,63,0.66)',
    panel: 'rgba(123,47,255,0.1)',
  },
  sunset: {
    bg: 'linear-gradient(160deg, #ff8a00 0%, #ff2e63 52%, #7b2fff 100%)',
    fg: '#ffffff',
    accent: '#fff36b',
    muted: 'rgba(255,255,255,0.78)',
    panel: 'rgba(255,255,255,0.16)',
  },
  midnight: {
    bg: 'radial-gradient(120% 80% at 80% 0%, #1d2a6b 0%, #0b0b14 60%)',
    fg: '#ffffff',
    accent: '#7cf3ff',
    muted: 'rgba(255,255,255,0.66)',
    panel: 'rgba(124,243,255,0.1)',
  },
  vinyl: {
    bg: 'radial-gradient(140% 90% at 20% 10%, #ff77e9 0%, #8b2bd9 42%, #22004a 100%)',
    fg: '#ffffff',
    accent: '#ffe14d',
    muted: 'rgba(255,255,255,0.74)',
    panel: 'rgba(255,255,255,0.14)',
  },
  inferno: {
    bg: 'linear-gradient(180deg, #120006 0%, #5c0019 55%, #ff2e4d 100%)',
    fg: '#ffffff',
    accent: '#ffd23f',
    muted: 'rgba(255,255,255,0.75)',
    panel: 'rgba(255,255,255,0.12)',
  },
  cream: {
    bg: '#fff4e6',
    fg: '#160a2e',
    accent: '#ff3d8b',
    muted: 'rgba(22,10,46,0.64)',
    panel: 'rgba(22,10,46,0.07)',
  },
  magenta: {
    bg: 'linear-gradient(150deg, #ff2fb9 0%, #b5179e 55%, #3a0ca3 100%)',
    fg: '#ffffff',
    accent: '#c6f6ff',
    muted: 'rgba(255,255,255,0.76)',
    panel: 'rgba(255,255,255,0.15)',
  },
  gold: {
    bg: 'linear-gradient(170deg, #0e1033 0%, #22114d 100%)',
    fg: '#ffffff',
    accent: '#ffc93c',
    muted: 'rgba(255,255,255,0.7)',
    panel: 'rgba(255,201,60,0.12)',
  },
  sky: {
    bg: '#8fd3ff',
    fg: '#05162e',
    accent: '#ff3d8b',
    muted: 'rgba(5,22,46,0.68)',
    panel: 'rgba(5,22,46,0.09)',
  },
  coral: {
    bg: 'linear-gradient(165deg, #ff9a8b 0%, #ff6a88 50%, #ff99ac 100%)',
    fg: '#2b0414',
    accent: '#2b0414',
    muted: 'rgba(43,4,20,0.7)',
    panel: 'rgba(43,4,20,0.1)',
  },
} satisfies Record<string, CardTheme>;

export type ThemeName = keyof typeof THEMES;
