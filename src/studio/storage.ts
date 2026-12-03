import { createDraft, emptyLibrary, parseLibrary, type TemplateLibrary } from './templates';
import { readPreferences } from '../labs/ranking/preferences';

const libraryKey = 'worldframe:template-studio:library:1';
const legacyKey = 'worldframe:ranking-lab:population-history:preferences';

export function readLibrary() {
  const raw = window.localStorage.getItem(libraryKey);
  return { raw, library: raw === null ? emptyLibrary : parseLibrary(JSON.parse(raw)) };
}

export function recoverLegacy(library: TemplateLibrary) {
  if (library.recoveredLegacy || window.localStorage.getItem(legacyKey) === null) return library;
  const { values, warning } = readPreferences();
  if (warning) throw new Error('Ranking Lab settings could not be recovered. The original settings remain in browser storage.');
  return {
    records: [...library.records, createDraft('Recovered Ranking Lab', values.creative)],
    recoveredLegacy: true,
  };
}

export function writeLibrary(expected: string | null, library: TemplateLibrary) {
  if (window.localStorage.getItem(libraryKey) !== expected) {
    throw new Error('The library changed in another tab. Reload before saving. Your changes here are still open.');
  }
  const serialized = JSON.stringify(library);
  window.localStorage.setItem(libraryKey, serialized);
  return serialized;
}
