/**
 * Stats engine public API (pure, no DOM, no storage, no logging; runs in a Web Worker).
 */
export { computeStats } from './compute';
export type { ComputeOptions } from './compute';
export { assignTitles, TITLE_RULES, TITLE_THRESHOLDS, SCORED_TITLE_IDS } from './titles';
export type { ScoredTitleId } from './titles';
export { renderRoast, pickTitleDef } from './roast';
export { formatDuration, formatNumber } from './format';
export {
  SILENCE_MS,
  MAX_REPLY_GAP_MS,
  BURST_MIN,
  ELIGIBLE_MIN_MESSAGES,
  REPLY_AWARD_MIN_SAMPLES,
} from './constants';
