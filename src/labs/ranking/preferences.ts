import { defaultCompositionCreative, parseCompositionCreative, type CompositionCreative } from '../../components/composition/creative';
import { populationEpisode as episode } from '../../episodes/population-history';

const storageKey = `worldframe:ranking-lab:${episode.id}:preferences`;
export const episodeTextLimits = { title: 240, subtitle: 400 } as const;
interface Preferences {
  creative: CompositionCreative;
  episodeContent: { title: string; subtitle: string };
  loop: boolean;
  artwork?: 'editorial';
}

export const classicPreferences: Preferences = {
  creative: defaultCompositionCreative,
  episodeContent: episode.content,
  loop: false,
};

// Standalone sandbox preset; neither template creation nor schema migrations use it.
const base = defaultCompositionCreative;
export const editorialRankingCreative: CompositionCreative = {
  ...base,
  tokens: { ...base.tokens, backgroundColor: '#262626', primaryTextColor: '#f5f5f5',
    secondaryTextColor: '#bdbdbd', accentColor: '#c4c4c4' },
  stack: {
    ...base.stack,
    order: ['brand', 'editorial', 'ranking', 'time', 'source'],
    horizontalPadding: 26,
    verticalPadding: 24,
    spacing: 16,
    components: {
      ...base.stack.components,
      brand: { ...base.stack.components.brand, visible: true },
      ranking: { ...base.stack.components.ranking, spacingBefore: 24 },
      time: { ...base.stack.components.time, spacingBefore: 20 },
      source: { ...base.stack.components.source, spacingBefore: 8 },
    },
  },
  brand: { ...base.brand, iconSize: 13, fontSize: 11, spacing: 6 },
  editorial: { ...base.editorial, fontSize: 48, fontWeight: 750, lineHeight: 100, letterSpacing: -2 },
  time: { ...base.time, fontSize: 68, fontWeight: 750 },
  source: { ...base.source, fontSize: 10, lineSpacing: 2, separator: false },
  ranking: {
    ...base.ranking,
    layout: { ...base.ranking.layout, visibleRows: 5, barHeight: 20, rowSpacing: 13, internalSpacing: 7 },
    visibility: { ...base.ranking.visibility, rank: false },
    style: { ...base.ranking.style, barCornerRadius: 9, trackOpacity: 70 },
    typography: { ...base.ranking.typography, nameSize: 16, nameWeight: 700, valueSize: 15, valueWeight: 700 },
  },
};

export const defaultPreferences: Preferences = {
  creative: editorialRankingCreative,
  episodeContent: { title: "The world's population", subtitle: '' },
  loop: false,
  artwork: 'editorial',
};
export const serializedDefaults = JSON.stringify(defaultPreferences);
export const serializedClassicDefaults = JSON.stringify(classicPreferences);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readPreferences(): { values: Preferences; warning: string | null } {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === null) return { values: defaultPreferences, warning: null };
    const parsed: unknown = JSON.parse(saved);
    if (!isRecord(parsed)) throw new Error('Invalid preferences.');
    const { creative, episodeContent, duration, loop, artwork } = parsed;
    if (!isRecord(episodeContent) || typeof episodeContent.title !== 'string'
      || episodeContent.title.length > episodeTextLimits.title || typeof episodeContent.subtitle !== 'string'
      || episodeContent.subtitle.length > episodeTextLimits.subtitle || typeof loop !== 'boolean'
      || (artwork !== undefined && artwork !== 'editorial')) {
      throw new Error('Invalid preferences.');
    }
    if (duration !== undefined && (typeof duration !== 'number'
      || duration < episode.duration.min || duration > episode.duration.max
      || (duration - episode.duration.min) % episode.duration.step !== 0)) throw new Error('Invalid saved duration.');
    return {
      values: { creative: parseCompositionCreative(creative, duration), episodeContent: {
        title: episodeContent.title, subtitle: episodeContent.subtitle,
      }, loop, artwork },
      warning: null,
    };
  } catch {
    return { values: defaultPreferences, warning: 'Saved settings could not be loaded. Defaults are in use.' };
  }
}

export function writePreferences(serialized: string) {
  // Keep the classic baseline in storage so a reload does not treat it as a new sandbox.
  if (serialized === serializedDefaults) window.localStorage.removeItem(storageKey);
  else window.localStorage.setItem(storageKey, serialized);
}
