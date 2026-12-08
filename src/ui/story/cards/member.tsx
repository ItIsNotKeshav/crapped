/**
 * Member story cards. Order and timing live in registry.ts.
 */
import {
  MONTHS_SHORT,
  firstName,
  fitFontSize,
  formatDate,
  formatDayKey,
  formatDuration,
  formatHour,
  formatHourRange,
  formatNumber,
  formatPct,
  formatTime,
  monthName,
  ordinal,
  plural,
  shortName,
  weekdayName,
} from '../../format';
import { firstTextSnippet } from '../../snippet';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { Bar, BeatWords, Body, Chip, Collide, Columns, CountUp, Display, Label, PopEmoji, Rise, Row, Shell, Slam, StreakDots, Tilt, Vinyl, useCardEnv, useInteract, useSfxAt } from '../kit';
import { ELIGIBLE_MIN_MESSAGES } from '../../../stats/constants';
import { isDm } from '../duo';
import { relationsFor, type Link, type Standing } from '../relations';
import type { CardProps } from '../types';
import { AiPending, groupName, sortedVibes, titleFor } from './shared';

const HOUR_LABELS = ['12a', '6a', '12p', '6p', '11p'];

function me(ctx: CardProps['ctx']) {
  return ctx.member!;
}

export function IntroCard({ ctx }: CardProps) {
  const m = me(ctx);
  const first = m.firstMessage;
  const name = firstName(m.name);
  // the same snippet a saved Wrapped file stores (src/app/wrappedFile.ts)
  const quote = ctx.showText && first?.kind === 'text' ? firstTextSnippet(first.text) : '';
  return (
    <Shell kicker={`${shortName(groupName(ctx), 28)} · Wrapped`}>
      <Rise>
        <Label>Your {ctx.stats.year}, in texts</Label>
      </Rise>
      <Rise at={1}>
        <Display size={fitFontSize(`Hey ${name}.`, { max: 76, min: 40, width: 300, charWidth: 0.56 })}>Hey {name}.</Display>
      </Rise>
      <Rise at={2}>
        <Body>
          {groupName(ctx).replace(/^the /, 'The ')} sent {formatNumber(ctx.stats.group.totals.messages)} messages this year. Let&rsquo;s talk about yours.
        </Body>
      </Rise>
      {first ? (
        <Rise at={4} className="mt-4">
          <Row k="First text" v={`${formatDate(first.ts, { year: false })}, ${formatTime(first.ts)}`} />
          {quote ? (
            <div className="quote mt-2 rounded-2xl px-4 py-3 text-[15px] leading-snug">&ldquo;{quote}&rdquo;</div>
          ) : first.kind !== 'text' ? (
            <Row k="It was" v={first.kind === 'media' ? 'A media file. Iconic.' : 'Deleted. Already hiding things.'} />
          ) : null}
        </Rise>
      ) : null}
    </Shell>
  );
}

export function VolumeCard({ ctx }: CardProps) {
  const m = me(ctx);
  return (
    <Shell kicker="Volume">
      <Rise>
        <Label>You sent</Label>
      </Rise>
      <Rise at={1}>
        <Display size={fitFontSize(formatNumber(m.messages), { max: 112, min: 56, width: 300, charWidth: 0.6 })} className="accent">
          <CountUp value={m.messages} at={1} />
        </Display>
      </Rise>
      <Rise at={2}>
        <Display size={30}>messages</Display>
      </Rise>
      <Rise at={4} className="mt-3">
        <Row k="Words" v={formatNumber(m.words)} />
        <Row k="Per message" v={`${m.avgWords.toFixed(1)} words`} />
        <Row k="Share of chat" v={formatPct(m.share)} />
      </Rise>
    </Shell>
  );
}

