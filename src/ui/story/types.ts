/**
 * Story card contracts. Every card is a component `(props: CardProps) => JSX` rendered inside
 * a fixed logical 360x640 CardFrame. `still` renders the final state (no animation, count-ups at
 * their end value, no interactive chrome) so a card can be exported as an image.
 */
import type { ComponentType } from 'react';
import type { ChatMeta } from '../../app/protocol';
import type { AiResults, MemberStats, RoastLevel, TitlesFile, VibesFile, WrappedStats } from '../../types';

export type AiPhase =
  /** Waiting for the user to allow the model download (slow / data-saver connection). */
  | 'waiting'
  | 'downloading'
  | 'running'
  | 'done'
  | 'skipped'
  | 'failed';

export interface StoryAi {
  /** Best results so far: instant rules results first, model results once they arrive. null = not ready yet. */
  results: AiResults | null;
  phase: AiPhase;
  /** 0-1 while downloading/running. */
  progress: number;
}

export interface StoryCtx {
  kind: 'member' | 'group';
  meta: ChatMeta;
  stats: WrappedStats;
  /** The member whose story this is (null for the group story). */
  member: MemberStats | null;
  ai: StoryAi;
  titles: TitlesFile;
  vibes: VibesFile;
  roastLevel: RoastLevel;
  /** User toggle: allow a short snippet of real message text on the intro card. Default false. */
  showText: boolean;
}

export interface CardProps {
  ctx: StoryCtx;
  /** Render the final, static state (for image export). */
  still: boolean;
}

export interface CardTheme {
  /** CSS background (solid colour or gradient). */
  bg: string;
  /** Main text colour. */
  fg: string;
  /** Highlight colour (numbers, bars). */
  accent: string;
  /** Secondary text colour. */
  muted: string;
  /** Surface colour for chips/panels on top of bg. */
  panel: string;
}

export interface CardSpec {
  /** Stable within a story (e.g. 'volume', 'g-awards-2'). */
  id: string;
  /** Short human label ("Activity"). */
  label: string;
  theme: CardTheme;
  Component: ComponentType<CardProps>;
  /** True for cards that show AI results (vibe, twin, song). */
  ai?: boolean;
}
