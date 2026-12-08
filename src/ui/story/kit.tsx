/**
 * Building blocks shared by every card. Colours come from CSS variables set on the frame
 * (--ink, --muted, --accent, --panel); type treatment comes from [data-skin] rules in index.css.
 * Entrance motion is timed in beats so text lands with the music.
 */
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { motion, type TargetAndTransition } from 'framer-motion';
import type { SfxKind } from '../audio/music';
import type { FieldRegion, SkinId } from '../skins';
import { formatNumber } from '../format';

export interface CardEnv {
  still: boolean;
  beat: number;
  skin: SkinId;
  region: FieldRegion;
  index: number;
  total: number;
  /** Pause the story while the user is touching an interactive element. */
  interact: (active: boolean) => void;
  /** Play a card sound effect (no-op for still renders / no audio). */
  sfx: (kind: SfxKind, i?: number) => void;
}

export const CardEnvContext = createContext<CardEnv>({
  still: true,
  beat: 0.5,
  skin: 'riso',
  region: 'full',
  index: 0,
  total: 1,
  interact: () => undefined,
  sfx: () => undefined,
});

export const useCardEnv = () => useContext(CardEnvContext);

/** Plays a sound effect once, `at` half-beats after the card lands (live cards only). */
export function useSfxAt(kind: SfxKind | null, i: number, at: number, extraSeconds = 0) {
  const env = useCardEnv();
  useEffect(() => {
    if (env.still || !kind) return;
    const id = setTimeout(() => env.sfx(kind, i), ((at * env.beat) / 2 + extraSeconds) * 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/**
 * Pointer handlers for interactive bits inside a card: they keep taps from navigating the story
 * and pause it while a finger is down, so playing with a card never skips it.
 */
export function useInteract() {
  const { interact } = useCardEnv();
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return {
    onPointerDown: (e: React.PointerEvent) => {
      stop(e);
      interact(true);
      // resume however the gesture ends, even if the release lands outside this element
      // (capture phase: the element's own stopPropagation would otherwise hide it from window)
      const end = () => {
        window.removeEventListener('pointerup', end, true);
        window.removeEventListener('pointercancel', end, true);
        interact(false);
      };
      window.addEventListener('pointerup', end, true);
      window.addEventListener('pointercancel', end, true);
    },
    onPointerUp: stop,
    onClick: stop,
  };
}

/** Lays content out in the part of the card the field leaves free. */
export function Shell({ kicker, children, footer }: { kicker: string; children: ReactNode; footer?: ReactNode }) {
  const env = useCardEnv();
  const justify = env.region === 'top' ? 'justify-end' : env.region === 'full' ? 'justify-center' : 'justify-start';
  const pad = env.region === 'top' ? 'pt-[44%]' : env.region === 'bottom' ? 'pb-[40%]' : env.region === 'foot' ? 'pb-[14%]' : '';
  return (
    <div className="absolute inset-0 flex flex-col px-7 pt-[70px] pb-9">
      <div className="mono flex items-center justify-between text-[10px] tracking-[0.14em] uppercase" style={{ color: 'var(--muted)' }}>
        <span className="truncate pr-3">{kicker}</span>
        <span className="tabular-nums">
          {String(env.index + 1).padStart(2, '0')}
          <span style={{ opacity: 0.5 }}>/{String(env.total).padStart(2, '0')}</span>
        </span>
      </div>
      <div className={`flex min-h-0 flex-1 flex-col gap-3 ${justify} ${pad}`}>{children}</div>
      {footer ? <div className="mt-3">{footer}</div> : null}
    </div>
  );
}

/** Per-skin entrance for content inside a card: [from, to]. */
const RISE: Record<SkinId, [TargetAndTransition, TargetAndTransition]> = {
  riso: [{ opacity: 0, y: 18 }, { opacity: 1, y: 0 }],
  orbit: [{ opacity: 0, scale: 0.94, filter: 'blur(8px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)' }],
  swiss: [{ opacity: 0, x: -14, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' }],
  ember: [{ opacity: 0, y: 28, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }],
};

/** Staggered entrance; `at` is in half-beats after the card lands. */
export function Rise({ at = 0, children, className, style }: { at?: number; children: ReactNode; className?: string; style?: CSSProperties }) {
  const env = useCardEnv();
  if (env.still) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }
  const delay = (at * env.beat) / 2;
  const [from, to] = RISE[env.skin];
  return (
    <motion.div
      className={className}
      style={style}
      initial={from}
      animate={to}
      transition={{ delay, duration: env.beat * 0.9, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Number that counts up over two beats, starting at `at` half-beats. */
export function CountUp({ value, at = 0, format = formatNumber }: { value: number; at?: number; format?: (n: number) => string }) {
  const env = useCardEnv();
  const [shown, setShown] = useState(env.still ? value : 0);
  const raf = useRef(0);
  useEffect(() => {
    if (env.still) {
      setShown(value);
      return;
    }
    const start = performance.now() + ((at * env.beat) / 2) * 1000;
    const dur = env.beat * 2 * 1000;
    let lastTick = 0;
    let ticks = 0;
    let done = false;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / dur));
      const eased = 1 - (1 - k) ** 4;
      setShown(k >= 1 ? value : Math.round(value * eased));
      // slot-machine ticks while counting, spacing out as it slows down
      if (k > 0 && k < 1 && now - lastTick > 45 + 120 * k) {
        lastTick = now;
        env.sfx('tick', ticks++);
      }
      if (k >= 1 && !done) {
        done = true;
        env.sfx('blip', 4);
      }
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [value, at, env.still, env.beat]);
  return <span className="tabular-nums">{format(shown)}</span>;
}

export function Display({ children, size = 64, className = '', style }: { children: ReactNode; size?: number; className?: string; style?: CSSProperties }) {
  return (
    <div className={`display ${className}`} style={{ fontSize: size, ...style }}>
      {children}
    </div>
  );
}

export function Label({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mono text-[10px] tracking-[0.14em] uppercase ${className}`} style={{ color: 'var(--muted)' }}>
      {children}
    </div>
  );
}

export function Body({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`body text-[15px] leading-snug ${className}`}>{children}</p>;
}

/** Key/value row with a hairline, like a spec sheet. */
export function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t py-2" style={{ borderColor: 'var(--line)' }}>
      <span className="mono text-[10px] tracking-[0.14em] uppercase" style={{ color: 'var(--muted)' }}>
        {k}
      </span>
      <span className="body text-right text-[15px] font-semibold">{v}</span>
    </div>
  );
}

/** Marks the viewer's own row in group lists. */
export function YouTag() {
  return (
    <span className="mono ml-1.5 inline-block rounded-full px-1.5 py-[3px] align-middle text-[8px] leading-none tracking-[0.12em] uppercase" style={{ background: 'var(--accent)', color: 'var(--bg)' }}>
      You
    </span>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="chip mono inline-flex items-center rounded-full px-2.5 py-1 text-[10px] tracking-[0.1em] uppercase">
      {children}
    </span>
  );
}

/** Horizontal bar, width animated to `pct` (0-1). */
export function Bar({ pct, at = 0, highlight = false, note }: { pct: number; at?: number; highlight?: boolean; note?: number }) {
  const env = useCardEnv();
  useSfxAt(note === undefined ? null : 'blip', note ?? 0, at);
  const w = `${Math.max(2, Math.min(100, pct * 100))}%`;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: 'var(--panel)' }}>
      {env.still ? (
        <div className="h-full rounded-full" style={{ width: w, background: highlight ? 'var(--accent)' : 'var(--ink)' }} />
      ) : (
        <motion.div
          className="h-full rounded-full"
          style={{ background: highlight ? 'var(--accent)' : 'var(--ink)' }}
          initial={{ width: '0%' }}
          animate={{ width: w }}
          transition={{ delay: (at * env.beat) / 2, duration: env.beat * 2, ease: [0.2, 0.8, 0.2, 1] }}
        />
      )}
    </div>
  );
}

/**
 * Column chart (24 hours, 12 months...), peak in accent. Scrub it with a finger or the mouse:
 * `describe(i)` gives the readout for the column under the pointer.
 */
export function Columns({
  values,
  labels,
  at = 0,
  height = 64,
  describe,
}: {
  values: number[];
  labels?: string[];
  at?: number;
  height?: number;
  describe?: (i: number) => string;
}) {
  const env = useCardEnv();
  const handlers = useInteract();
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...values);
  const peak = values.indexOf(Math.max(...values));
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.max(0, Math.min(values.length - 1, Math.floor(((e.clientX - r.left) / r.width) * values.length)));
    setActive((prev) => {
      if (prev !== i) env.sfx('tick', Math.round((values[i]! / max) * 24));
      return i;
    });
  };
  const scrub = describe && !env.still;
  return (
    <div>
      {scrub ? (
        <div className="mono mb-2 h-4 text-[10px] tracking-[0.12em] uppercase" style={{ color: active === null ? 'var(--muted)' : 'var(--ink)' }}>
          {active === null ? 'Drag across the chart ↔' : describe(active)}
        </div>
      ) : null}
      <div
        className={`flex items-end gap-[3px] ${scrub ? 'cursor-ew-resize touch-none' : ''}`}
        style={{ height }}
        {...(scrub
          ? {
              ...handlers,
              onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
                handlers.onPointerDown(e);
                e.currentTarget.setPointerCapture(e.pointerId);
                pick(e);
              },
              onPointerMove: pick,
              onPointerLeave: () => setActive(null),
            }
          : {})}
      >
        {values.map((v, i) => {
          const h = `${Math.max(3, (v / max) * 100)}%`;
          const hi = active === null ? i === peak : i === active;
          const bg = hi ? 'var(--accent)' : 'var(--ink)';
          const op = hi ? 1 : 0.28 + 0.5 * (v / max);
          return env.still ? (
            <div key={i} className="flex-1 rounded-[2px]" style={{ height: h, background: bg, opacity: op }} />
          ) : (
            <motion.div
              key={i}
              className="flex-1 rounded-[2px]"
              style={{ background: bg, opacity: op }}
              initial={{ height: '0%' }}
              animate={{ height: h }}
              transition={{ delay: (at * env.beat) / 2 + i * 0.015, duration: env.beat * 1.5, ease: [0.2, 0.8, 0.2, 1] }}
            />
          );
        })}
      </div>
      {labels ? (
        <div className="mono mt-1.5 flex justify-between text-[9px] tracking-[0.1em] uppercase" style={{ color: 'var(--muted)' }}>
          {labels.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ motion pieces */

/** Big headline that slams in on the beat (title reveal): overshoot, settle, a little shake. */
export function Slam({ children, at = 0 }: { children: ReactNode; at?: number }) {
  const env = useCardEnv();
  if (env.still) return <>{children}</>;
  const delay = (at * env.beat) / 2;
  return (
    <motion.div
      initial={{ scale: 2.4, opacity: 0, rotate: -6, filter: 'blur(12px)' }}
      animate={{ scale: [2.4, 0.94, 1], opacity: 1, rotate: [-6, 1.5, 0], x: [0, -6, 5, -3, 0], filter: 'blur(0px)' }}
      transition={{ delay, duration: env.beat * 1.6, times: [0, 0.55, 1], ease: 'easeOut' }}
      style={{ transformOrigin: 'left center' }}
    >
      {children}
    </motion.div>
  );
}

/** Words that land one per half-beat (drumroll card). */
export function BeatWords({ text, at = 0, size = 56 }: { text: string; at?: number; size?: number }) {
  const env = useCardEnv();
  const words = text.split(' ');
  useEffect(() => {
    if (env.still) return;
    const ids = words.map((_, i) => setTimeout(() => env.sfx('blip', i), (((at + i) * env.beat) / 2) * 1000));
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="display" style={{ fontSize: size }}>
      {words.map((w, i) =>
        env.still ? (
          <span key={i}>{w} </span>
        ) : (
          <motion.span
            key={i}
            className="inline-block"
            initial={{ opacity: 0, y: 24, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: ((at + i) * env.beat) / 2, type: 'spring', stiffness: 520, damping: 22 }}
          >
            {w}&nbsp;
          </motion.span>
        ),
      )}
    </div>
  );
}

/** Emoji that springs in and bursts when tapped. */
export function PopEmoji({ emoji, size, at = 0, caption }: { emoji: string; size: number; at?: number; caption?: string }) {
  const env = useCardEnv();
  const handlers = useInteract();
  const [bursts, setBursts] = useState<number[]>([]);
  useSfxAt('blip', 2 + at, at);
  const fire = () => {
    env.sfx('pop');
    setBursts((b) => [...b.slice(-4), Date.now()]);
  };
  return (
    <div className="relative flex flex-col items-center">
      <motion.button
        type="button"
        className="emoji relative cursor-pointer select-none"
        style={{ fontSize: size }}
        {...handlers}
        onClick={(e) => {
          handlers.onClick(e);
          fire();
        }}
        initial={env.still ? false : { scale: 0, rotate: -30 }}
        animate={{ scale: 1, rotate: 0 }}
        whileTap={{ scale: 1.35, rotate: 12 }}
        transition={{ delay: env.still ? 0 : (at * env.beat) / 2, type: 'spring', stiffness: 420, damping: 14 }}
        aria-label={`Burst ${emoji}`}
      >
        {emoji}
        {bursts.map((id) =>
          [0, 1, 2, 3, 4, 5].map((k) => {
            const a = (k / 6) * Math.PI * 2 + (id % 7);
            return (
              <motion.span
                key={`${id}-${k}`}
                className="pointer-events-none absolute top-1/2 left-1/2"
                style={{ fontSize: size * 0.35 }}
                initial={{ x: '-50%', y: '-50%', opacity: 1, scale: 0.6 }}
                animate={{ x: `calc(-50% + ${Math.cos(a) * size * 0.9}px)`, y: `calc(-50% + ${Math.sin(a) * size * 0.9}px)`, opacity: 0, scale: 1 }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              >
                {emoji}
              </motion.span>
            );
          }),
        )}
      </motion.button>
      {caption ? (
        <span className="mono text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
          {caption}
        </span>
      ) : null}
    </div>
  );
}

/** Tilts its content in 3D toward the pointer. */
export function Tilt({ children, max = 10 }: { children: ReactNode; max?: number }) {
  const env = useCardEnv();
  const ref = useRef<HTMLDivElement>(null);
  const [rot, setRot] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (env.still) return;
    const onMove = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(200, r.width);
      const dy = (e.clientY - (r.top + r.height / 2)) / Math.max(200, r.height * 2);
      setRot({ x: Math.max(-1, Math.min(1, -dy)) * max, y: Math.max(-1, Math.min(1, dx)) * max });
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [env.still, max]);
  return (
    <div style={{ perspective: 700 }}>
      <motion.div ref={ref} animate={{ rotateX: rot.x, rotateY: rot.y }} transition={{ type: 'spring', stiffness: 120, damping: 14 }} style={{ transformStyle: 'preserve-3d' }}>
        {children}
      </motion.div>
    </div>
  );
}

/** A record that spins once per bar of the soundtrack; drag it to scratch. */
export function Vinyl({ label, size = 150 }: { label: string; size?: number }) {
  const env = useCardEnv();
  const handlers = useInteract();
  const ref = useRef<HTMLDivElement>(null);
  const angle = useRef(0);
  const drag = useRef<{ a: number } | null>(null);
  const lastScratch = useRef(0);
  useEffect(() => {
    if (env.still) return;
    let raf = 0;
    let last = performance.now();
    const perBar = 360 / (env.beat * 4);
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (!drag.current) angle.current += perBar * dt;
      if (ref.current) ref.current.style.transform = `rotate(${angle.current}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [env.still, env.beat]);
  const pointerAngle = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
  };
  return (
    <div
      className="relative shrink-0 cursor-grab touch-none rounded-full active:cursor-grabbing"
      style={{ width: size, height: size }}
      {...handlers}
      onPointerDown={(e) => {
        handlers.onPointerDown(e);
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { a: pointerAngle(e) };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const a = pointerAngle(e);
        const delta = a - drag.current.a;
        angle.current += delta;
        drag.current.a = a;
        const now = performance.now();
        if (Math.abs(delta) > 2 && now - lastScratch.current > 80) {
          lastScratch.current = now;
          env.sfx('scratch', delta > 0 ? 1 : 0);
        }
      }}
      onPointerUp={(e) => {
        handlers.onPointerUp(e);
        drag.current = null;
      }}
    >
      <div
        ref={ref}
        className="absolute inset-0 rounded-full"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, var(--accent) 0 18%, #0d0d10 18.5% 20%, #17171c 20.5%), repeating-radial-gradient(circle at 50% 50%, rgba(255,255,255,0.07) 0 1px, transparent 1px 4px)',
          backgroundBlendMode: 'screen',
          boxShadow: '0 18px 40px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.08)',
        }}
      >
        <div className="absolute inset-0 rounded-full" style={{ background: 'conic-gradient(from 30deg, transparent 0 12%, rgba(255,255,255,0.16) 16%, transparent 22% 62%, rgba(255,255,255,0.1) 66%, transparent 72%)' }} />
        <div className="display absolute inset-0 grid place-items-center text-[22px]" style={{ color: '#0d0d10' }}>
          {label}
        </div>
      </div>
      <div className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0d0d10]" />
    </div>
  );
}

/** One dot per streak day (capped), lighting up in sequence. */
export function StreakDots({ days, at = 0 }: { days: number; at?: number }) {
  const env = useCardEnv();
  const n = Math.min(days, 42);
  useEffect(() => {
    if (env.still) return;
    const gap = Math.min(0.06, (env.beat * 3) / Math.max(1, n));
    const every = Math.max(1, Math.ceil(n / 16));
    const ids: ReturnType<typeof setTimeout>[] = [];
    for (let i = 0; i < n; i += every) ids.push(setTimeout(() => env.sfx('blip', Math.floor(i / every)), ((at * env.beat) / 2 + i * gap) * 1000));
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="flex flex-wrap gap-[5px]">
      {Array.from({ length: n }, (_, i) =>
        env.still ? (
          <span key={i} className="h-[10px] w-[10px] rounded-full" style={{ background: 'var(--accent)' }} />
        ) : (
          <motion.span
            key={i}
            className="h-[10px] w-[10px] rounded-full"
            style={{ background: 'var(--accent)' }}
            initial={{ scale: 0, opacity: 0.2 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: (at * env.beat) / 2 + i * Math.min(0.06, (env.beat * 3) / n), type: 'spring', stiffness: 600, damping: 18 }}
          />
        ),
      )}
      {days > n ? (
        <span className="mono self-center text-[10px]" style={{ color: 'var(--muted)' }}>
          +{days - n}
        </span>
      ) : null}
    </div>
  );
}

/** Two names that fly in from the sides and snap together (Text Twin, top duo). */
export function Collide({ a, b, at = 0, size = 44 }: { a: string; b: string; at?: number; size?: number }) {
  const env = useCardEnv();
  useSfxAt('clap', 0, at, env.beat * 1.2 * 0.7);
  const pill = (t: string, accent: boolean) => (
    <span
      className="display rounded-full px-4 py-2"
      style={{ fontSize: size, background: accent ? 'var(--accent)' : 'var(--ink)', color: 'var(--bg)', lineHeight: 1 }}
    >
      {t}
    </span>
  );
  if (env.still) {
    return (
      <div className="flex flex-wrap items-center gap-1">
        {pill(a, false)}
        {pill(b, true)}
      </div>
    );
  }
  const d = (at * env.beat) / 2;
  return (
    <div className="flex flex-wrap items-center gap-1">
      <motion.div initial={{ x: -260, rotate: -8 }} animate={{ x: [-260, 6, 0], rotate: [-8, 2, 0] }} transition={{ delay: d, duration: env.beat * 1.2, times: [0, 0.7, 1] }}>
        {pill(a, false)}
      </motion.div>
      <motion.div initial={{ x: 260, rotate: 8 }} animate={{ x: [260, -6, 0], rotate: [8, -2, 0] }} transition={{ delay: d, duration: env.beat * 1.2, times: [0, 0.7, 1] }}>
        {pill(b, true)}
      </motion.div>
    </div>
  );
}