export function RankCard({ ctx }: CardProps) {
  const m = me(ctx);
  const board = ctx.stats.group.leaderboard;
  const top = board[0]?.messages ?? 1;
  const around = board.slice(0, 5);
  if (!around.some((r) => r.memberId === m.id)) {
    const mine = board.find((r) => r.memberId === m.id);
    if (mine) around[around.length - 1] = mine;
  }
  const verdict =
    m.rank === 1 ? 'Top of the chat. Touch grass.' : m.rank === 2 ? 'Silver. So close, so loud.' : m.rank <= 3 ? 'Podium finish.' : m.rank > board.length / 2 ? 'Mostly reading, rarely typing.' : 'Solid mid-table energy.';
  return (
    <Shell kicker="Rank">
      <Rise>
        <Label>You were the</Label>
      </Rise>
      <Drop at={1}>
        <Display size={104} className="accent">
          {ordinal(m.rank)}
        </Display>
      </Drop>
      <Rise at={2}>
        <Body>
          loudest of {ctx.stats.members.length} people. {verdict}
        </Body>
      </Rise>
      <div className="mt-2 flex flex-col gap-2">
        {around.map((r, i) => (
          <Rise key={r.memberId} at={3 + i * 0.5}>
            <div className="mb-1 flex justify-between text-[13px]">
              <span className="body font-semibold" style={{ color: r.memberId === m.id ? 'var(--accent)' : undefined }}>
                {board.indexOf(r) + 1}. {shortName(r.name, 18)}
              </span>
              <span className="mono text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                {formatNumber(r.messages)}
              </span>
            </div>
            <Bar pct={r.messages / top} at={3 + i * 0.5} highlight={r.memberId === m.id} note={6 - i} />
          </Rise>
        ))}
      </div>
    </Shell>
  );
}

export function ActivityCard({ ctx }: CardProps) {
  const a = me(ctx).activity;
  const h = a.busiestHour;
  const vibe = h < 5 ? 'Vampire hours.' : h < 9 ? 'Up before the sun. Weird.' : h < 17 ? 'On company time, apparently.' : h < 21 ? 'Evening yapper.' : 'Late-night menace.';
  return (
    <Shell kicker="Activity">
      <Rise>
        <Label>Peak hour</Label>
      </Rise>
      <Rise at={1}>
        <Display size={84} className="accent">
          {formatHour(h)}
        </Display>
      </Rise>
      <Rise at={2}>
        <Body>{vibe}</Body>
      </Rise>
      <Rise at={3} className="mt-2">
        <Columns values={a.hours} labels={HOUR_LABELS} at={3} describe={(i) => `${formatHourRange(i)} · ${plural(a.hours[i] ?? 0, 'message')}`} />
      </Rise>
      <Rise at={5} className="mt-1 flex flex-wrap gap-2">
        <Chip>{weekdayName(a.busiestWeekday)}s</Chip>
        <Chip>{monthName(a.busiestMonth)}</Chip>
        <Chip>{plural(a.activeDays, 'active day')}</Chip>
      </Rise>
    </Shell>
  );
}

export function StreakCard({ ctx }: CardProps) {
  const m = me(ctx);
  const s = m.streak;
  const day = m.activity.busiestDay;
  return (
    <Shell kicker="Streak">
      <Rise>
        <Label>Longest streak</Label>
      </Rise>
      <Rise at={1} className="flex items-baseline gap-2">
        <Display size={112} className="accent">
          <CountUp value={s.days} at={1} />
        </Display>
        <Display size={28}>days</Display>
      </Rise>
      {s.days > 0 ? (
        <Rise at={2}>
          <StreakDots days={s.days} at={2} />
        </Rise>
      ) : null}
      <Rise at={3}>
        <Body>{s.start && s.end ? `${formatDayKey(s.start, { weekday: false })} to ${formatDayKey(s.end, { weekday: false })}, without missing a single day.` : 'No streak. Commitment issues.'}</Body>
      </Rise>
      {day ? (
        <Rise at={4} className="mt-3">
          <Row k="Busiest day" v={formatDayKey(day.date)} />
          <Row k="That day" v={plural(day.count, 'message')} />
        </Rise>
      ) : null}
    </Shell>
  );
}

