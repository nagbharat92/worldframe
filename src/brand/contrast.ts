import type { Form, Palette, Treatment, Typography } from './assets.ts';

type ContrastCheck = { label: string; ratio: number; threshold: number };

function luminance(color: string) {
  const hex = color.trim();
  if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return Number.NaN;
  const digits = hex.length === 4 ? [...hex.slice(1)].map(digit => digit + digit).join('') : hex.slice(1);
  const [red, green, blue] = [0, 2, 4].map(index => {
    const channel = parseInt(digits.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

export function contrastRatio(foreground: string, background: string) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const thresholdFor = ({ size, weight }: Typography[keyof Typography]) =>
  size >= 24 || (size >= 56 / 3 && weight >= 700) ? 3 : 4.5;

export function specimenContrast(palette: Palette, typography: Typography, treatment: Treatment,
  insideBars = false): readonly ContrastCheck[] {
  const check = (label: string, role: keyof Typography, foreground = palette[typography[role].color],
    background = palette.background, threshold = thresholdFor(typography[role])) =>
    ({ label, ratio: contrastRatio(foreground, background), threshold });
  const headline = treatment.kind === 'plain' ? check('Headline / background', 'display')
    : check(treatment.kind === 'outline' ? 'Outlined headline / background' : `${{
      sticker: 'Sticker', highlight: 'Highlighted headline', mixed: 'Mixed-treatment headline',
    }[treatment.kind]} / treatment surface`, 'display', palette[treatment.foreground],
    treatment.kind === 'outline' ? palette.background : palette[treatment.surface]);
  return [
    headline,
    check('Supporting copy / background', 'supporting'),
    check('Chart heading / background', 'section'),
    ...(insideBars ? [
      check('Country names inside bars / fill', 'entity', undefined, palette.dataFill, 4.5),
      check('Country names beside short bars / track', 'entity', undefined, palette.dataTrack, 4.5),
    ] : [check('Entity labels (country names) / background', 'entity', undefined, undefined, 4.5)]),
    check('Ranks and chart units / background', 'supporting', undefined, undefined, 4.5),
    check('Numerical values / background', 'value', undefined, undefined, 4.5),
    check('Year / background', 'time'),
    check('Time status and endpoints / background', 'time', undefined, undefined, 4.5),
    check('Source attribution / background', 'attribution'),
    check('Brand signature / background', 'signature'),
  ];
}

export function specimenDecorativeContrast(palette: Palette, treatment: Treatment, form?: Form): readonly ContrastCheck[] {
  const check = (label: string, foreground: string, background: string) =>
    ({ label, ratio: contrastRatio(foreground, background), threshold: 3 });
  if (form) {
    return [
      check('Form fill / background', palette[form.fill], palette.background),
      ...(form.strokeWidth > 0 ? [check('Form stroke / fill', palette[form.stroke], palette[form.fill])] : []),
    ];
  }
  const outline = treatment.kind === 'outline';
  return [
    check('Data bars / tracks', palette.dataFill, palette.dataTrack),
    check('Timeline progress / track', palette.primaryAccent, palette.dataTrack),
    check('Secondary accent / background', palette.secondaryAccent, palette.background),
    check('Dividers / background', palette.divider, palette.background),
    ...(treatment.kind !== 'plain' && (!outline || treatment.outline > 0)
      ? [check(outline ? 'Treatment outline / background' : 'Treatment surface / background',
        palette[treatment.surface], palette.background)] : []),
  ];
}
