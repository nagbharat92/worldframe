export const colorRoles = Object.freeze([
  'background', 'foreground', 'secondaryForeground', 'primaryAccent', 'secondaryAccent', 'dataFill', 'dataTrack',
  'highlight', 'stickerSurface', 'stickerForeground', 'subtleSurface', 'divider',
] as const);

export type ColorRole = typeof colorRoles[number];
export type Palette = Record<ColorRole, string>;

export const typographyRoles = Object.freeze([
  'display', 'section', 'supporting', 'entity', 'value', 'time', 'attribution', 'signature',
] as const);

export type TypographyRole = typeof typographyRoles[number];
export type FontId = 'fraunces' | 'manrope';
export type TypeStyle = {
  font: FontId;
  weight: number;
  size: number;
  lineHeight: number;
  letterSpacing: number;
  alignment: 'start' | 'center' | 'end';
  width: number;
  color: ColorRole;
  wrap: boolean;
  tabular: boolean;
};
export type Typography = Record<TypographyRole, TypeStyle>;
export type Treatment = {
  kind: 'plain' | 'sticker' | 'highlight' | 'outline' | 'mixed';
  surface: ColorRole;
  foreground: ColorRole;
  padding: number;
  outline: number;
  rotation: number;
};
export type Form = {
  radius: number;
  proportion: number;
  strokeWidth: number;
  stroke: ColorRole;
  fill: ColorRole;
  padding: number;
  spacing: number;
};

export type AssetValues = { palette: Palette; typography: Typography; treatment: Treatment; form: Form };
export type AssetKind = keyof AssetValues;
type AssetFields<K extends AssetKind> = { formatVersion: 1; kind: K; id: string; name: string; value: AssetValues[K] };
export type BrandAsset<K extends AssetKind = AssetKind> = {
  [Kind in K]: AssetFields<Kind> & ({ state: 'draft' } | { state: 'approved'; version: number; versionId: string });
}[K];
export type DraftBrandAsset<K extends AssetKind = AssetKind> = Extract<BrandAsset<K>, { state: 'draft' }>;

type Bounds = Readonly<{ min: number; max: number }>;
const bounds = (min: number, max: number): Bounds => Object.freeze({ min, max });
export const brandBounds = Object.freeze({
  fontWeight: Object.freeze({ fraunces: bounds(100, 900), manrope: bounds(200, 800) }),
  typography: Object.freeze({ size: bounds(8, 120), lineHeight: bounds(0.8, 2), letterSpacing: bounds(-4, 12), width: bounds(24, 360) }),
  treatment: Object.freeze({ padding: bounds(0, 32), outline: bounds(0, 8), rotation: bounds(-15, 15) }),
  form: Object.freeze({ radius: bounds(0, 64), proportion: bounds(0.25, 2), strokeWidth: bounds(0, 8), padding: bounds(0, 32), spacing: bounds(0, 32) }),
});
export const brandNameLimit = 80;

const commonKeys = ['formatVersion', 'kind', 'id', 'name', 'state', 'value'];
const typeStyleKeys = ['font', 'weight', 'size', 'lineHeight', 'letterSpacing', 'alignment', 'width', 'color', 'wrap', 'tabular'];
const kinds = ['palette', 'typography', 'treatment', 'form'] as const satisfies readonly AssetKind[];

function jsonRecord(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${path} must be a JSON object.`);
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw new Error(`${path} must be a plain JSON object.`);
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== 'string' || !descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) {
      throw new Error(`${path} must contain only enumerable JSON fields.`);
    }
  }
  return value as Record<string, unknown>;
}

function requireFields(value: Record<string, unknown>, keys: readonly string[], path: string): void {
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) throw new Error(`${path} has an unexpected field: ${key}.`);
  }
  for (const key of keys) {
    if (!Object.hasOwn(value, key)) throw new Error(`${path} is missing the field: ${key}.`);
  }
}

function oneOf<T extends string>(value: unknown, choices: readonly T[], path: string): T {
  if (typeof value === 'string') {
    const match = choices.find(choice => choice === value);
    if (match !== undefined) return match;
  }
  throw new Error(`${path} must be one of: ${choices.join(', ')}.`);
}

function numeric(value: unknown, { min, max }: Bounds, path: string, integer = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max
    || (integer && !Number.isSafeInteger(value))) {
    throw new Error(`${path} must be ${integer ? 'an integer' : 'a number'} from ${min} to ${max}.`);
  }
  return value;
}

function boolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`${path} must be a boolean.`);
  return value;
}

function parseId(value: unknown, label: string): string {
  // Generated IDs are UUIDs; seed and imported IDs may be portable path segments.
  if (typeof value !== 'string' || value.length > 128 || !/^[a-z0-9]/i.test(value) || /[^a-z0-9_-]/i.test(value)) {
    throw new Error(`Invalid ${label} ID; use 1–128 URL-safe letters, digits, hyphens or underscores, starting with a letter or digit.`);
  }
  if (Object.hasOwn(Object.prototype, value)) throw new Error(`Invalid ${label} ID; this name is reserved.`);
  return value;
}

function parseName(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > brandNameLimit || /[\u0000-\u001f\u007f-\u009f]/.test(value)) {
    throw new Error(`Use a brand asset name of 1–${brandNameLimit} characters without control characters.`);
  }
  return value;
}

function parsePalette(raw: unknown): Palette {
  const source = jsonRecord(raw, 'Palette');
  requireFields(source, colorRoles, 'Palette');
  const palette = {} as Palette;
  for (const role of colorRoles) {
    const value = source[role];
    if (typeof value !== 'string' || value.length !== 7 || !/^#[0-9a-f]{6}$/i.test(value)) {
      throw new Error(`Palette.${role} must be a six-digit hex color (#RRGGBB).`);
    }
    palette[role] = value;
  }
  return palette;
}

