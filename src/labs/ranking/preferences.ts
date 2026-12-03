import { defaultCompositionCreative, parseCompositionCreative, type CompositionCreative } from '../../components/composition/creative';
import { populationEpisode as episode } from '../../episodes/population-history';

const storageKey = `worldframe:ranking-lab:${episode.id}:preferences`;
export const episodeTextLimits = { title: 240, subtitle: 400 } as const;
interface Preferences {
  creative: CompositionCreative;
  episodeContent: { title: string; subtitle: string };
  loop: boolean;
}

export const defaultPreferences: Preferences = {
  creative: defaultCompositionCreative,
  episodeContent: episode.content,
  loop: false,
};
export const serializedDefaults = JSON.stringify(defaultPreferences);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readPreferences(): { values: Preferences; warning: string | null } {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === null) return { values: defaultPreferences, warning: null };
    const parsed: unknown = JSON.parse(saved);
    if (!isRecord(parsed)) throw new Error('Invalid preferences.');
    const { creative, episodeContent, duration, loop } = parsed;
    if (!isRecord(episodeContent) || typeof episodeContent.title !== 'string'
      || episodeContent.title.length > episodeTextLimits.title || typeof episodeContent.subtitle !== 'string'
      || episodeContent.subtitle.length > episodeTextLimits.subtitle || typeof loop !== 'boolean') {
      throw new Error('Invalid preferences.');
    }
    if (duration !== undefined && (typeof duration !== 'number'
      || duration < episode.duration.min || duration > episode.duration.max
      || (duration - episode.duration.min) % episode.duration.step !== 0)) throw new Error('Invalid saved duration.');
    return {
      values: { creative: parseCompositionCreative(creative, duration), episodeContent: {
        title: episodeContent.title, subtitle: episodeContent.subtitle,
      }, loop },
      warning: null,
    };
  } catch {
    return { values: defaultPreferences, warning: 'Saved settings could not be loaded. Defaults are in use.' };
  }
}

export function writePreferences(serialized: string) {
  if (serialized === serializedDefaults) window.localStorage.removeItem(storageKey);
  else window.localStorage.setItem(storageKey, serialized);
}
