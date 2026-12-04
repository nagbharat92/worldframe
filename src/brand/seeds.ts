import { parseBrandAsset, type AssetKind, type AssetValues, type BrandAsset, type TypeStyle, type Typography } from './assets.ts';

function seedDraft<K extends AssetKind>(kind: K, id: string, name: string, value: AssetValues[K]): BrandAsset<K> {
  return parseBrandAsset({ formatVersion: 1, kind, id, name, state: 'draft', value }) as BrandAsset<K>;
}

// Fixed exploratory swatches: background, foreground, primary, secondary, track.
const paletteRows = [
  ['matcha', 'Matcha', '#F1F2E5', '#174F3B', '#82AD75', '#ACC6B5', '#D8E4CB'],
  ['butter', 'Butter', '#FAF5DC', '#38391F', '#F3E66B', '#D9BC66', '#E8D8A3'],
  ['blue-hour', 'Blue Hour', '#E0EFF8', '#193D5C', '#83C5E8', '#A6B5DD', '#B4D5E8'],
  ['peach', 'Peach', '#FBE8DF', '#713D32', '#E89B83', '#D8A9A0', '#F1C5B3'],
  ['lilac', 'Lilac', '#F0EAF8', '#493660', '#AE9AD9', '#BEB5DC', '#D9CBEA'],
  ['rose', 'Rose', '#F9E7EB', '#692F48', '#DB91AB', '#D5A5B8', '#EEC3D0'],
  ['lagoon', 'Lagoon', '#DFF0EC', '#174F51', '#6AB7AF', '#90C9D0', '#B3DCD5'],
  ['terracotta', 'Terracotta', '#F2E5D6', '#663E2C', '#CB8B6D', '#C3A38B', '#E4C4AC'],
  ['pistachio', 'Pistachio', '#EAF0D4', '#384B28', '#A4C373', '#BCC99C', '#CFDFAB'],
  ['periwinkle', 'Periwinkle', '#D6E4FA', '#283B63', '#8F9FE1', '#C5B4F3', '#BFCFED'],
  ['lemon', 'Lemon', '#F9F28C', '#34351E', '#D8E89B', '#FCF6EB', '#E5D96E'],
  ['ink-and-candy', 'Ink & Candy', '#272824', '#FAF6EB', '#F582C1', '#B9E7A4', '#454740'],
] as const;

function blend(from: string, to: string, toward: number): string {
  return '#' + [1, 3, 5].map(offset => {
    const a = Number.parseInt(from.slice(offset, offset + 2), 16);
    const b = Number.parseInt(to.slice(offset, offset + 2), 16);
    return Math.round(a + (b - a) * toward).toString(16).padStart(2, '0');
  }).join('').toUpperCase();
}

export const paletteSeeds: BrandAsset<'palette'>[] = paletteRows.map(
  ([id, name, background, foreground, primaryAccent, secondaryAccent, dataTrack]) =>
    seedDraft('palette', id, name, {
      background,
      foreground,
      secondaryForeground: blend(foreground, background, 0.15),
      primaryAccent,
      secondaryAccent,
      dataFill: primaryAccent,
      dataTrack,
      highlight: secondaryAccent,
      stickerSurface: primaryAccent,
      stickerForeground: id === 'ink-and-candy' ? background : blend(foreground, '#000000', 0.4),
      subtleSurface: blend(background, dataTrack, 0.45),
      divider: blend(background, foreground, 0.28),
    }),
);

function style(overrides: Partial<TypeStyle>): TypeStyle {
  return {
    font: 'manrope', weight: 600, size: 14, lineHeight: 1.2, letterSpacing: 0,
    alignment: 'start', width: 312, color: 'foreground', wrap: true, tabular: false, ...overrides,
  };
}

function editorialAssets(overrides: Partial<Typography> = {}): Typography {
  return {
    display: style({ font: 'fraunces', weight: 800, size: 58, lineHeight: 0.92, letterSpacing: -2.4 }),
    section: style({ font: 'fraunces', weight: 700, size: 27, lineHeight: 1.05, letterSpacing: -0.5 }),
    supporting: style({ weight: 500, size: 16, lineHeight: 1.4, width: 290, color: 'secondaryForeground' }),
    entity: style({ weight: 700, size: 13, width: 130, wrap: false }),
    value: style({ weight: 800, size: 14, alignment: 'end', width: 98, wrap: false, tabular: true }),
    time: style({ weight: 800, size: 22, letterSpacing: -0.4, width: 112, wrap: false, tabular: true }),
    attribution: style({ weight: 600, size: 11, lineHeight: 1.3, color: 'secondaryForeground' }),
    signature: style({ weight: 800, size: 12, letterSpacing: 0.7, width: 240, wrap: false }),
    ...overrides,
  };
}

export const typeSeeds: BrandAsset<'typography'>[] = [
  seedDraft('typography', 'editorial-serif', 'Editorial Serif', editorialAssets()),
  seedDraft('typography', 'contemporary-sans', 'Contemporary Sans', editorialAssets({
    display: style({ weight: 800, size: 55, lineHeight: 0.96, letterSpacing: -3.2 }),
    section: style({ weight: 800, size: 26, lineHeight: 1.08, letterSpacing: -0.9 }),
    supporting: style({ weight: 400, size: 16, lineHeight: 1.45, width: 290, color: 'secondaryForeground' }),
  })),
  seedDraft('typography', 'mixed-editorial', 'Mixed Editorial', editorialAssets({
    display: style({ font: 'fraunces', weight: 550, size: 60, lineHeight: 0.94, letterSpacing: -2 }),
    section: style({ weight: 800, size: 24, lineHeight: 1.08, letterSpacing: -0.5 }),
    supporting: style({ font: 'fraunces', weight: 450, size: 17, lineHeight: 1.35, width: 290, color: 'secondaryForeground' }),
    signature: style({ font: 'fraunces', weight: 700, size: 13, letterSpacing: 0.4, width: 240, wrap: false }),
  })),
];

export const treatmentSeeds: BrandAsset<'treatment'>[] = [
  seedDraft('treatment', 'provisional-sticker', 'Provisional Die-cut Sticker', {
    kind: 'sticker', surface: 'stickerSurface', foreground: 'stickerForeground', padding: 5, outline: 0, rotation: 0,
  }),
];

export const formSeeds: BrandAsset<'form'>[] = [
  seedDraft('form', 'provisional-soft-forms', 'Provisional Soft Forms', {
    radius: 14, proportion: 1, strokeWidth: 1, stroke: 'divider', fill: 'dataFill', padding: 12, spacing: 8,
  }),
];
