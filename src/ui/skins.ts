/**
 * The four story "skins" (UI versions). A skin is a design pack: the shader field style,
 * per-card palettes, ink colours, type treatment and the soundtrack. Cards are skin-agnostic:
 * they read colours from CSS variables (--ink, --muted, --accent, --panel) and type styles from
 * the `data-skin` attribute on the frame (see index.css).
 */
import type { Track } from './audio/tracks';
import { TRACKS } from './audio/tracks';

export type SkinId = 'riso' | 'orbit' | 'swiss' | 'ember';

/** Shader modes implemented in shader/Field.tsx. */
export type FieldMode = 'halftone' | 'orbit' | 'glow' | 'mist';

export interface Palette {
  /** Three colours the field ramps through (low -> high). */
  stops: [string, string, string];
  /** Highlight colour for big numbers, bars and chips. */
  accent: string;
  /** Optional per-card paper/background override. */
  bg?: string;
}

export interface Skin {
  id: SkinId;
  name: string;
  tagline: string;
  mode: FieldMode;
  /** Card background behind the field. */
  bg: string;
  ink: string;
  muted: string;
  panel: string;
  /** Logical px between halftone/LED dots. */
  pitch: number;
  /** Field strength on 'full' cards (halftone fades under text). */
  fullStrength: number;
  palettes: Palette[];
  track: Track;
  /** True when the card background is dark (drives chrome contrast). */
  dark: boolean;
  /** Light/dark counterpart, for skins that have one. */
  night?: Omit<Skin, 'id' | 'night' | 'track' | 'mode' | 'pitch'>;
}