function parseTypography(raw: unknown): Typography {
  const source = jsonRecord(raw, 'Typography');
  requireFields(source, typographyRoles, 'Typography');
  const typography = {} as Typography;
  const { fontWeight, typography: limits } = brandBounds;
  for (const role of typographyRoles) {
    const path = `Typography.${role}`;
    const style = jsonRecord(source[role], path);
    requireFields(style, typeStyleKeys, path);
    const font = oneOf(style.font, ['fraunces', 'manrope'], `${path}.font`);
    typography[role] = {
      font,
      weight: numeric(style.weight, fontWeight[font], `${path}.weight`, true),
      size: numeric(style.size, limits.size, `${path}.size`),
      lineHeight: numeric(style.lineHeight, limits.lineHeight, `${path}.lineHeight`),
      letterSpacing: numeric(style.letterSpacing, limits.letterSpacing, `${path}.letterSpacing`),
      alignment: oneOf(style.alignment, ['start', 'center', 'end'], `${path}.alignment`),
      width: numeric(style.width, limits.width, `${path}.width`),
      color: oneOf(style.color, colorRoles, `${path}.color`),
      wrap: boolean(style.wrap, `${path}.wrap`),
      tabular: boolean(style.tabular, `${path}.tabular`),
    };
  }
  return typography;
}

function parseTreatment(raw: unknown): Treatment {
  const source = jsonRecord(raw, 'Treatment');
  requireFields(source, ['kind', 'surface', 'foreground', 'padding', 'outline', 'rotation'], 'Treatment');
  const limits = brandBounds.treatment;
  return {
    kind: oneOf(source.kind, ['plain', 'sticker', 'highlight', 'outline', 'mixed'], 'Treatment.kind'),
    surface: oneOf(source.surface, colorRoles, 'Treatment.surface'),
    foreground: oneOf(source.foreground, colorRoles, 'Treatment.foreground'),
    padding: numeric(source.padding, limits.padding, 'Treatment.padding'),
    outline: numeric(source.outline, limits.outline, 'Treatment.outline'),
    rotation: numeric(source.rotation, limits.rotation, 'Treatment.rotation'),
  };
}

function parseForm(raw: unknown): Form {
  const source = jsonRecord(raw, 'Form');
  requireFields(source, ['radius', 'proportion', 'strokeWidth', 'stroke', 'fill', 'padding', 'spacing'], 'Form');
  const limits = brandBounds.form;
  return {
    radius: numeric(source.radius, limits.radius, 'Form.radius'),
    proportion: numeric(source.proportion, limits.proportion, 'Form.proportion'),
    strokeWidth: numeric(source.strokeWidth, limits.strokeWidth, 'Form.strokeWidth'),
    stroke: oneOf(source.stroke, colorRoles, 'Form.stroke'),
    fill: oneOf(source.fill, colorRoles, 'Form.fill'),
    padding: numeric(source.padding, limits.padding, 'Form.padding'),
    spacing: numeric(source.spacing, limits.spacing, 'Form.spacing'),
  };
}

function freezeTree<T extends object>(value: T): T {
  for (const child of Object.values(value)) {
    if (typeof child === 'object' && child !== null) freezeTree(child);
  }
  return Object.freeze(value);
}