export function HabitsCard({ ctx }: CardProps) {
  const m = me(ctx);
  const reply = m.reply.medianMs;
  return (
    <Shell kicker="Habits">
      <Rise>
        <Label>Median reply</Label>
      </Rise>
      <Rise at={1}>
        <Display size={reply === null ? 56 : 84} className="accent">
          {reply === null ? 'Never' : formatDuration(reply)}
        </Display>
      </Rise>
      <Rise at={2}>
        <Body>{reply === null ? 'You never reply to anyone. Powerful.' : reply < 60_000 ? 'Faster than your own thoughts.' : reply < 15 * 60_000 ? 'Respectable. Not desperate.' : 'Left on read, professionally.'}</Body>
      </Rise>
      <Rise at={4} className="mt-2">
        <Row k="Chats started" v={formatNumber(m.starters)} />
        <Row k="Chats killed" v={formatNumber(m.killers)} />
        <Row k="After midnight" v={formatPct(m.night.share)} />
        <Row k="Spam bursts" v={m.bursts.count ? `${m.bursts.count} (max ${m.bursts.longest} in a row)` : 'None'} />
      </Rise>
    </Shell>
  );
}

export function WordsCard({ ctx }: CardProps) {
  const m = me(ctx);
  const emojis = m.topEmojis.slice(0, 3);
  const words = m.topWords.slice(0, 5);
  return (
    <Shell kicker="Words & emojis">
      <Rise>
        <Label>Your emoji podium · tap them</Label>
      </Rise>
      <Rise at={1} className="flex items-end gap-4">
        {emojis.length ? (
          emojis.map((e, i) => <PopEmoji key={e.value} emoji={e.value} size={i === 0 ? 72 : 48} at={1 + i} caption={`×${formatNumber(e.count)}`} />)
        ) : (
          <Display size={40}>Zero emojis. Serial killer energy.</Display>
        )}
      </Rise>
      <Rise at={3} className="mt-3">
        <Label className="mb-1">Words you lean on</Label>
        {words.map((w, i) => (
          <Row
            key={w.value}
            k={String(i + 1).padStart(2, '0')}
            v={
              <span>
                {w.value} <span style={{ color: 'var(--muted)' }}>×{formatNumber(w.count)}</span>
              </span>
            }
          />
        ))}
      </Rise>
    </Shell>
  );
}

export function VibeCard({ ctx }: CardProps) {
  const m = me(ctx);
  const ai = ctx.ai.results?.members[m.id];
  if (!ai) return <Shell kicker="Vibe check"><AiPending ctx={ctx} what="Vibe check" /></Shell>;
  const vibes = sortedVibes(ctx, ai.vibe).slice(0, 4);
  return <VibeBody kicker="Vibe check · for fun" label="Your texting vibe" vibes={vibes} />;
}

/** Vibe mix with tappable rows: tapping a vibe swaps the headline to it. */
export function VibeBody({ kicker, label, vibes }: { kicker: string; label: string; vibes: ReturnType<typeof sortedVibes> }) {
  const [sel, setSel] = useState(0);
  const handlers = useInteract();
  const env = useCardEnv();
  const top = vibes[sel] ?? vibes[0]!;
  return (
    <Shell kicker={kicker}>
      <Rise>
        <Label>{label}</Label>
      </Rise>
      <Rise at={1}>
        <motion.div key={top.id} initial={sel ? { opacity: 0, y: 10 } : false} animate={{ opacity: 1, y: 0 }}>
          <Display size={64} className="accent">
            {top.pct}% {top.def?.label ?? top.id}
          </Display>
        </motion.div>
      </Rise>
      <Rise at={2}>
        <Body>{top.def?.description}</Body>
      </Rise>
      <div className="mt-2 flex flex-col gap-2.5">
        {vibes.map((v, i) => (
          <Rise key={v.id} at={3 + i * 0.5}>
            <button
              type="button"
              {...handlers}
              onClick={(e) => {
                handlers.onClick(e);
                env.sfx('blip', 6 - i);
                setSel(i);
              }}
              className="mb-1 flex w-full justify-between text-left text-[13px]"
              style={{ opacity: i === sel ? 1 : 0.75 }}
            >
              <span className="body font-semibold">
                <span className="emoji mr-1.5">{v.def?.emoji}</span>
                {v.def?.label ?? v.id}
              </span>
              <span className="mono text-[11px] tabular-nums">{v.pct}%</span>
            </button>
            <Bar pct={v.pct / 100} at={3 + i * 0.5} highlight={i === sel} note={i + 2} />
          </Rise>
        ))}
      </div>
    </Shell>
  );
}

