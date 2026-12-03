import { assertMotion, defaultMotion, legacyMotion, type MotionSettings } from '../../motion/settings.ts';
import { alignments, creativeRanges, defaultRankingCreative, isCreativeNumber, parseRankingCreative,
  type RankingCreative } from '../ranking/creative.ts';

export const componentIds = ['brand', 'editorial', 'time', 'ranking', 'source'] as const;
export type ComponentId = typeof componentIds[number];
export const componentLabels: Record<ComponentId, string> = {
  brand: 'Brand identity', editorial: 'Editorial header', time: 'Time indicator',
  ranking: 'Ranking visualization', source: 'Source attribution',
};

export const fontFamilies = {
  system: '"Segoe UI", Aptos, Calibri, -apple-system, BlinkMacSystemFont, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, Menlo, Consolas, monospace',
} as const;

type Alignment = typeof alignments[number];
type Color = string | null;
type RankingColors = { primaryTextColor: Color; secondaryTextColor: Color; barColor: Color; trackColor: Color };

export interface CompositionCreative {
  schemaVersion: 3;
  motion: MotionSettings;
  tokens: {
    fontFamily: keyof typeof fontFamilies;
    primaryTextColor: string;
    secondaryTextColor: string;
    accentColor: string;
    backgroundColor: string;
  };
  stack: {
    order: ComponentId[];
    horizontalPadding: number;
    verticalPadding: number;
    spacing: number;
    components: Record<ComponentId, { visible: boolean; alignment: Alignment; spacingBefore: number | null }>;
  };
  brand: {
    name: string; treatment: 'text' | 'icon' | 'both'; iconSize: number; fontSize: number; fontWeight: number;
    color: Color; spacing: number;
  };
  editorial: {
    showTitle: boolean; showSubtitle: boolean; fontSize: number; fontWeight: number; lineHeight: number;
    letterSpacing: number; color: Color; textAlign: Alignment; spacing: number;
  };
  time: {
    fontSize: number; fontWeight: number; color: Color; progress: boolean; yearLabels: boolean; barHeight: number;
    barRadius: number; progressColor: Color; trackColor: Color; spacing: number;
  };
  source: {
    fontSize: number; fontWeight: number; color: Color; lineSpacing: number; separator: boolean;
    separatorColor: Color; separatorThickness: number;
  };
  ranking: {
    layout: Omit<RankingCreative['layout'], 'horizontalPadding' | 'verticalPadding' | 'sectionSpacing'>;
    visibility: RankingCreative['visibility'];
    identity: RankingCreative['identity'];
    style: Omit<RankingCreative['style'], keyof RankingColors | 'backgroundColor'> & RankingColors;
    typography: RankingCreative['typography'];
  };
}

function range(min: number, max: number, step = 1) { return { min, max, step }; }
const weight = range(400, 800, 50);
export const compositionRanges = {
  stack: {
    horizontalPadding: creativeRanges.layout.horizontalPadding, verticalPadding: creativeRanges.layout.verticalPadding,
    spacing: range(0, 40), spacingBefore: range(0, 48),
  },
  brand: { iconSize: range(12, 72), fontSize: range(9, 42), fontWeight: weight, spacing: range(0, 24) },
  editorial: {
    fontSize: range(9, 52), fontWeight: weight, lineHeight: range(100, 180, 5),
    letterSpacing: range(-4, 6, 0.25), spacing: range(0, 28),
  },
  time: {
    fontSize: range(24, 108), fontWeight: weight, barHeight: range(2, 20),
    barRadius: range(0, 12), spacing: range(0, 24),
  },
  source: { fontSize: range(8, 24), fontWeight: weight, lineSpacing: range(0, 20), separatorThickness: range(1, 6) },
};

type LegacyComposition = Omit<CompositionCreative, 'schemaVersion' | 'motion'> & { schemaVersion: 2 };