export function parseBrandAsset(raw: unknown): BrandAsset {
  const source = jsonRecord(raw, 'Brand asset');
  if (!Object.hasOwn(source, 'formatVersion') || source.formatVersion !== 1) throw new Error('Unsupported brand asset format version.');
  const state = oneOf(Object.hasOwn(source, 'state') ? source.state : undefined, ['draft', 'approved'], 'Brand asset state');
  requireFields(source, state === 'draft' ? commonKeys : [...commonKeys, 'version', 'versionId'], 'Brand asset');
  const kind = oneOf(source.kind, kinds, 'Brand asset kind');
  const id = parseId(source.id, 'asset');
  const name = parseName(source.name);
  const common = { formatVersion: 1 as const, id, name, state: 'draft' as const };
  let draft: DraftBrandAsset;
  switch (kind) {
    case 'palette': draft = { ...common, kind, value: parsePalette(source.value) }; break;
    case 'typography': draft = { ...common, kind, value: parseTypography(source.value) }; break;
    case 'treatment': draft = { ...common, kind, value: parseTreatment(source.value) }; break;
    case 'form': draft = { ...common, kind, value: parseForm(source.value) }; break;
  }
  if (state === 'draft') return draft;

  const versionId = parseId(source.versionId, 'version');
  if (id === versionId || versionId.toLowerCase() === 'draft') throw new Error('Use an independent, non-draft version ID.');
  const version = numeric(source.version, { min: 1, max: Number.MAX_SAFE_INTEGER }, 'Brand asset version', true);
  return freezeTree({ ...draft, state, versionId, version });
}

export function brandKey(asset: BrandAsset): string {
  return asset.state === 'draft' ? asset.id : `${asset.id}/${asset.versionId}`;
}

export function createBrandAsset<K extends AssetKind>(kind: K, name: string, value: AssetValues[K]): DraftBrandAsset<K> {
  return parseBrandAsset({
    formatVersion: 1, kind, id: crypto.randomUUID(), name: parseName(name).trim(), state: 'draft', value,
  }) as DraftBrandAsset<K>;
}

function sameJSON(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (typeof left !== 'object' || left === null || typeof right !== 'object' || right === null) return false;
  const a = left as Record<string, unknown>;
  const b = right as Record<string, unknown>;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && sameJSON(a[key], b[key]));
}

function isNewRecord(records: readonly BrandAsset[], incoming: BrandAsset): boolean {
  let isNew = true;
  const key = brandKey(incoming);
  for (const record of records) {
    if (record.id === incoming.id && record.kind !== incoming.kind) {
      throw new Error('This asset ID belongs to another kind.');
    }
    if (brandKey(record) === key) {
      if (!sameJSON(record, incoming)) {
        throw new Error(incoming.state === 'draft' ? 'This asset already has a different draft.' : 'This version ID already has different content.');
      }
      isNew = false;
    } else if (record.state === 'approved' && incoming.state === 'approved') {
      if (record.versionId === incoming.versionId) throw new Error('This version ID belongs to another asset.');
      if (record.id === incoming.id && record.version === incoming.version) throw new Error('This asset already has that version number.');
    }
  }
  return isNew;
}

export function importBrandAsset(records: BrandAsset[], raw: unknown): BrandAsset[] {
  const asset = parseBrandAsset(raw);
  return isNewRecord(records, asset) ? [...records, asset] : records;
}

export function approveBrandAsset(records: BrandAsset[], draft: BrandAsset): BrandAsset[] {
  const candidate = parseBrandAsset(draft);
  if (candidate.state !== 'draft') throw new Error('Only a draft brand asset can be approved.');
  const index = records.findIndex(asset => asset.state === 'draft' && asset.id === candidate.id && asset.kind === candidate.kind);
  if (index < 0) throw new Error('Brand asset draft not found.');
  const latest = records.reduce((version, asset) => asset.state === 'approved' && asset.id === candidate.id
    ? Math.max(version, asset.version) : version, 0);
  if (latest === Number.MAX_SAFE_INTEGER) throw new Error('No more version numbers are available for this asset.');
  const snapshot = parseBrandAsset({ ...candidate, state: 'approved', version: latest + 1, versionId: crypto.randomUUID() });
  if (!isNewRecord(records, snapshot)) throw new Error('A new version ID could not be allocated.');
  return records.map((asset, row) => row === index ? snapshot : asset);
}

export function reviseBrandAsset(records: BrandAsset[], approved: BrandAsset): BrandAsset[] {
  if (approved.state !== 'approved') throw new Error('Only an approved brand asset can be revised.');
  const snapshot = records.find(asset => asset.state === 'approved' && asset.kind === approved.kind
    && asset.id === approved.id && asset.versionId === approved.versionId);
  if (snapshot?.state !== 'approved') throw new Error('Approved brand asset version not found.');
  if (records.some(asset => asset.id === snapshot.id && asset.state === 'draft')) throw new Error('This asset already has a draft.');
  const { version: _version, versionId: _versionId, ...common } = snapshot;
  return [...records, parseBrandAsset({ ...common, state: 'draft' })];
}
