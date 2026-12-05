import type { PopulationDataset } from '../../datasets/population.ts';
import { ease } from '../../motion/evaluate.ts';
import type { EntityMotion, RankingMotion } from '../../motion/settings.ts';
import { createRankingFrame, type RankingEntry } from './ranking.ts';

export interface RankingIdentity {
  id: string;
  name: string;
}

interface RowPresentation {
  opacity?: number;
  offsetX?: number;
}

export interface RankingMotionRow extends RankingEntry, RowPresentation {
  rank: number;
  lane: number;
}

export interface RankingMotionExit extends RankingIdentity, RowPresentation {
  lane: number;
}

export interface RankingMotionFrame {
  rows: readonly RankingMotionRow[];
  exits?: readonly RankingMotionExit[];
  hideRanks?: boolean;
}

interface LaneMotion {
  from: number;
  to: number;
  at: number;
  entryAt?: number;
}

type Tracks = ReadonlyMap<string, LaneMotion>;
interface RankEvent { at: number; tracks: Tracks }
interface ExitEvent { at: number; id: string; lane: number }
interface Line { id: string; from: number; to: number }

const byId = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const byValue = (a: RankingEntry, b: RankingEntry) => b.value - a.value || byId(a.id, b.id);
const eventTime = (event: RankEvent | ExitEvent) => event.at;

function upperBound<T>(ordered: readonly T[], at: number, timeOf: (item: T) => number) {
  let low = 0;
  let high = ordered.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (timeOf(ordered[mid]) <= at) low = mid + 1;
    else high = mid;
  }
  return low;
}

function isAnimated(motion: EntityMotion) {
  return motion.type !== 'instant' && motion.duration > 0;
}

function entityPresentation(motion: EntityMotion, progress: number, entering: boolean): RowPresentation {
  const t = ease(motion.easing, progress);
  const hidden = entering ? 1 - t : t;
  return {
    opacity: motion.type === 'fade' || motion.type === 'slideFade' ? 1 - hidden : 1,
    offsetX: motion.type === 'slide' || motion.type === 'slideFade' ? (entering ? -1 : 1) * motion.distance * hidden : 0,
  };
}

function crossing(a: number, b: number) {
  return a / (a - b);
}

// Order on the open interval just after a breakpoint, including simultaneous crossings.
// Comparing pair differences avoids choosing an arbitrary time probe between close events.
function compareLines(a: Line, b: Line, start: number) {
  const from = b.from - a.from;
  const to = b.to - a.to;
  if (!from) return to || byId(a.id, b.id);
  if (!to || (from > 0) === (to > 0)) return from;
  return start < crossing(from, to) ? from : to;
}

function linearChanges(dataset: PopulationDataset, index: number, count: number) {
  const lines: Line[] = [];
  for (const { id, values } of dataset.entities) {
    const from = values[index];
    const to = values[index + 1];
    if (from != null && to != null) lines.push({ id, from, to });
  }
  // If at least count lines stay strictly above a line, it cannot affect the displayed ranks.
  const threshold = lines.map(({ from, to }) => Math.min(from, to)).sort((a, b) => b - a)[count - 1] ?? -Infinity;
  const candidates = lines.filter(({ from, to }) => Math.max(from, to) >= threshold);
  const breaks = new Set([0]);
  candidates.forEach((a, i) => {
    for (let j = 0; j < i; j++) {
      const b = candidates[j];
      const from = a.from - b.from;
      const to = a.to - b.to;
      if ((from < 0 && to > 0) || (from > 0 && to < 0)) breaks.add(crossing(from, to));
    }
  });
  return {
    starts: [...breaks].sort((a, b) => a - b),
    idsAt: (start: number) => candidates.sort((a, b) => compareLines(a, b, start)).slice(0, count).map(({ id }) => id),
  };
}