function migrateRanking(ranking: RankingCreative): LegacyComposition {
  const { horizontalPadding, verticalPadding, sectionSpacing, ...layout } = ranking.layout;
  const { backgroundColor, primaryTextColor, secondaryTextColor, barColor, trackColor, ...style } = ranking.style;
  return {
    schemaVersion: 2,
    tokens: { fontFamily: 'system', backgroundColor, primaryTextColor, secondaryTextColor, accentColor: barColor },
    stack: {
      order: [...componentIds], horizontalPadding, verticalPadding, spacing: sectionSpacing,
      components: {
        brand: { visible: false, alignment: 'start', spacingBefore: null },
        editorial: { visible: true, alignment: 'start', spacingBefore: null },
        time: { visible: true, alignment: 'start', spacingBefore: null },
        ranking: { visible: true, alignment: 'start', spacingBefore: null },
        source: { visible: true, alignment: 'start', spacingBefore: null },
      },
    },
    brand: { name: 'Worldframe', treatment: 'both', iconSize: 20, fontSize: 14, fontWeight: 600, color: null, spacing: 8 },
    editorial: {
      showTitle: true, showSubtitle: true, fontSize: 11, fontWeight: 600, lineHeight: 120,
      letterSpacing: 0.5, color: null, textAlign: 'start', spacing: 6,
    },
    time: {
      fontSize: 76, fontWeight: 650, color: null, progress: false, yearLabels: false,
      barHeight: 4, barRadius: 2, progressColor: null, trackColor: null, spacing: 6,
    },
    source: { fontSize: 11, fontWeight: 600, color: null, lineSpacing: 5, separator: true, separatorColor: null, separatorThickness: 1 },
    ranking: {
      layout, visibility: { ...ranking.visibility }, identity: { ...ranking.identity }, typography: { ...ranking.typography },
      style: { ...style, primaryTextColor: null, secondaryTextColor: null, barColor: null,
        trackColor: trackColor === toneTrack(backgroundColor, barColor) ? null : trackColor },
    },
  };
}

export const defaultCompositionCreative: CompositionCreative = {
  ...migrateRanking(defaultRankingCreative), schemaVersion: 3, motion: defaultMotion,
};

export function toneTrack(background: string, accent: string) {
  return '#' + [1, 3, 5].map(i => {
    const channel = parseInt(background.slice(i, i + 2), 16);
    return Math.round(channel + (parseInt(accent.slice(i, i + 2), 16) - channel) * 2 / 9).toString(16).padStart(2, '0');
  }).join('');
}

