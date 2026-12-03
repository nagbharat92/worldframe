import { defaultCompositionCreative, parseCompositionCreative,
  type CompositionCreative } from '../components/composition/creative.ts';

type TemplateFields = {
  formatVersion: 1;
  creativeSchemaVersion: 3;
  templateId: string;
  name: string;
  engine: 'ranking';
  createdAt: string;
  modifiedAt: string;
  creative: CompositionCreative;
  output: { width: 1080; height: 1920 };
};

export type DraftTemplate = TemplateFields & { state: 'draft' };
export type ApprovedTemplate = TemplateFields & { state: 'approved'; versionId: string; version: number; approvedAt: string };
export type TemplateRecord = DraftTemplate | ApprovedTemplate;
export type TemplateLibrary = { records: TemplateRecord[]; recoveredLegacy: boolean };

export const templateNameLimit = 80;
export const emptyLibrary: TemplateLibrary = { records: [], recoveredLegacy: false };
Object.freeze(emptyLibrary.records);
Object.freeze(emptyLibrary);

const output: TemplateFields['output'] = { width: 1080, height: 1920 };
const commonKeys = [
  'formatVersion', 'creativeSchemaVersion', 'templateId', 'name', 'engine', 'createdAt', 'modifiedAt',
  'creative', 'output', 'state',
];

