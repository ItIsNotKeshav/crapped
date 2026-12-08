/**
 * Procedural music engine + the story's single clock.
 *
 * The story is timed by music: a card lasts N bars, so card changes land on bar lines. When
 * Web Audio is available the clock IS the AudioContext clock (suspend = pause, so progress
 * bars, count-ups and the beat can never drift apart). Without Web Audio the same API runs on
 * performance.now(). Mute only silences the master gain; the clock keeps running.
 *
 * Must be started from a user gesture (iOS Safari only unlocks audio inside one).
 */
import type { Track } from './tracks';

/** 0 intro (pad + hats), 1 groove (+kick, bass), 2 full (+snare, arp), 3 build (riser, no kick). */
export type Energy = 0 | 1 | 2 | 3;

/** Card sound effects. Pitched ones (blip) use the current chord, so they stay in key. */
export type SfxKind = 'tick' | 'blip' | 'pop' | 'thud' | 'clap' | 'scratch';

const LOOKAHEAD_S = 0.12;
const TICK_MS = 25;

const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const on = (pattern: string, step: number) => pattern.charAt(step) === 'x';

type Ctor = typeof AudioContext;
function audioCtor(): Ctor | null {
  const w = globalThis as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export class Music {
  readonly track: Track;
  readonly beat: number; // seconds per beat
  readonly bar: number; // seconds per bar

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  private origin = 0;
  private energy: Energy = 0;
  /** Planned card boundaries (musical seconds), applied by the scheduler on the exact step. */
  private plans: { at: number; energy: Energy; fx?: 'whoosh' | 'impact' }[] = [];
  private muted = false;
  private paused = false;
  // performance.now() fallback clock
  private perfOrigin = 0;
  private perfPausedAt = 0;

  constructor(track: Track) {
    this.track = track;
    this.beat = 60 / track.bpm;
    this.bar = this.beat * 4;
  }

  get hasAudio(): boolean {
    return this.ctx !== null;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  /** Call from a tap/click handler. */
  start(muted = false): void {
    this.muted = muted;
    const Ctx = audioCtor();
    if (Ctx) {
      try {
        const ctx = new Ctx({ latencyHint: 'interactive' });
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;
        const master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.8;
        const bus = ctx.createGain();
        bus.gain.value = 0.55;
        bus.connect(comp).connect(master).connect(ctx.destination);
        this.ctx = ctx;
        this.master = master;
        this.bus = bus;
        this.noise = makeNoise(ctx);
        void ctx.resume();
        this.origin = ctx.currentTime + 0.08;
        this.nextTime = this.origin;
        this.timer = setInterval(() => this.tick(), TICK_MS);
        // Autoplay-gated or interrupted contexts never advance their clock: fall back to
        // performance.now() so the story still plays (silently).
        setTimeout(() => {
          if (this.ctx === ctx && ctx.state !== 'running' && !this.paused) this.dropAudio();
        }, 500);
        return;
      } catch {
        this.ctx = null;
      }
    }
    this.perfOrigin = performance.now() / 1000;
  }

  /** Musical time in seconds since start (frozen while paused). */
  now(): number {
    if (this.ctx) return Math.max(0, this.ctx.currentTime - this.origin);
    const t = this.paused ? this.perfPausedAt : performance.now() / 1000;
    return Math.max(0, t - this.perfOrigin);
  }

  /** 1 right on a beat, decaying to 0 before the next one (scaled down when there is no kick). */
  pulse(): number {
    const t = this.now();
    const phase = (t % this.beat) / this.beat;
    const amt = this.energy === 0 ? 0.35 : this.energy === 3 ? 0.6 : 1;
    return Math.exp(-phase * 5) * amt;
  }

  /** Next beat boundary at or after `t`. */
  nextBeat(t: number): number {
    return Math.ceil(t / this.beat - 1e-6) * this.beat;
  }

  /** Earliest beat the scheduler has not queued yet, so a plan placed there lands exactly on it. */
  nextCue(): number {
    const queued = this.ctx ? Math.max(this.now(), this.nextTime - this.origin) : this.now();
    return this.nextBeat(queued);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  pause(): void {
    if (this.paused) return;
    this.paused = true;
    if (this.ctx) void this.ctx.suspend();
    else this.perfPausedAt = performance.now() / 1000;
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    if (this.ctx) void this.ctx.resume();
    else this.perfOrigin += performance.now() / 1000 - this.perfPausedAt;
  }

  private dropAudio(): void {
    const ctx = this.ctx;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.ctx = null;
    this.perfOrigin = performance.now() / 1000;
    void ctx?.close().catch(() => undefined);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) {
      try {
        this.master?.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
        setTimeout(() => void ctx.close().catch(() => undefined), 400);
      } catch {
        void ctx.close().catch(() => undefined);
      }
    }
  }

  /**
   * Plan a card boundary: at musical time `at` the soundtrack switches to `energy` and plays
   * `fx`. Applied by the scheduler on that exact 16th, so the new card's downbeat already has
   * its own layers. `clear` drops boundaries planned for later (after a tap).
   */
  plan(at: number, energy: Energy, fx?: 'whoosh' | 'impact', clear = false): void {
    if (clear) this.plans = [];
    this.plans.push({ at, energy, fx });
    this.plans.sort((a, b) => a.at - b.at);
    if (!this.ctx) this.energy = energy;
  }

  /** One-shot effects, played now. */
  fx(kind: 'whoosh' | 'impact'): void {
    const ctx = this.ctx;
    if (!ctx || this.paused) return;
    const t = ctx.currentTime + 0.01;
    if (kind === 'whoosh') this.sweep(t, 0.35, 600, 5000, 0.12);
    else {
      this.sweep(t, 1.6, 9000, 1200, 0.22);
      this.kick(t, 1.4, 0.9);
    }
  }

  /** UI/card sound effect, played now. `i` = pitch step (tick) or chord-tone index (blip). */
  sfx(kind: SfxKind, i = 0): void {
    const ctx = this.ctx;
    if (!ctx || this.paused || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.005;
    switch (kind) {
      case 'tick':
        this.tone(t, 'square', 900 + Math.min(i, 30) * 55, 0.025, 0.025);
        return;
      case 'blip':
        this.pluckAt(t, this.chordTone(i) + 12, 0.08);
        return;
      case 'pop': {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(500, t);
        o.frequency.exponentialRampToValueAtTime(1500, t + 0.06);
        o.connect(this.env(t, 0.18, 0.003, 0.09));
        o.start(t);
        o.stop(t + 0.12);
        this.pluckAt(t + 0.03, this.chordTone(4 + Math.floor(Math.random() * 3)) + 12, 0.05);
        return;
      }
      case 'thud':
        this.kick(t, 0.6, 0.9);
        this.sweep(t, 0.25, 2500, 300, 0.08);
        return;
      case 'clap':
        this.snare(t, 0.3);
        this.snare(t + 0.014, 0.22);
        this.snare(t + 0.03, 0.16);
        return;
      case 'scratch':
        this.sweep(t, 0.09, i % 2 ? 2400 : 700, i % 2 ? 700 : 2400, 0.14);
        return;
    }
  }

  /** MIDI note of chord tone `i` of the bar now playing (wraps up in octaves). */
  private chordTone(i: number): number {
    const tr = this.track;
    const chord = tr.chords[Math.floor(Math.max(0, this.step - 1) / 16) % tr.chords.length]!;
    const k = ((i % chord.length) + chord.length) % chord.length;
    return tr.root + chord[k]! + 12 * Math.floor(i / chord.length);
  }

  private tone(t: number, type: OscillatorType, hz: number, dur: number, amp: number): void {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.connect(this.env(t, amp, 0.002, dur));
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  /* ------------------------------------------------------------ scheduler */

  private tick(): void {
    const ctx = this.ctx;
    if (!ctx || this.paused) return;
    const sixteenth = this.beat / 4;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD_S) {
      const s = this.step % 16;
      const swing = s % 2 === 1 ? this.track.swing * sixteenth : 0;
      this.playStep(this.step, this.nextTime + swing);
      this.nextTime += sixteenth;
      this.step++;
    }
  }

  private playStep(globalStep: number, t: number): void {
    const tr = this.track;
    const mt = globalStep * (this.beat / 4);
    while (this.plans.length && this.plans[0]!.at <= mt + 1e-4) {
      const p = this.plans.shift()!;
      this.energy = p.energy;
      if (p.fx === 'impact') {
        this.sweep(t, 1.6, 9000, 1200, 0.22);
        this.kick(t, 1.4, 0.9);
      } else if (p.fx === 'whoosh') {
        this.sweep(t, 0.35, 600, 5000, 0.12);
      }
    }
    const s = globalStep % 16;
    const barIndex = Math.floor(globalStep / 16);
    const chord = tr.chords[barIndex % tr.chords.length]!;
    const e = this.energy;
    const sixteenth = this.beat / 4;

    if (s === 0) this.pad(t, chord, this.bar * 1.02, e === 0 ? 0.09 : 0.07);
    if (on(tr.hat, s)) this.hat(t, false, e === 0 ? 0.035 : 0.06);
    if (e >= 1 && on(tr.openHat, s)) this.hat(t, true, 0.05);

    if (e === 1 || e === 2) {
      if (on(tr.kick, s)) this.kick(t, 0.4, 1);
      const b = tr.bass.charAt(s);
      if (b !== '.' && b !== '') {
        const base = tr.root - 24 + chord[0]!;
        const note = b === 'o' ? base + 12 : b === 'f' ? base + 7 : base;
        this.bass(t, note, sixteenth * 1.8);
      }
    }
    if (e === 2) {
      if (on(tr.snare, s)) this.snare(t, 0.3);
      const a = tr.arp.charAt(s);
      if (a >= '0' && a <= '9') {
        const i = Number(a);
        const note = tr.root + 12 + chord[i % chord.length]! + (i >= chord.length ? 12 : 0);
        this.pluck(t, note);
      }
    }
    if (e === 3) {
      // build: snare roll that tightens through the bar + riser at bar start
      if (s === 0) this.sweep(t, this.bar, 300, 7000, 0.14);
      const roll = s < 8 ? s % 4 === 0 : s < 12 ? s % 2 === 0 : true;
      if (roll) this.snare(t, 0.08 + (s / 16) * 0.2);
    }
  }

  /* ------------------------------------------------------------ voices */

  private env(t: number, peak: number, attack: number, decay: number): GainNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.bus!);
    return g;
  }

  private kick(t: number, decay: number, amp: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    o.connect(this.env(t, 0.95 * amp, 0.003, decay));
    o.start(t);
    o.stop(t + decay + 0.05);
  }

  private noiseSrc(t: number, dur: number): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
    return src;
  }

  private snare(t: number, amp: number): void {
    const ctx = this.ctx!;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 0.7;
    this.noiseSrc(t, 0.2).connect(bp).connect(this.env(t, amp, 0.002, 0.17));
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    o.connect(this.env(t, amp * 0.6, 0.002, 0.08));
    o.start(t);
    o.stop(t + 0.12);
  }

  private hat(t: number, open: boolean, amp: number): void {
    const ctx = this.ctx!;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const d = open ? 0.22 : 0.04;
    this.noiseSrc(t, d).connect(hp).connect(this.env(t, amp, 0.002, d));
  }

  private bass(t: number, note: number, dur: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = this.track.bassWave;
    o.frequency.value = midiHz(note);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + dur);
    o.connect(lp).connect(this.env(t, 0.32, 0.008, dur));
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private pad(t: number, chord: number[], dur: number, amp: number): void {
    const ctx = this.ctx!;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = this.track.padCutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + Math.min(0.6, dur * 0.3));
    g.gain.setValueAtTime(amp, t + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g).connect(this.bus!);
    for (const n of chord) {
      for (const detune of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = this.track.padWave;
        o.frequency.value = midiHz(this.track.root - 12 + n);
        o.detune.value = detune;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    }
  }

  private pluck(t: number, note: number): void {
    this.pluckAt(t, note, 0.09);
  }

  private pluckAt(t: number, note: number, amp: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = this.track.arpWave;
    o.frequency.value = midiHz(note);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(this.track.arpCutoff, t);
    lp.frequency.exponentialRampToValueAtTime(400, t + 0.3);
    o.connect(lp).connect(this.env(t, amp, 0.004, 0.32));
    o.start(t);
    o.stop(t + 0.4);
  }

  private sweep(t: number, dur: number, from: number, to: number, amp: number): void {
    const ctx = this.ctx!;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(from, t);
    bp.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    const rising = to > from;
    g.gain.setValueAtTime(rising ? 0.0001 : amp, t);
    g.gain.exponentialRampToValueAtTime(rising ? amp : 0.0001, t + dur * (rising ? 0.95 : 1));
    if (rising) g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    this.noiseSrc(t, dur).connect(bp).connect(g).connect(this.bus!);
  }
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