export function resolveRankingCreative({ tokens, stack, ranking }: CompositionCreative): RankingCreative {
  return {
    schemaVersion: 1,
    ...ranking,
    layout: { ...ranking.layout, horizontalPadding: stack.horizontalPadding, verticalPadding: stack.verticalPadding,
      sectionSpacing: stack.spacing },
    style: {
      ...ranking.style, backgroundColor: tokens.backgroundColor,
      primaryTextColor: ranking.style.primaryTextColor ?? tokens.primaryTextColor,
      secondaryTextColor: ranking.style.secondaryTextColor ?? tokens.secondaryTextColor,
      barColor: ranking.style.barColor ?? tokens.accentColor,
      trackColor: ranking.style.trackColor ?? toneTrack(tokens.backgroundColor, tokens.accentColor),
    },
  };
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const hexColor = /^#[a-f\d]{6}$/i;
const isColor = (value: unknown) => typeof value === 'string' && hexColor.test(value);
const optionalColor = (value: unknown) => value === null || isColor(value);
const isBoolean = (value: unknown) => typeof value === 'boolean';
const isAlignment = (value: unknown) => alignments.some(item => item === value);
type Test = (value: unknown) => boolean;

function fields(value: unknown, rules: Record<string, Test>, path: string) {
  if (!record(value) || Object.keys(value).length !== Object.keys(rules).length) throw new Error(`Invalid ${path}.`);
  for (const [key, test] of Object.entries(rules)) {
    if (!Object.hasOwn(value, key) || !test(value[key])) throw new Error(`Invalid ${path}.${key}.`);
  }
}

function numeric(rules: Record<string, { min: number; max: number; step: number }>) {
  return Object.fromEntries(Object.entries(rules).map(([key, spec]) => [key, (value: unknown) => isCreativeNumber(value, spec)]));
}

function isOrder(value: unknown) {
  return Array.isArray(value) && value.length === componentIds.length &&
    componentIds.every(id => value.includes(id));
}

function isKnownFont(value: unknown) { return typeof value === 'string' && Object.hasOwn(fontFamilies, value); }

function assertComposition(value: Record<string, unknown>): asserts value is Record<string, unknown> & LegacyComposition {
  fields(value, {
    schemaVersion: item => item === 2, tokens: record, stack: record, brand: record, editorial: record,
    time: record, source: record, ranking: record,
  }, 'composition');
  const { tokens, stack, brand, editorial, time, source, ranking } = value;
  fields(tokens, { fontFamily: isKnownFont, primaryTextColor: isColor, secondaryTextColor: isColor,
    accentColor: isColor, backgroundColor: isColor }, 'tokens');
  const { spacingBefore, ...stackRanges } = compositionRanges.stack;
  fields(stack, { ...numeric(stackRanges), order: isOrder, components: record }, 'stack');
  if (!record(stack) || !record(stack.components) || Object.keys(stack.components).length !== componentIds.length) {
    throw new Error('Invalid stack components.');
  }
  for (const id of componentIds) fields(stack.components[id], {
    visible: item => isBoolean(item) && (id !== 'source' || item === true), alignment: isAlignment,
    spacingBefore: item => item === null || isCreativeNumber(item, spacingBefore),
  }, `stack.components.${id}`);
  fields(brand, { ...numeric(compositionRanges.brand), name: item => typeof item === 'string' && item.length <= 48,
    treatment: item => item === 'text' || item === 'icon' || item === 'both', color: optionalColor }, 'brand');
  fields(editorial, { ...numeric(compositionRanges.editorial), showTitle: isBoolean,
    showSubtitle: isBoolean, color: optionalColor, textAlign: isAlignment }, 'editorial');
  fields(time, { ...numeric(compositionRanges.time), color: optionalColor, progress: isBoolean, yearLabels: isBoolean,
    progressColor: optionalColor, trackColor: optionalColor }, 'time');
  fields(source, { ...numeric(compositionRanges.source), color: optionalColor, separator: isBoolean,
    separatorColor: optionalColor }, 'source');
  fields(ranking, { layout: record, visibility: record, identity: record, style: record, typography: record }, 'ranking');
  if (!record(ranking) || !record(ranking.style) || !record(ranking.layout)
    || !record(tokens) || Object.keys(ranking.layout).length !== 7) throw new Error('Invalid ranking settings.');
  const { primaryTextColor, secondaryTextColor, barColor, trackColor, ...appearance } = ranking.style;
  if (![primaryTextColor, secondaryTextColor, barColor, trackColor].every(optionalColor)
    || Object.keys(appearance).length !== 3) throw new Error('Invalid ranking color overrides.');
  parseRankingCreative({
    ...ranking, schemaVersion: 1, layout: { horizontalPadding: 30, verticalPadding: 28, sectionSpacing: 24, ...ranking.layout },
    style: { ...appearance, backgroundColor: tokens.backgroundColor, primaryTextColor: primaryTextColor ?? tokens.primaryTextColor,
      secondaryTextColor: secondaryTextColor ?? tokens.secondaryTextColor, barColor: barColor ?? tokens.accentColor,
      trackColor: trackColor ?? defaultRankingCreative.style.trackColor },
  });
}

export function parseCompositionCreative(value: unknown, legacyDuration = 24): CompositionCreative {
  if (!record(value)) throw new Error('Invalid creative configuration.');
  if (value.schemaVersion === 3) {
    const { motion, ...base } = value;
    assertMotion(motion);
    const composition = { ...base, schemaVersion: 2 };
    assertComposition(composition);
    return { ...composition, schemaVersion: 3, motion };
  }
  if (value.schemaVersion === 1 || value.schemaVersion === 2) {
    const composition = value.schemaVersion === 1 ? migrateRanking(parseRankingCreative(value)) : value;
    assertComposition(composition);
    const motion = legacyMotion(legacyDuration);
    assertMotion(motion);
    return { ...composition, schemaVersion: 3, motion };
  }
  throw new Error('Unsupported creative schema version.');
}
