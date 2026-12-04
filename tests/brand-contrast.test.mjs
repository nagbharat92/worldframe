import assert from 'node:assert/strict';
import test from 'node:test';
import { contrastRatio, specimenContrast } from '../src/brand/contrast.ts';
import { paletteSeeds, treatmentSeeds, typeSeeds } from '../src/brand/seeds.ts';

test('contrast uses linearized sRGB and unrounded WCAG thresholds', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#fff', '#fff'), 1);
  assert.equal(contrastRatio('#777', '#fff'), contrastRatio('#fff', '#777'));
  assert.ok(contrastRatio('#777', '#fff') < 4.5);
  assert.ok(contrastRatio('#767676', '#fff') > 4.5);
});

test('specimen measures treatment and text surfaces without altering authored values', () => {
  const palette = { ...paletteSeeds[0].value, stickerSurface: '#333333', stickerForeground: '#333333' };
  const treatment = { ...treatmentSeeds[0].value, kind: 'sticker' };
  const original = structuredClone(palette);
  const checks = specimenContrast(palette, typeSeeds[0].value, treatment);
  assert.equal(checks.find(row => row.label.includes('Sticker')).ratio, 1);
  assert.ok(checks.some(row => /Numerical values/.test(row.label) && row.threshold === 4.5));
  const inside = specimenContrast(palette, typeSeeds[0].value, treatment, true);
  assert.equal(inside.find(row => row.label.includes('inside bars')).ratio,
    contrastRatio(palette[typeSeeds[0].value.entity.color], palette.dataFill));
  assert.deepEqual(palette, original);
});
