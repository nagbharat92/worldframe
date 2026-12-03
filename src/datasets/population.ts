export const populationSource = {
  id: 'owid-un-wpp-2024',
  title: 'World Population Prospects 2024',
  provider: 'United Nations',
  processor: 'Our World in Data',
  attribution: ['UN World Population Prospects 2024', 'Processed by Our World in Data'],
  url: 'https://ourworldindata.org/grapher/population-unwpp',
  asset: 'data/population-un-wpp-2024.json',
} as const;

export interface PopulationEntity {
  id: string;
  name: string;
  values: (number | null)[];
}

export interface PopulationDataset {
  id: string;
  schemaVersion: 1;
  sourceSha256: string;
  startYear: number;
  endYear: number;
  unit: 'people';
  entities: PopulationEntity[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isYear(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

function isEntity(value: unknown, length: number): value is PopulationEntity {
  return isRecord(value) && typeof value.id === 'string' && value.id.length > 0
    && typeof value.name === 'string' && value.name.length > 0
    && Array.isArray(value.values) && value.values.length === length
    && value.values.every((entry: unknown) =>
      entry === null || (typeof entry === 'number' && Number.isSafeInteger(entry) && entry >= 0));
}

export function parsePopulation(value: unknown): PopulationDataset {
  if (!isRecord(value) || value.id !== populationSource.id || value.schemaVersion !== 1
      || typeof value.sourceSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(value.sourceSha256)
      || value.unit !== 'people' || !isYear(value.startYear) || !isYear(value.endYear)
      || value.startYear >= value.endYear || !Array.isArray(value.entities) || !value.entities.length) {
    throw new Error('Invalid population dataset metadata.');
  }
  const { startYear, endYear } = value;
  const entities: unknown[] = value.entities;
  if (!entities.every((entity): entity is PopulationEntity => isEntity(entity, endYear - startYear + 1))
      || new Set(entities.map(({ id }) => id)).size !== entities.length) {
    throw new Error('Invalid or duplicate population series.');
  }
  return {
    id: value.id, schemaVersion: 1, sourceSha256: value.sourceSha256,
    startYear, endYear, unit: 'people', entities,
  };
}

export async function loadPopulation(signal: AbortSignal) {
  const response = await fetch(`${import.meta.env.BASE_URL}${populationSource.asset}`, { signal });
  if (!response.ok) throw new Error(`Dataset request failed (${response.status}).`);
  return parsePopulation(await response.json());
}
