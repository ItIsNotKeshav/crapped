import { pickTitleDef, renderRoast } from '../../../stats';
import type { TitleDef, VibeDef, VibeId, VibeMix } from '../../../types';
import { VIBE_IDS } from '../../../types';
import { Body, Display, Label, Rise } from '../kit';
import type { StoryCtx } from '../types';

export function groupName(ctx: StoryCtx): string {
  // a DM export is named after the other person, not the chat
  if (ctx.stats.members.length === 2) return 'the chat';
  return ctx.meta.title?.trim() || 'the group';
}

export interface TitleInfo {
  def: TitleDef | undefined;
  roast: string;
}

export function titleFor(ctx: StoryCtx, memberId: string): TitleInfo {
  const a = ctx.stats.titles[memberId];
  if (!a) return { def: undefined, roast: '' };
  const def = pickTitleDef(ctx.titles, a.titleId);
  if (!def) return { def: undefined, roast: '' };
  const vars = { ...a.vars, group: a.vars.group ?? groupName(ctx) };
  return { def, roast: renderRoast(def, { ...a, vars }, ctx.roastLevel) };
}

export interface VibeShare {
  id: VibeId;
  pct: number;
  def: VibeDef | undefined;
}

export function sortedVibes(ctx: StoryCtx, mix: VibeMix): VibeShare[] {
  return VIBE_IDS.map((id) => ({ id, pct: mix[id] ?? 0, def: ctx.vibes.vibes.find((v) => v.id === id) }))
    .sort((a, b) => b.pct - a.pct);
}

/** Shown on AI cards until results exist. */
export function AiPending({ ctx, what }: { ctx: StoryCtx; what: string }) {
  const pct = Math.round(ctx.ai.progress * 100);
  const line =
    ctx.ai.phase === 'downloading'
      ? `Downloading the on-device model, ${pct}%`
      : ctx.ai.phase === 'running'
        ? `Reading the vibes, ${pct}%`
        : 'Warming up';
  return (
    <>
      <Rise>
        <Label>{what}</Label>
      </Rise>
      <Rise at={1}>
        <Display size={44}>Still thinking…</Display>
      </Rise>
      <Rise at={2}>
        <Body className="opacity-80">{line}. Everything runs on your phone.</Body>
      </Rise>
    </>
  );
}