// A caller that knows the episode's end can bound animations so the final frame is fully settled.
export function prepareRankingMotion(dataset: PopulationDataset, visibleRows: number, settings: RankingMotion,
  dataDuration: number, presentationEndSeconds = Infinity): {
  evaluate: (dataSeconds: number) => RankingMotionFrame;
  changeTimes: readonly number[];
} {
  const span = dataset.endYear - dataset.startYear;
  const duration = Number.isFinite(dataDuration) ? Math.max(0, dataDuration) : 0;
  const presentationEnd = Math.max(duration, presentationEndSeconds);
  const availableDuration = (at: number, length: number) => Math.min(length, Math.max(0, presentationEnd - at));
  const count = Math.max(0, Math.floor(visibleRows));
  const entering = isAnimated(settings.entry);
  const exiting = isAnimated(settings.exit);
  const moving = settings.position === 'smooth' && settings.positionDuration > 0;
  const legacy = settings.position === 'legacy' && settings.sampling === 'linear';
  const legacyAt = (seconds: number) => createRankingFrame(dataset,
    dataset.startYear + (duration && !Number.isNaN(seconds) ? Math.min(duration, Math.max(0, seconds)) / duration * span : 0),
    count);
  if (legacy && !entering && !exiting) return { evaluate: legacyAt, changeTimes: [] };

  const rankedAt = (index: number, fraction = 0) => {
    const entries: RankingEntry[] = [];
    for (const { id, name, values } of dataset.entities) {
      const from = values[index];
      if (from == null) continue;
      if (settings.sampling === 'step' || !fraction) {
        entries.push({ id, name, value: from });
      } else {
        const to = values[index + 1];
        if (to != null) entries.push({ id, name, value: from + (to - from) * fraction });
      }
    }
    return entries.sort(byValue).slice(0, count);
  };

  const observations = Array.from({ length: span + 1 }, (_, index) => index / Math.max(1, span) * duration);
  const events: RankEvent[] = [];
  const exits: ExitEvent[] = [];
  const names = new Map(dataset.entities.map(({ id, name }) => [id, name]));
  const laneAt = (motion: LaneMotion, seconds: number) => {
    const length = availableDuration(motion.at, settings.positionDuration);
    return motion.from === motion.to || !length ? motion.to
      : motion.from + (motion.to - motion.from) * ease(settings.positionEasing, (seconds - motion.at) / length);
  };
  let tracks: Tracks = new Map();
  let previousIds: readonly string[] = [];

  function record(at: number, ids: readonly string[], initial = false) {
    if (!initial && ids.length === previousIds.length && ids.every((id, i) => id === previousIds[i])) return;
    const next = new Map<string, LaneMotion>();
    ids.forEach((id, to) => {
      const prior = tracks.get(id);
      if (prior?.to === to) {
        next.set(id, prior);
      } else {
        const from = !moving || initial ? to : prior ? laneAt(prior, at)
          : Math.min(count - 0.55, to + 0.45);
        next.set(id, { from, to, at, entryAt: prior ? prior.entryAt : initial ? undefined : at });
      }
    });
    if (exiting) {
      for (const [id, motion] of tracks) {
        if (!next.has(id)) exits.push({ at, id, lane: laneAt(motion, at) });
      }
    }
    events.push({ at, tracks: next });
    tracks = next;
    previousIds = ids;
  }

  if (count && duration && span && (moving || entering || exiting)) {
    record(0, rankedAt(0).map(({ id }) => id), true);
    for (let index = 0; index < span; index++) {
      const at = observations[index];
      if (settings.sampling === 'step') {
        if (index) record(at, rankedAt(index).map(({ id }) => id));
      } else {
        const { starts, idsAt } = linearChanges(dataset, index, count);
        for (const start of starts) record(at + (observations[index + 1] - at) * start, idsAt(start));
      }
    }
    record(duration, rankedAt(span).map(({ id }) => id));
  }

  function evaluate(dataSeconds: number): RankingMotionFrame {
    const seconds = Number.isNaN(dataSeconds) ? 0 : Math.max(0, dataSeconds);
    const dataTime = Math.min(duration, seconds);
    const index = duration ? upperBound(observations, dataTime, time => time) - 1 : 0;
    const start = observations[index];
    const fraction = index === span || dataTime === start ? 0
      : (dataTime - start) / (observations[index + 1] - start);
    const eventIndex = upperBound(events, dataTime, eventTime) - 1;
    const active = events[eventIndex]?.tracks;
    // At an exact observation or tie, the true rank can differ from either neighboring
    // interval. Keep a departing track for that point if it is still actually ranked.
    const prior = events[eventIndex]?.at === dataTime ? events[eventIndex - 1]?.tracks : undefined;
    const legacyLanes = legacy ? new Map(legacyAt(dataTime).rows.map(({ id, lane }) => [id, lane])) : undefined;
    const rows = rankedAt(index, fraction).map((entry, lane) => {
      const motion = active?.get(entry.id) ?? prior?.get(entry.id);
      const start = motion?.entryAt;
      const length = entering && start !== undefined ? availableDuration(start, settings.entry.duration) : 0;
      const presentation = start !== undefined && length > 0 && seconds < start + length
        ? entityPresentation(settings.entry, (seconds - start) / length, true) : {};
      return { ...entry, rank: lane + 1, lane: legacyLanes?.get(entry.id) ?? (moving && motion ? laneAt(motion, seconds) : lane),
        ...presentation };
    });
    const frame: RankingMotionFrame = { rows };
    if (moving && rows.some(({ rank, lane }) => lane !== rank - 1)) frame.hideRanks = true;
    if (exiting && seconds < presentationEnd) {
      const decoration: RankingMotionExit[] = [];
      const seen = new Set(rows.map(({ id }) => id));
      const first = upperBound(exits, seconds - settings.exit.duration, eventTime);
      const end = upperBound(exits, dataTime, eventTime);
      for (let i = end - 1; i >= first; i--) {
        const { id, at, lane } = exits[i];
        if (seen.has(id)) continue;
        seen.add(id);
        decoration.push({ id, name: names.get(id)!, lane, ...entityPresentation(settings.exit,
          (seconds - at) / availableDuration(at, settings.exit.duration), false) });
      }
      if (decoration.length) frame.exits = decoration.reverse();
    }
    return frame;
  }

  return { evaluate, changeTimes: events.map(event => event.at) };
}