/** Drops in from above and bounces (rank reveal). */
function Drop({ children, at = 0 }: { children: React.ReactNode; at?: number }) {
  const env = useCardEnv();
  useSfxAt('thud', 0, at, 0.28);
  if (env.still) return <>{children}</>;
  return (
    <motion.div initial={{ y: -160, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: (at * env.beat) / 2, type: 'spring', stiffness: 260, damping: 13 }}>
      <Tilt max={8}>{children}</Tilt>
    </motion.div>
  );
}

export function TwinCard({ ctx }: CardProps) {
  const m = me(ctx);
  const ai = ctx.ai.results?.members[m.id];
  if (!ai) return <Shell kicker="Text Twin"><AiPending ctx={ctx} what="Text Twin" /></Shell>;
  const twin = ai.twin;
  if (!twin) {
    return (
      <Shell kicker="Text Twin">
        <Rise>
          <Label>Text Twin</Label>
        </Rise>
        <Rise at={1}>
          <Display size={52}>One of a kind.</Display>
        </Rise>
        <Rise at={2}>
          <Body>A Text Twin needs at least three regulars with 50+ messages. Nobody here texts like you, or enough.</Body>
        </Rise>
      </Shell>
    );
  }
  return (
    <Shell kicker="Text Twin">
      <Rise>
        <Label>Your Text Twin is</Label>
      </Rise>
      <Collide a={shortName(firstName(m.name), 10)} b={shortName(firstName(twin.name), 10)} at={1} size={fitFontSize(firstName(m.name) + firstName(twin.name), { max: 40, min: 24, width: 250, charWidth: 0.58 })} />
      <Rise at={2} className="flex items-baseline gap-2">
        <Display size={40}>
          <CountUp value={twin.matchPct} at={2} />%
        </Display>
        <Body>match</Body>
      </Rise>
      <Rise at={4} className="mt-1 flex flex-wrap gap-2">
        {twin.traits.map((t) => (
          <Chip key={t}>{t}</Chip>
        ))}
      </Rise>
      <Rise at={5} className="mt-2">
        <Row k="Opposite twin" v={`${shortName(twin.opposite.name, 16)} · ${twin.opposite.matchPct}%`} />
      </Rise>
    </Shell>
  );
}

