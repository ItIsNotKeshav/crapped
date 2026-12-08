/**
 * Original procedural soundtracks, one per skin. Everything is synthesised with Web Audio at
 * runtime (no audio files, nothing fetched). Patterns are 16 steps (one bar of 16ths).
 */
export interface Track {
  bpm: number;
  /** 0-0.35: how far odd 16ths are pushed late (shuffle feel). */
  swing: number;
  /** MIDI note the chords are relative to. */
  root: number;
  /** One chord per bar, semitones from root. Loops. */
  chords: number[][];
  kick: string;
  snare: string;
  hat: string;
  openHat: string;
  /** x = chord root, o = octave up, f = fifth, . = rest. Played two octaves under `root`. */
  bass: string;
  /** Digit = chord tone index (wraps, one octave up), . = rest. '' = no arp. */
  arp: string;
  padWave: OscillatorType;
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  padCutoff: number;
  arpCutoff: number;
  /** Default card length in bars. */
  barsPerCard: number;
}

export const TRACKS = {
  /** Dusty lo-fi boom-bap with a soft electric-piano pluck. */
  riso: {
    bpm: 88,
    swing: 0.2,
    root: 65, // F4
    chords: [
      [0, 4, 7, 11],
      [-1, 2, 6, 9],
      [-3, 0, 4, 7],
      [-5, -1, 2, 6],
    ],
    kick: 'x......x..x.....',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    openHat: '..............x.',
    bass: 'x......x..f.....',
    arp: '..0...2...1...3.',
    padWave: 'triangle',
    bassWave: 'sine',
    arpWave: 'triangle',
    padCutoff: 1400,
    arpCutoff: 2600,
    barsPerCard: 2,
  },
  /** Deep house: four on the floor, offbeat hats, rolling saw arp. */
  orbit: {
    bpm: 122,
    swing: 0.04,
    root: 62, // D4
    chords: [
      [0, 3, 7, 10],
      [-4, 0, 3, 7],
      [3, 7, 10, 14],
      [-2, 2, 5, 9],
    ],
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: 'x.x.x.x.x.x.x.x.',
    openHat: '..x...x...x...x.',
    bass: '..x...x...x..xo.',
    arp: '0.1.2.3.2.1.3.2.',
    padWave: 'sawtooth',
    bassWave: 'sawtooth',
    arpWave: 'sawtooth',
    padCutoff: 900,
    arpCutoff: 1800,
    barsPerCard: 3,
  },
  /** Clean, precise minimal house: four-on-the-floor, sine bass, square-wave clicks, maj7 colours. */
  swiss: {
    bpm: 116,
    swing: 0,
    root: 60, // C4
    chords: [
      [0, 4, 7, 11],
      [-3, 0, 4, 7],
      [5, 9, 12, 16],
      [2, 5, 9, 12],
    ],
    kick: 'x...x...x...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    openHat: '',
    bass: 'x..x..x...x..x..',
    arp: '0.1.2.3.2.1.0...',
    padWave: 'triangle',
    bassWave: 'sine',
    arpWave: 'square',
    padCutoff: 1400,
    arpCutoff: 2600,
    barsPerCard: 2,
  },
  /** Slow cinematic pulse: half-time drums, low pad swells, a glassy sine arp. */
  ember: {
    bpm: 96,
    swing: 0,
    root: 57, // A3
    chords: [
      [0, 3, 7, 12],
      [-4, 0, 3, 8],
      [3, 7, 10, 15],
      [-2, 2, 5, 10],
    ],
    kick: 'x.....x.x.......',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    openHat: '',
    bass: 'x.x.x.x.x.x.x.x.',
    arp: '0..1..2..3..2..1',
    padWave: 'sawtooth',
    bassWave: 'triangle',
    arpWave: 'sine',
    padCutoff: 1100,
    arpCutoff: 5000,
    barsPerCard: 2,
  },
} satisfies Record<string, Track>;