export function templateKey(record: TemplateRecord): string {
  return `${record.templateId}/${record.state === 'draft' ? 'draft' : record.versionId}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasJSONProperties(value: object, keys: (string | symbol)[]) {
  return keys.every(key => {
    if (typeof key !== 'string') return false;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor?.enumerable === true && Object.hasOwn(descriptor, 'value');
  });
}

function isJSONArray(value: unknown): value is unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return false;
  const keys = Reflect.ownKeys(value).filter(key => key !== 'length');
  return keys.length === value.length && keys.every((key, index) => key === String(index))
    && hasJSONProperties(value, keys);
}

function isJSON(value: unknown, depth = 0): boolean {
  // The creative schema is shallow. Bound recursion for malformed or cyclic inputs.
  if (depth > 12) return false;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (isJSONArray(value)) return value.every(item => isJSON(item, depth + 1));
  if (!isObject(value) || !hasJSONProperties(value, Reflect.ownKeys(value))) return false;
  return Object.values(value).every(item => isJSON(item, depth + 1));
}

function hasKeys(value: Record<string, unknown>, keys: string[]) {
  const ownKeys = Reflect.ownKeys(value);
  return ownKeys.length === keys.length && hasJSONProperties(value, ownKeys)
    && keys.every(key => Object.hasOwn(value, key));
}

function normalizeName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > templateNameLimit || /[\u0000-\u001f\u007f-\u009f]/.test(name)) {
    throw new Error(`Use a template name of 1-${templateNameLimit} characters without control characters.`);
  }
  return name;
}

// Portable IDs are case-sensitive URL path segments (1-128 ASCII letters, digits, "_" or "-",
// starting with a letter or digit). New IDs are UUIDs; "draft" is reserved as a version ID.
function parseId(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length > 128 || !/^[a-z0-9]/i.test(value)
    || /[^a-z0-9_-]/i.test(value)) throw new Error(`Invalid ${label} ID.`);
  return value;
}

function parseDate(value: unknown, label: string): string {
  const parts = typeof value === 'string' && /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,3}))?Z$/.exec(value);
  if (!parts) throw new Error(`Invalid ${label}; use a UTC ISO timestamp.`);
  const date = `${parts[1]}.${(parts[2] ?? '').padEnd(3, '0')}Z`;
  const time = new Date(date);
  if (!Number.isFinite(time.getTime()) || time.toISOString() !== date) throw new Error(`Invalid ${label}.`);
  return date;
}

function parseCreative(raw: unknown, schemaVersion: number): CompositionCreative {
  if (!isObject(raw) || !isJSON(raw)) throw new Error('Creative settings must be portable JSON.');
  if (raw.schemaVersion !== schemaVersion) throw new Error('Creative schema versions do not match.');
  return structuredClone(parseCompositionCreative(raw));
}

function freezeTree(value: object): void {
  for (const child of Object.values(value)) {
    if (typeof child === 'object' && child !== null) freezeTree(child);
  }
  Object.freeze(value);
}

export function parseTemplate(raw: unknown): TemplateRecord {
  if (!isObject(raw) || !hasJSONProperties(raw, Reflect.ownKeys(raw))) throw new Error('Invalid template object.');
  if (raw.formatVersion !== 1) throw new Error('Unsupported template format version.');
  if (raw.state !== 'draft' && raw.state !== 'approved') throw new Error('Invalid template state.');
  const approved = raw.state === 'approved';
  if (!hasKeys(raw, approved ? [...commonKeys, 'versionId', 'version', 'approvedAt'] : commonKeys)) {
    throw new Error('Unexpected or missing template fields.');
  }
  if (raw.engine !== 'ranking') throw new Error('Only the ranking engine is supported.');
  if (!isObject(raw.output) || !hasKeys(raw.output, ['width', 'height'])
    || raw.output.width !== 1080 || raw.output.height !== 1920) throw new Error('Template output must be 1080 x 1920.');
  const schema = raw.creativeSchemaVersion;
  // Legacy creative settings may migrate only as drafts. Older approved snapshots are unsupported.
  if (approved && schema !== 3) throw new Error('Approved templates must use creative schema 3; older approvals cannot migrate.');
  if (schema !== 1 && schema !== 2 && schema !== 3) throw new Error('Unsupported creative schema version.');
  const templateId = parseId(raw.templateId, 'template');
  const name = normalizeName(raw.name);
  const createdAt = parseDate(raw.createdAt, 'creation date');
  const modifiedAt = parseDate(raw.modifiedAt, 'modification date');
  if (modifiedAt < createdAt) throw new Error('The modification date precedes creation.');
  const common: TemplateFields = {
    formatVersion: 1, creativeSchemaVersion: 3, templateId, name, engine: 'ranking', createdAt, modifiedAt,
    creative: parseCreative(raw.creative, schema), output: { ...output },
  };
  if (!approved) return { ...common, state: 'draft' };
  const versionId = parseId(raw.versionId, 'version');
  if (versionId === 'draft' || versionId === templateId) throw new Error('Use an independent, non-draft version ID.');
  const { version } = raw;
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) {
    throw new Error('Version number must be a positive safe integer.');
  }
  const approvedAt = parseDate(raw.approvedAt, 'approval date');
  if (approvedAt < modifiedAt) throw new Error('The approval date precedes modification.');
  const snapshot: ApprovedTemplate = { ...common, state: 'approved', versionId, version, approvedAt };
  freezeTree(snapshot);
  return snapshot;
}

function sameJSON(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((item, index) => sameJSON(item, right[index]));
  }
  if (!isObject(left) || !isObject(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length
    && keys.every(key => Object.hasOwn(right, key) && sameJSON(left[key], right[key]));
}

function isNewRecord(records: TemplateRecord[], record: TemplateRecord): boolean {
  const key = templateKey(record);
  for (const existing of records) {
    if (templateKey(existing) === key) {
      if (sameJSON(existing, record)) return false;
      throw new Error(record.state === 'draft' ? 'This template already has a different draft.' : 'This version ID already exists with different content.');
    }
    if (existing.state === 'approved' && record.state === 'approved') {
      if (existing.versionId === record.versionId) throw new Error('This version ID belongs to another template.');
      if (existing.templateId === record.templateId && existing.version === record.version) {
        throw new Error('This template version number already exists.');
      }
    }
  }
  return true;
}

export function parseLibrary(raw: unknown): TemplateLibrary {
  if (!isObject(raw) || !hasKeys(raw, ['records', 'recoveredLegacy'])
    || !isJSONArray(raw.records) || typeof raw.recoveredLegacy !== 'boolean') {
    throw new Error('Invalid template library.');
  }
  const records: TemplateRecord[] = [];
  for (const item of raw.records) {
    const record = parseTemplate(item);
    if (isNewRecord(records, record)) records.push(record);
  }
  return { records, recoveredLegacy: raw.recoveredLegacy };
}

export function importTemplate(library: TemplateLibrary, raw: unknown): TemplateLibrary {
  const record = parseTemplate(raw);
  return isNewRecord(library.records, record) ? { ...library, records: [...library.records, record] } : library;
}

export function createDraft(name: string, creative: CompositionCreative = defaultCompositionCreative): DraftTemplate {
  const now = new Date().toISOString();
  return {
    formatVersion: 1, creativeSchemaVersion: 3, templateId: crypto.randomUUID(), name: normalizeName(name),
    engine: 'ranking', createdAt: now, modifiedAt: now, creative: parseCreative(creative, 3),
    output: { ...output }, state: 'draft',
  };
}

function getDraft(library: TemplateLibrary, templateId: string): DraftTemplate {
  const draft = library.records.find(record => record.state === 'draft' && record.templateId === templateId);
  if (draft?.state !== 'draft') throw new Error('Template draft not found.');
  return draft;
}

function updatedAt(record: TemplateRecord) {
  const now = new Date().toISOString();
  const previous = record.state === 'approved' ? record.approvedAt : record.modifiedAt;
  return now < previous ? previous : now;
}

function replaceDraft(library: TemplateLibrary, draft: DraftTemplate, replacement?: TemplateRecord): TemplateLibrary {
  return { ...library, records: library.records.flatMap(record => record !== draft ? [record] : replacement ? [replacement] : []) };
}

export function saveDraft(library: TemplateLibrary, templateId: string, creative: CompositionCreative): TemplateLibrary {
  const draft = getDraft(library, templateId);
  return replaceDraft(library, draft, { ...draft, creative: parseCreative(creative, 3), modifiedAt: updatedAt(draft) });
}

export function renameDraft(library: TemplateLibrary, templateId: string, name: string): TemplateLibrary {
  const draft = getDraft(library, templateId);
  const normalized = normalizeName(name);
  return normalized === draft.name ? library : replaceDraft(library, draft, {
    ...draft, name: normalized, modifiedAt: updatedAt(draft),
  });
}

export function deleteDraft(library: TemplateLibrary, templateId: string): TemplateLibrary {
  return replaceDraft(library, getDraft(library, templateId));
}

export function duplicateTemplate(library: TemplateLibrary, record: TemplateRecord, name?: string): TemplateLibrary {
  const suffix = ' copy';
  const draft = createDraft(name ?? `${record.name.slice(0, templateNameLimit - suffix.length).trimEnd()}${suffix}`, record.creative);
  return { ...library, records: [...library.records, draft] };
}

export function reviseTemplate(library: TemplateLibrary, approved: ApprovedTemplate): TemplateLibrary {
  const snapshot = library.records.find((record): record is ApprovedTemplate => record.state === 'approved'
    && record.templateId === approved.templateId && record.versionId === approved.versionId);
  if (!snapshot) throw new Error('Approved template version not found.');
  if (library.records.some(record => record.state === 'draft' && record.templateId === snapshot.templateId)) {
    throw new Error('This template already has a draft.');
  }
  const { versionId: _versionId, version: _version, approvedAt: _approvedAt, ...common } = snapshot;
  const draft: DraftTemplate = { ...common, state: 'draft', modifiedAt: updatedAt(snapshot),
    creative: structuredClone(snapshot.creative), output: { ...snapshot.output } };
  return { ...library, records: [...library.records, draft] };
}

export function approveDraft(library: TemplateLibrary, templateId: string): TemplateLibrary {
  const draft = getDraft(library, templateId);
  const lastVersion = library.records.reduce((latest, record) => record.state === 'approved' && record.templateId === templateId
    ? Math.max(latest, record.version) : latest, 0);
  if (lastVersion === Number.MAX_SAFE_INTEGER) throw new Error('No more version numbers are available for this template.');
  const approvedAt = updatedAt(draft);
  const snapshot = parseTemplate({
    ...draft, state: 'approved', versionId: crypto.randomUUID(), version: lastVersion + 1,
    modifiedAt: approvedAt, approvedAt,
  });
  isNewRecord(library.records, snapshot);
  return replaceDraft(library, draft, snapshot);
}