export function SongCard({ ctx, still }: CardProps) {
  const m = me(ctx);
  const ai = ctx.ai.results?.members[m.id];
  if (!ai) return <Shell kicker="Your song"><AiPending ctx={ctx} what="Your song" /></Shell>;
  const song = ai.song;
  return (
    <Shell kicker="Your song">
      <Rise>
        <Label>If your texts were a song</Label>
      </Rise>
      {song ? (
        <>
          <Rise at={1}>
            <Vinyl label={song.title.charAt(0)} size={132} />
          </Rise>
          <Rise at={2}>
            <Display size={fitFontSize(song.title, { max: 60, min: 32, width: 300, charWidth: 0.55 })} className="accent">
              {song.title}
            </Display>
          </Rise>
          <Rise at={3}>
            <Display size={24}>{song.artist}</Display>
          </Rise>
          <Rise at={4}>
            <Body className="opacity-90">{song.reason}</Body>
          </Rise>
          {!still ? (
            <Rise at={5}>
              <a
                href={song.spotifyUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="chip mono mt-1 inline-flex rounded-full px-3 py-2 text-[10px] tracking-[0.12em] uppercase"
              >
                Find it on Spotify ↗
              </a>
            </Rise>
          ) : null}
        </>
      ) : (
        <Rise at={1}>
          <Display size={48}>No song matched. Silence suits you.</Display>
        </Rise>
      )}
    </Shell>
  );
}

export function BuildCard({ ctx }: CardProps) {
  return (
    <Shell kicker="Drumroll">
      <Rise>
        <Label>After {formatNumber(me(ctx).messages)} messages</Label>
      </Rise>
      <BeatWords text={isDm(ctx.stats) ? 'The chat has decided your title…' : 'The group has decided your title…'} at={1} size={58} />
    </Shell>
  );
}

export function TitleCard({ ctx }: CardProps) {
  const m = me(ctx);
  const { def, roast } = titleFor(ctx, m.id);
  const name = def?.name ?? 'The NPC';
  return (
    <Shell kicker="Your title">
      <Tilt max={12}>
        <SpinIn>
          <span className="emoji" style={{ fontSize: 72 }}>
            {def?.emoji}
          </span>
        </SpinIn>
        <Slam>
          <Display size={fitFontSize(name, { max: 72, min: 38, width: 300, charWidth: 0.55 })} className="accent">
            {name}
          </Display>
        </Slam>
      </Tilt>
      <Rise at={3}>
        <Body className="text-[18px]">{roast}</Body>
      </Rise>
      <Rise at={5}>
        <Label>{def?.trigger}</Label>
      </Rise>
    </Shell>
  );
}

export function SpinIn({ children }: { children: React.ReactNode }) {
  const env = useCardEnv();
  if (env.still) return <>{children}</>;
  return (
    <motion.div className="inline-block" initial={{ rotate: -540, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ duration: env.beat * 2, ease: [0.2, 0.9, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}

export function SummaryCard({ ctx }: CardProps) {
  const m = me(ctx);
  const { def } = titleFor(ctx, m.id);
  const ai = ctx.ai.results?.members[m.id];
  const vibe = ai ? sortedVibes(ctx, ai.vibe)[0] : undefined;
  return (
    <Shell kicker={`${shortName(groupName(ctx), 24)} · ${ctx.stats.year}`}>
      <Rise>
        <Label>Wrapped</Label>
      </Rise>
      <Rise at={1}>
        <Display size={fitFontSize(m.name, { max: 60, min: 32, width: 300, charWidth: 0.56 })}>{shortName(m.name, 20)}</Display>
      </Rise>
      <Rise at={2}>
        <Display size={30} className="accent">
          {def?.name ?? 'The NPC'}
        </Display>
      </Rise>
      <Rise at={3} className="mt-2">
        <Row k="Messages" v={`${formatNumber(m.messages)} · ${ordinal(m.rank)}`} />
        <Row k="Peak" v={`${formatHour(m.activity.busiestHour)} · ${MONTHS_SHORT[m.activity.busiestMonth]}`} />
        <Row k="Streak" v={plural(m.streak.days, 'day')} />
        <Row k="Reply" v={m.reply.medianMs === null ? 'Never' : formatDuration(m.reply.medianMs)} />
        {vibe ? <Row k="Vibe" v={`${vibe.pct}% ${vibe.def?.label ?? vibe.id}`} /> : null}
        {ai?.twin && !isDm(ctx.stats) ? <Row k="Twin" v={shortName(ai.twin.name, 16)} /> : null}
        {ai?.song ? <Row k="Song" v={shortName(ai.song.title, 20)} /> : null}
      </Rise>
    </Shell>
  );
}

const STAND_PHRASE: Record<Standing['key'], string> = {
  messages: 'for messages',
  laughs: 'for laughs',
  night: 'after midnight',
  reply: 'for reply speed',
  words: 'for words per text',
};

const names = (links: Link[], max = 3) => {
  const shown = links.slice(0, max).map((l) => firstName(l.name));
  return links.length > max ? `${shown.join(', ')} +${links.length - max}` : shown.join(' & ');
};

/** Who you orbit: your go-to reply, who you tag, who treats you as theirs, your duo. */
export function PeopleCard({ ctx }: CardProps) {
  const m = me(ctx);
  const r = relationsFor(ctx.stats, m.id);
  const lone = !r.repliesTo && !r.tags && r.fans.length === 0;
  const headline = r.repliesTo
    ? `${firstName(r.repliesTo.name)} is your person.`
    : r.fans.length
      ? `${firstName(r.fans[0]!.name)} has your back.`
      : 'Lone wolf.';
  return (
    <Shell kicker="Your people">
      <Rise>
        <Label>You and the rest of the chat</Label>
      </Rise>
      <Rise at={1}>
        <Display size={fitFontSize(headline, { max: 52, min: 32, width: 300, charWidth: 0.55 })}>{headline}</Display>
      </Rise>
      {lone ? (
        <Rise at={3} className="mt-3">
          <Body>No go-to replies, no tags. You talk to the group, not to anyone in it.</Body>
        </Rise>
      ) : (
        <Rise at={3} className="mt-4">
          {r.repliesTo ? <Row k="You reply to" v={`${shortName(r.repliesTo.name, 16)} · ${plural(r.repliesTo.count, 'time')}`} /> : null}
          {r.tags ? <Row k="You tag" v={`@${shortName(r.tags.name, 16)} · ${formatNumber(r.tags.count)}×`} /> : null}
          <Row k={r.fans.length === 1 ? 'Your #1 fan' : 'Your fans'} v={r.fans.length ? names(r.fans) : 'Nobody yet'} />
          {r.duo ? <Row k="Top duo" v={`You + ${firstName(r.duo)}`} /> : null}
          <p className="mono mt-2 text-[9px] leading-relaxed tracking-[0.1em] uppercase" style={{ color: 'var(--muted)' }}>
            Fans reply to you more than to anyone else.
          </p>
        </Rise>
      )}
    </Shell>
  );
}

/** Your rank among the regulars on a few headline measures. */
export function StandCard({ ctx }: CardProps) {
  const m = me(ctx);
  const st = relationsFor(ctx.stats, m.id).standings;
  if (!st) {
    const lurker = m.messages < ELIGIBLE_MIN_MESSAGES;
    return (
      <Shell kicker="Where you stand">
        <Rise>
          <Label>Ranked against the regulars</Label>
        </Rise>
        <Rise at={1}>
          <Display size={56}>Unranked.</Display>
        </Rise>
        <Rise at={2} className="mt-3">
          <Body>{lurker ? 'Under 50 messages, so no rankings. Lurking is a lifestyle.' : 'Nobody else talks enough to rank you against.'}</Body>
        </Rise>
      </Shell>
    );
  }
  const best = [...st].sort((a, b) => a.rank - b.rank || a.rank / a.of - b.rank / b.of)[0]!;
  const headline = `No. ${best.rank} ${STAND_PHRASE[best.key]}.`;
  return (
    <Shell kicker="Where you stand">
      <Rise>
        <Label>Ranked against the regulars</Label>
      </Rise>
      <Rise at={1}>
        <Display size={fitFontSize(headline, { max: 50, min: 30, width: 300, charWidth: 0.55 })} className="accent">
          {headline}
        </Display>
      </Rise>
      <div className="mt-3 flex flex-col">
        {st.map((x, i) => (
          <Rise key={x.key} at={2 + i * 0.5}>
            <div className="border-t py-1.5" style={{ borderColor: 'var(--line)' }}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <span className="mono text-[10px] tracking-[0.14em] uppercase" style={{ color: 'var(--muted)' }}>
                  {x.label}
                </span>
                <span className="body text-[13px] font-semibold tabular-nums">
                  {x.value}
                  <span className="ml-2" style={{ color: x.rank === 1 ? 'var(--accent)' : undefined }}>
                    #{x.rank}
                  </span>
                  <span style={{ color: 'var(--muted)' }}>/{x.of}</span>
                </span>
              </div>
              <Bar pct={x.pct} at={2 + i * 0.5} highlight={x.rank === 1} note={6 - i} />
            </div>
          </Rise>
        ))}
      </div>
    </Shell>
  );
}