export const SKINS: Record<SkinId, Skin> = {
  riso: {
    id: 'riso',
    name: 'Riso',
    tagline: 'Halftone ink on paper',
    mode: 'halftone',
    bg: '#F4F0E6',
    ink: '#101433',
    muted: 'rgba(16,20,51,0.62)',
    panel: 'rgba(16,20,51,0.07)',
    pitch: 6,
    fullStrength: 0.3,
    palettes: [
      { stops: ['#9DB4FF', '#3A5BFF', '#1A2A9C'], accent: '#2F4BFF' },
      { stops: ['#FFB800', '#FF4F7B', '#3A5BFF'], accent: '#FF4F7B' },
      { stops: ['#7FD6F2', '#00A3D9', '#0B3D91'], accent: '#0B6FD9', bg: '#F7FAFC' },
      { stops: ['#FFD27A', '#FFB800', '#E0571F'], accent: '#E0571F' },
      { stops: ['#C9B6FF', '#7B5CFF', '#FF4F7B'], accent: '#6A45FF' },
      { stops: ['#FF9DB8', '#FF4F7B', '#B0123F'], accent: '#E2245A', bg: '#FBF1EE' },
      { stops: ['#A8E6C1', '#2BB673', '#0F5C4A'], accent: '#14895A' },
    ],
    track: TRACKS.riso,
    dark: false,
    night: {
      name: 'Riso Night',
      tagline: 'Luminous halftone on black',
      bg: '#08090C',
      ink: '#EEF2FF',
      muted: 'rgba(238,242,255,0.6)',
      panel: 'rgba(238,242,255,0.1)',
      fullStrength: 0.3,
      dark: true,
      palettes: [
        { stops: ['#1F3FFF', '#47C6FF', '#D9FBFF'], accent: '#47C6FF' },
        { stops: ['#3A5BFF', '#FF4F7B', '#FFB800'], accent: '#FF4F7B' },
        { stops: ['#0B6FD9', '#7FD6F2', '#F2FFFF'], accent: '#7FD6F2', bg: '#05080F' },
        { stops: ['#E0571F', '#FFB800', '#FFF1C2'], accent: '#FFB800' },
        { stops: ['#6A45FF', '#C9B6FF', '#FF9DB8'], accent: '#B49BFF' },
        { stops: ['#B0123F', '#FF4F7B', '#FFD1DD'], accent: '#FF6F93', bg: '#0C0709' },
        { stops: ['#0F5C4A', '#2BB673', '#C8F7DC'], accent: '#3BD68A' },
      ],
    },
  },
  orbit: {
    id: 'orbit',
    name: 'Orbit',
    tagline: 'Light streaks around a glowing core',
    mode: 'orbit',
    bg: '#07080B',
    ink: '#F4F6FF',
    muted: 'rgba(244,246,255,0.6)',
    panel: 'rgba(255,255,255,0.08)',
    pitch: 9,
    fullStrength: 1,
    palettes: [
      { stops: ['#FF3B2F', '#FFE7C2', '#3D6BFF'], accent: '#FF5A3D' },
      { stops: ['#47C6FF', '#D9FBFF', '#1F3FFF'], accent: '#47C6FF' },
      { stops: ['#FF4FA3', '#FFD6F0', '#6B3DFF'], accent: '#FF6FB5' },
      { stops: ['#FFB000', '#FFF3D1', '#FF3B2F'], accent: '#FFB000' },
      { stops: ['#3DFFB2', '#E8FFF6', '#2F7BFF'], accent: '#3DFFB2' },
      { stops: ['#B07CFF', '#F1E6FF', '#FF3B6B'], accent: '#C29BFF' },
    ],
    track: TRACKS.orbit,
    dark: true,
  },
  swiss: {
    id: 'swiss',
    name: 'Swiss',
    tagline: 'Grid, grotesk and a violet glow',
    mode: 'glow',
    bg: '#F6F6F3',
    ink: '#0B0B0F',
    muted: 'rgba(11,11,15,0.58)',
    panel: 'rgba(11,11,15,0.05)',
    pitch: 8,
    fullStrength: 0.55,
    palettes: [
      { stops: ['#C9BEFF', '#5B3DF5', '#140A52'], accent: '#4B2BF0' },
      { stops: ['#B8D0FF', '#2F6BFF', '#071A5C'], accent: '#1F5BFF' },
      { stops: ['#FFC2B5', '#FF3D1F', '#4F0B03'], accent: '#E8300F' },
      { stops: ['#E0C9FF', '#8A3DFF', '#250857'], accent: '#7A2DF5' },
      { stops: ['#B5EBDD', '#0FA38A', '#04352C'], accent: '#0B8F78' },
      { stops: ['#FFD0E8', '#FF3DA8', '#520530'], accent: '#D81B83' },
    ],
    track: TRACKS.swiss,
    dark: false,
    night: {
      name: 'Swiss Night',
      tagline: 'Grid, grotesk and a violet glow, after dark',
      bg: '#050507',
      ink: '#F4F4F6',
      muted: 'rgba(244,244,246,0.6)',
      panel: 'rgba(244,244,246,0.08)',
      fullStrength: 0.55,
      dark: true,
      palettes: [
        { stops: ['#1B0B6B', '#5B3DF5', '#ECE8FF'], accent: '#9B8CFF' },
        { stops: ['#06205E', '#2F6BFF', '#E3EDFF'], accent: '#6E9BFF' },
        { stops: ['#4F0B03', '#FF3D1F', '#FFE6DF'], accent: '#FF6A4F' },
        { stops: ['#2A0A66', '#8A3DFF', '#F3E9FF'], accent: '#B385FF' },
        { stops: ['#04352C', '#0FA38A', '#DDFBF3'], accent: '#3DD9B8' },
        { stops: ['#520530', '#FF3DA8', '#FFE3F2'], accent: '#FF6FC0' },
      ],
    },
  },
  ember: {
    id: 'ember',
    name: 'Ember',
    tagline: 'Misty dusk with a burning horizon',
    mode: 'mist',
    bg: '#0B0F16',
    ink: '#FFFFFF',
    muted: 'rgba(255,255,255,0.66)',
    panel: 'rgba(255,255,255,0.1)',
    pitch: 8,
    fullStrength: 1,
    palettes: [
      { stops: ['#3A4658', '#FF2A1F', '#FF8A5C'], accent: '#FF4433' },
      { stops: ['#2E3F5C', '#2E8BFF', '#9EE7FF'], accent: '#5CB3FF' },
      { stops: ['#3F3355', '#B03DFF', '#FF8AE2'], accent: '#D07BFF' },
      { stops: ['#4A4038', '#FF8A00', '#FFE08A'], accent: '#FFA733' },
      { stops: ['#2D4A4A', '#00D1A0', '#B8FFE9'], accent: '#2FE0B5' },
      { stops: ['#4D3040', '#FF2F7A', '#FFC2D8'], accent: '#FF4F8E' },
    ],
    track: TRACKS.ember,
    dark: true,
  },
};

export const SKIN_IDS: SkinId[] = ['riso', 'orbit', 'swiss', 'ember'];

/** The skin as shown: its night variant when `night` is on and the skin has one. */
export function resolveSkin(id: SkinId, night: boolean): Skin {
  const base = SKINS[id];
  return night && base.night ? { ...base, ...base.night } : base;
}

export function paletteFor(skin: Skin, index: number): Palette {
  return skin.palettes[((index % skin.palettes.length) + skin.palettes.length) % skin.palettes.length]!;
}

/** Where the shader field sits on a card; content fills the rest. */
/** 'foot' is a thin strip at the bottom, for cards with long lists. */
export type FieldRegion = 'top' | 'bottom' | 'foot' | 'full';

/** Mask band (centre y, half height) in 0-1 card units, y down. */
export function regionMask(region: FieldRegion): [number, number] {
  switch (region) {
    case 'top':
      return [0.2, 0.25];
    case 'bottom':
      return [0.82, 0.25];
    case 'foot':
      return [0.97, 0.13];
    default:
      return [0.5, 0.75];
  }
}
