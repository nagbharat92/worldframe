import type { PopulationDataset, PopulationEntity } from '../../datasets/population.ts';

export interface RankingEntry {
  id: string;
  name: string;
  value: number;
}

export function valueAt(entity: PopulationEntity, offset: number): number | null {
  const index = Math.floor(offset);
  const from = entity.values[index] ?? null;
  const fraction = offset - index;
  if (fraction === 0 || from === null) return from;
  const to = entity.values[index + 1] ?? null;
  return to === null ? null : from + (to - from) * fraction;
}

function rankingAt(dataset: PopulationDataset, year: number): RankingEntry[] {
  const offset = Math.min(dataset.endYear - dataset.startYear, Math.max(0, year - dataset.startYear));
  const entries: RankingEntry[] = [];
  for (const entity of dataset.entities) {
    const value = valueAt(entity, offset);
    if (value !== null) entries.push({ id: entity.id, name: entity.name, value });
  }
  return entries.sort((a, b) => b.value - a.value || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function createRankingFrame(dataset: PopulationDataset, year: number, visibleCount: number) {
  const entries = rankingAt(dataset, year);
  const visible = entries.slice(0, visibleCount);
  const offset = Math.min(dataset.endYear - dataset.startYear, Math.max(0, year - dataset.startYear));
  const left = offset - 0.22;
  const right = offset + 0.22;
  const lanes = visible.map(() => 0);
  // Integrate each pairwise crossing over a short fixed window in data time.
  // Split at observation years, where the slopes (and availability) can change.
  for (let segment = left; segment < right; ) {
    const end = Math.min(right, Math.floor(segment) + 1);
    const last = dataset.endYear - dataset.startYear;
    const samples = dataset.entities.flatMap(entity => {
      const mid = Math.min(last, Math.max(0, (segment + end) / 2));
      const a = valueAt(entity, Math.min(last, Math.max(0, segment)));
      const b = valueAt(entity, Math.min(last, Math.max(0, end)));
      return a === null || b === null || valueAt(entity, mid) === null ? [] : [{ id: entity.id, a, b }];
    });
    const byId = new Map(samples.map(sample => [sample.id, sample]));
    visible.forEach(({ id }, index) => {
      const row = byId.get(id);
      let lane = index;
      if (row) {
        lane = 0;
        for (const other of samples) {
          if (other.id === id) continue;
          lane += fractionAbove(other.a - row.a, other.b - row.b, other.id < id);
        }
      }
      lanes[index] += lane * (end - segment) / (right - left);
    });
    segment = end;
  }
  return {
    rows: visible.map((entry, index) => ({
      ...entry, rank: index + 1, lane: Math.min(lanes[index], visibleCount - 0.55),
    })),
  };
}

export function populationScale(dataset: PopulationDataset) {
  let max = 0;
  for (const entity of dataset.entities) {
    for (const value of entity.values) if (value !== null && value > max) max = value;
  }
  return max;
}

function fractionAbove(start: number, end: number, winsTie: boolean) {
  if (start === 0 && end === 0) return Number(winsTie);
  if (start >= 0 && end >= 0) return 1;
  if (start <= 0 && end <= 0) return 0;
  return Math.max(start, end) / (Math.abs(start) + Math.abs(end));
}

const magnitudes = [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const;
const decimal = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });

export function formatPopulation(value: number) {
  const magnitude = magnitudes.find(([base]) => value >= base);
  return magnitude ? `${decimal.format(value / magnitude[0])}${magnitude[1]}` : whole.format(value);
}

export const formatPeople = (value: number) => `${whole.format(value)} people`;
