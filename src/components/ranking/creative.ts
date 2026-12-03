export const alignments = ['start', 'center', 'end'] as const;
export const arrangements = ['above', 'inside', 'inline'] as const;
export const identityModes = ['none', 'flag'] as const;
export const barColorModes = ['uniform', 'entity'] as const;

export interface RankingCreative {
  schemaVersion: 1;
  layout: {
    horizontalPadding: number;
    verticalPadding: number;
    visibleRows: number;
    sectionSpacing: number;
    rowSpacing: number;
    barHeight: number;
    internalSpacing: number;
    labelAlignment: typeof alignments[number];
    valueAlignment: typeof alignments[number];
    arrangement: typeof arrangements[number];
  };
  visibility: { rank: boolean; identity: boolean; name: boolean; value: boolean; track: boolean };
  identity: { mode: typeof identityModes[number]; size: number; cornerRadius: number; spacing: number };
  style: {
    backgroundColor: string;
    primaryTextColor: string;
    secondaryTextColor: string;
    barCornerRadius: number;
    barColorMode: typeof barColorModes[number];
    barColor: string;
    trackColor: string;
    trackOpacity: number;
  };
  typography: { nameSize: number; nameWeight: number; valueSize: number; valueWeight: number; rankSize: number; rankWeight: number };
}

export const defaultRankingCreative: RankingCreative = {
  schemaVersion: 1,
  layout: {
    horizontalPadding: 30, verticalPadding: 28, visibleRows: 8, sectionSpacing: 24,
    rowSpacing: 8, barHeight: 6, internalSpacing: 6, labelAlignment: 'start', valueAlignment: 'end', arrangement: 'above',
  },
  visibility: { rank: true, identity: true, name: true, value: true, track: true },
  identity: { mode: 'none', size: 16, cornerRadius: 2, spacing: 6 },
  style: {
    backgroundColor: '#292929', primaryTextColor: '#dedede', secondaryTextColor: '#b0b0b0',
    barCornerRadius: 3, barColorMode: 'uniform', barColor: '#b0b0b0', trackColor: '#474747', trackOpacity: 100,
  },
  typography: { nameSize: 13, nameWeight: 600, valueSize: 12, valueWeight: 600, rankSize: 10, rankWeight: 400 },
};

export interface NumberSpec { min: number; max: number; step: number }
function range(min: number, max: number, step = 1): NumberSpec {
  return { min, max, step };
}

const weight = range(400, 800, 100);
export const creativeRanges = {
  layout: {
    horizontalPadding: range(16, 54), verticalPadding: range(16, 46), visibleRows: range(3, 12),
    sectionSpacing: range(12, 32), rowSpacing: range(0, 20), barHeight: range(2, 20), internalSpacing: range(0, 12),
  },
  identity: { size: range(10, 24), cornerRadius: range(0, 10), spacing: range(0, 12) },
  style: { barCornerRadius: range(0, 12), trackOpacity: range(0, 100) },
  typography: { nameSize: range(8, 20), nameWeight: weight, valueSize: range(8, 19), valueWeight: weight, rankSize: range(8, 16), rankWeight: weight },
};

export function snapNumber(value: number, { min, max, step }: NumberSpec) {
  const precision = Math.max(String(min).split('.')[1]?.length ?? 0, String(step).split('.')[1]?.length ?? 0);
  const snapped = Number((min + Math.round((value - min) / step) * step).toFixed(precision));
  return Math.min(max, Math.max(min, snapped));
}

export function isCreativeNumber(value: unknown, spec: NumberSpec): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value === snapNumber(value, spec);
}

const color = /^#[a-f\d]{6}$/i;
const schema = {
  layout: { ...creativeRanges.layout, labelAlignment: alignments, valueAlignment: alignments, arrangement: arrangements },
  visibility: { rank: Boolean, identity: Boolean, name: Boolean, value: Boolean, track: Boolean },
  identity: { ...creativeRanges.identity, mode: identityModes },
  style: {
    ...creativeRanges.style, backgroundColor: color, primaryTextColor: color, secondaryTextColor: color,
    barColorMode: barColorModes, barColor: color, trackColor: color,
  },
  typography: creativeRanges.typography,
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNumberSpec(rule: object): rule is NumberSpec {
  return 'min' in rule && 'max' in rule && 'step' in rule;
}

function assertRankingCreative(value: unknown): asserts value is RankingCreative {
  if (!record(value) || !Object.hasOwn(value, 'schemaVersion') || value.schemaVersion !== 1) {
    throw new Error('Unsupported ranking creative schema version.');
  }
  if (Object.keys(value).length !== Object.keys(schema).length + 1) throw new Error('Unexpected ranking creative properties.');
  for (const [group, rules] of Object.entries(schema)) {
    const properties = Object.hasOwn(value, group) ? value[group] : undefined;
    if (!record(properties) || Object.keys(properties).length !== Object.keys(rules).length) {
      throw new Error(`Invalid ranking creative group: ${group}.`);
    }
    for (const [key, rule] of Object.entries(rules)) {
      const property = Object.hasOwn(properties, key) ? properties[key] : undefined;
      const valid = rule === Boolean ? typeof property === 'boolean'
        : rule instanceof RegExp ? typeof property === 'string' && rule.test(property)
          : Array.isArray(rule) ? rule.includes(property)
            : typeof rule === 'object' && isNumberSpec(rule) && isCreativeNumber(property, rule);
      if (!valid) throw new Error(`Invalid ranking creative property: ${group}.${key}.`);
    }
  }
}

export function parseRankingCreative(value: unknown): RankingCreative {
  assertRankingCreative(value);
  return value;
}

const palette = [
  '#86a9bd', '#c19c80', '#a8b88c', '#af9abb', '#d2ad79', '#80b4ad',
  '#c792a1', '#a1a9d0', '#acd0a5', '#c4bb91', '#86bfc7', '#d4a19a',
] as const;

export function entityColor(id: string) {
  let hash = 2166136261;
  for (const character of id) hash = Math.imul(hash ^ character.codePointAt(0)!, 16777619);
  return palette[(hash >>> 0) % palette.length];
}
