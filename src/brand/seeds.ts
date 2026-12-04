import { parseBrandAsset, type AssetKind, type AssetValues, type BrandAsset, type TypeStyle, type Typography } from './assets.ts';

function seedDraft<K extends AssetKind>(kind: K, id: string, name: string, value: AssetValues[K]): BrandAsset<K> {
  return parseBrandAsset({ formatVersion: 1, kind, id, name, state: 'draft', value }) as BrandAsset<K>;
}

// Fixed exploratory swatches: background, foreground, primary, secondary, track.
const paletteRows = [
  ['matcha', 'Matcha', '#D9E7C3', '#164435', '#59885D', '#B5CE9B', '#BCD2A4'],
  ['butter', 'Butter', '#F9EC9B', '#3A3118', '#B38A2A', '#E7CA68', '#F2DB81'],
  ['blue-hour', 'Blue Hour', '#BBD9ED', '#193651', '#4E89AE', '#92B8D7', '#A6CCE6'],
  ['peach', 'Peach', '#F7C0AC', '#542C26', '#AC5F4E', '#DF9482', '#EDAD98'],
  ['lilac', 'Lilac', '#C5B0F5', '#34224F', '#7559B1', '#A586D6', '#B6A1E5'],
  ['rose', 'Rose', '#F5C7D9', '#54253C', '#B05B80', '#DB96B0', '#EAB5CD'],
  ['lagoon', 'Lagoon', '#ADDDD3', '#174345', '#478F87', '#79B7AB', '#9BCFC4'],
  ['terracotta', 'Terracotta', '#E9B896', '#503122', '#AB6247', '#CA9371', '#DDA988'],
  ['pistachio', 'Pistachio', '#BDE9A5', '#2C4223', '#728F44', '#A3C576', '#AED58F'],
  ['periwinkle', 'Periwinkle', '#D6E4FA', '#24365D', '#7081C2', '#ACAFDE', '#C5D4F1'],
  ['lemon', 'Lemon', '#F9F28C', '#34351E', '#929D46', '#D8E89B', '#E5D96E'],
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
      stickerSurface: '#FCF6EB',
      stickerForeground: id === 'ink-and-candy' ? background : foreground,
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
    display: style({ font: 'fraunces', weight: 560, size: 55, lineHeight: 1.06, letterSpacing: -1 }),
    section: style({ weight: 650, size: 19, lineHeight: 1.2 }),
    supporting: style({ weight: 500, size: 16, lineHeight: 1.4, width: 290, color: 'secondaryForeground' }),
    entity: style({ weight: 700, size: 13, width: 130, wrap: false }),
    value: style({ weight: 800, size: 14, alignment: 'end', width: 98, wrap: false, tabular: true }),
    time: style({ weight: 650, size: 54, letterSpacing: -0.8, width: 232, wrap: false, tabular: true }),
    attribution: style({ weight: 600, size: 11, lineHeight: 1.3, color: 'secondaryForeground' }),
    signature: style({ weight: 800, size: 12, letterSpacing: 0.7, width: 240, wrap: false }),
    ...overrides,
  };
}

export const typeSeeds: BrandAsset<'typography'>[] = [
  seedDraft('typography', 'editorial-serif', 'Editorial Serif', editorialAssets()),
  seedDraft('typography', 'contemporary-sans', 'Contemporary Sans', editorialAssets({
    display: style({ weight: 720, size: 54, lineHeight: 1.08, letterSpacing: -1.35 }),
    section: style({ weight: 750, size: 19, lineHeight: 1.2 }),
    supporting: style({ weight: 400, size: 16, lineHeight: 1.45, width: 290, color: 'secondaryForeground' }),
  })),
  seedDraft('typography', 'mixed-editorial', 'Mixed Editorial', editorialAssets({
    display: style({ font: 'fraunces', weight: 440, size: 57, lineHeight: 1.06, letterSpacing: -0.6 }),
    section: style({ weight: 700, size: 19, lineHeight: 1.2 }),
    supporting: style({ font: 'fraunces', weight: 450, size: 17, lineHeight: 1.35, width: 290, color: 'secondaryForeground' }),
    signature: style({ font: 'fraunces', weight: 700, size: 13, letterSpacing: 0.4, width: 240, wrap: false }),
  })),
];

export const treatmentSeeds: BrandAsset<'treatment'>[] = [
  seedDraft('treatment', 'provisional-sticker', 'Provisional Die-cut Sticker', {
    kind: 'sticker', surface: 'stickerSurface', foreground: 'stickerForeground', padding: 8, outline: 0, rotation: 0,
  }),
];

export const formSeeds: BrandAsset<'form'>[] = [
  seedDraft('form', 'provisional-soft-forms', 'Provisional Soft Forms', {
    radius: 14, proportion: 1, strokeWidth: 1, stroke: 'divider', fill: 'dataFill', padding: 12, spacing: 8,
  }),
];
