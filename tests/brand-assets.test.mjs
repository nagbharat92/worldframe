import assert from 'node:assert/strict';
import test from 'node:test';
import {
  approveBrandAsset, brandKey, colorRoles, createBrandAsset, importBrandAsset, parseBrandAsset,
  reviseBrandAsset, typographyRoles,
} from '../src/brand/assets.ts';
import { formSeeds, paletteSeeds, treatmentSeeds, typeSeeds } from '../src/brand/seeds.ts';

const portable = value => JSON.parse(JSON.stringify(value));
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const seeds = [...paletteSeeds, ...typeSeeds, ...treatmentSeeds, ...formSeeds];

test('all brand seeds are distinct drafts with complete semantic roles and portable values', () => {
  assert.equal(paletteSeeds.length, 12);
  assert.equal(typeSeeds.length, 3);
  assert.equal(treatmentSeeds.length, 1);
  assert.equal(formSeeds.length, 1);
  assert.equal(new Set(seeds.map(brandKey)).size, seeds.length);
  for (const seed of seeds) {
    assert.equal(seed.state, 'draft');
    assert.deepEqual(parseBrandAsset(portable(seed)), seed);
  }
  assert.deepEqual(Object.keys(paletteSeeds[0].value), [...colorRoles]);
  assert.deepEqual(Object.keys(typeSeeds[0].value), [...typographyRoles]);
  assert.deepEqual(typeSeeds.map(({ value }) => [value.display.font, value.supporting.font]),
    [['fraunces', 'manrope'], ['manrope', 'manrope'], ['fraunces', 'fraunces']]);
  assert.equal(treatmentSeeds[0].value.rotation, 0);
});

function luminance(hex) {
  return [0.2126, 0.7152, 0.0722].reduce((result, coefficient, index) => {
    const channel = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
    return result + coefficient * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  }, 0);
}

function ratio(first, second) {
  const [a, b] = [luminance(first), luminance(second)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test('all curated colors remain unchanged and seed supporting/sticker text is readable', () => {
  assert.deepEqual(paletteSeeds.map(({ name, value: p }) =>
    [name, p.background, p.foreground, p.primaryAccent, p.secondaryAccent, p.dataTrack]), [
    ['Matcha', '#F1F2E5', '#174F3B', '#82AD75', '#ACC6B5', '#D8E4CB'],
    ['Butter', '#FAF5DC', '#38391F', '#F3E66B', '#D9BC66', '#E8D8A3'],
    ['Blue Hour', '#E0EFF8', '#193D5C', '#83C5E8', '#A6B5DD', '#B4D5E8'],
    ['Peach', '#FBE8DF', '#713D32', '#E89B83', '#D8A9A0', '#F1C5B3'],
    ['Lilac', '#F0EAF8', '#493660', '#AE9AD9', '#BEB5DC', '#D9CBEA'],
    ['Rose', '#F9E7EB', '#692F48', '#DB91AB', '#D5A5B8', '#EEC3D0'],
    ['Lagoon', '#DFF0EC', '#174F51', '#6AB7AF', '#90C9D0', '#B3DCD5'],
    ['Terracotta', '#F2E5D6', '#663E2C', '#CB8B6D', '#C3A38B', '#E4C4AC'],
    ['Pistachio', '#EAF0D4', '#384B28', '#A4C373', '#BCC99C', '#CFDFAB'],
    ['Periwinkle', '#D6E4FA', '#283B63', '#8F9FE1', '#C5B4F3', '#BFCFED'],
    ['Lemon', '#F9F28C', '#34351E', '#D8E89B', '#FCF6EB', '#E5D96E'],
    ['Ink & Candy', '#272824', '#FAF6EB', '#F582C1', '#B9E7A4', '#454740'],
  ]);
  for (const { name, value } of paletteSeeds) {
    assert.equal(value.dataFill, value.primaryAccent);
    assert.ok(ratio(value.secondaryForeground, value.background) >= 4.5, `${name} supporting text`);
    assert.ok(ratio(value.stickerForeground, value.stickerSurface) >= 4.5, `${name} sticker text`);
  }
});

test('strict import rejects invalid envelope, fields, and non-JSON object shapes', () => {
  const palette = paletteSeeds[0];
  assert.throws(() => parseBrandAsset(JSON.stringify(palette)), /JSON object/i);
  assert.throws(() => parseBrandAsset({ ...palette, formatVersion: 2 }), /format version/i);
  assert.throws(() => parseBrandAsset({ ...palette, kind: 'template' }), /asset kind/i);
  assert.throws(() => parseBrandAsset({ ...palette, state: 'published' }), /asset state/i);
  assert.throws(() => parseBrandAsset({ ...palette, version: 1 }), /unexpected field: version/i);
  for (const id of ['a/b', '__proto__', 'constructor', 'toString']) {
    assert.throws(() => parseBrandAsset({ ...palette, id }), /asset ID/i);
  }
  assert.throws(() => parseBrandAsset({ ...palette, name: ' \t ' }), /asset name/i);
  assert.throws(() => parseBrandAsset({ ...palette, name: 'a'.repeat(81) }), /asset name/i);
  assert.throws(() => parseBrandAsset({ ...palette, value: [] }), /JSON object/i);
  assert.throws(() => parseBrandAsset({ ...palette, value: Object.create(palette.value) }), /plain JSON/i);
  assert.throws(() => parseBrandAsset({ ...palette, value: { ...palette.value, [Symbol('metadata')]: 1 } }), /JSON fields/i);
  assert.throws(() => parseBrandAsset({ ...palette, value: Object.defineProperty({ ...palette.value }, 'hidden', { value: 1 }) }), /JSON fields/i);
  let getterCalled = false;
  const value = { ...palette.value, get background() { getterCalled = true; return '#FFFFFF'; } };
  assert.throws(() => parseBrandAsset({ ...palette, value }), /JSON fields/i);
  assert.equal(getterCalled, false);
  const { divider, ...missing } = palette.value;
  assert.throws(() => parseBrandAsset({ ...palette, value: missing }), /missing the field: divider/i);
  assert.throws(() => parseBrandAsset({ ...palette, value: { ...palette.value, shadow: '#000000' } }), /unexpected field: shadow/i);
  for (const foreground of ['white', '#fff', '#FFFFFF80', '#FFFFFF\n', 0]) {
    assert.throws(() => parseBrandAsset({ ...palette, value: { ...palette.value, foreground } }), /Palette.foreground.*hex/i);
  }
});

test('typography, treatment, and form validate roles, enums, and numeric bounds', () => {
  const typography = typeSeeds[0];
  for (const [field, value] of [
    ['font', 'arial'], ['size', 0], ['weight', 300.5], ['weight', Infinity], ['lineHeight', 16],
    ['letterSpacing', -8], ['alignment', 'justify'], ['width', 361], ['color', '#fff'], ['wrap', 'true'], ['tabular', 1],
  ]) {
    const candidate = portable(typography);
    candidate.value.display[field] = value;
    assert.throws(() => parseBrandAsset(candidate), new RegExp(`Typography\\.display\\.${field}`));
  }
  const decorated = portable(typography);
  decorated.value.display.opacity = 0.5;
  assert.throws(() => parseBrandAsset(decorated), /unexpected field: opacity/i);
  assert.throws(() => parseBrandAsset({
    ...typography, value: { ...typography.value, display: { ...typography.value.display, font: 'manrope', weight: 900 } },
  }), /weight.*200 to 800/i);
  const [treatment] = treatmentSeeds;
  for (const kind of ['plain', 'sticker', 'highlight', 'outline', 'mixed']) {
    assert.equal(parseBrandAsset({ ...treatment, value: { ...treatment.value, kind } }).value.kind, kind);
  }
  assert.throws(() => parseBrandAsset({ ...treatment, value: { ...treatment.value, rotation: 90 } }), /Treatment.rotation/);
  assert.throws(() => parseBrandAsset({ ...treatment, value: { ...treatment.value, foreground: 'text' } }), /Treatment.foreground/);
  const [form] = formSeeds;
  assert.throws(() => parseBrandAsset({ ...form, value: { ...form.value, strokeWidth: NaN } }), /Form.strokeWidth/);
  for (const proportion of [0.25, 2]) {
    assert.equal(parseBrandAsset({ ...form, value: { ...form.value, proportion } }).value.proportion, proportion);
  }
  for (const proportion of [0.24, 2.01, '1']) {
    assert.throws(() => parseBrandAsset({ ...form, value: { ...form.value, proportion } }), /Form.proportion/);
  }
});

test('all kinds approve detached, frozen snapshots with stable family IDs and independent version IDs', () => {
  for (const seed of [paletteSeeds[0], typeSeeds[0], treatmentSeeds[0], formSeeds[0]]) {
    const source = portable(seed.value);
    const draft = createBrandAsset(seed.kind, ' Test asset ', source);
    assert.equal(draft.name, 'Test asset');
    assert.match(draft.id, uuid);
    assert.equal(brandKey(draft), draft.id);
    assert.notEqual(draft.value, source);
    const records = [draft];
    const editedDraft = { ...draft, name: 'Edited asset' };
    const [approved] = approveBrandAsset(records, editedDraft);
    assert.equal(records[0], draft);
    assert.equal(approved.id, draft.id);
    assert.equal(approved.name, editedDraft.name);
    assert.equal(approved.state, 'approved');
    assert.equal(approved.version, 1);
    assert.match(approved.versionId, uuid);
    assert.notEqual(approved.versionId, draft.id);
    assert.equal(brandKey(approved), `${draft.id}/${approved.versionId}`);
    assert.notEqual(approved.value, draft.value);
    assert.ok(Object.isFrozen(approved));
    assert.ok(Object.isFrozen(approved.value));
    assert.deepEqual(parseBrandAsset(portable(approved)), approved);
    if (approved.kind === 'typography') {
      draft.value.display.size++;
      assert.notEqual(approved.value.display.size, draft.value.display.size);
      assert.ok(Object.isFrozen(approved.value.display));
      assert.throws(() => { approved.value.display.size++; }, TypeError);
    }
  }
});

test('revisions clone the selected stored version, guard against duplicate drafts, and advance versions', () => {
  const draft = parseBrandAsset(paletteSeeds[0]);
  const history = approveBrandAsset([draft], draft);
  const [first] = history;
  assert.throws(() => approveBrandAsset(history, draft), /draft not found/i);
  assert.throws(() => approveBrandAsset(history, first), /only a draft/i);
  assert.throws(() => reviseBrandAsset(history, draft), /only an approved/i);
  assert.throws(() => reviseBrandAsset([], first), /version not found/i);
  const oldExport = { ...first, name: 'Not the stored approved name' };
  const working = reviseBrandAsset(history, oldExport);
  const [, revision] = working;
  assert.equal(revision.state, 'draft');
  assert.equal(revision.name, first.name);
  assert.equal(revision.id, first.id);
  assert.notEqual(revision.value, first.value);
  assert.ok(!Object.hasOwn(revision, 'versionId'));
  assert.throws(() => reviseBrandAsset(working, first), /already has a draft/i);
  revision.value.background = '#FFFFFF';
  const [original, next] = approveBrandAsset(working, revision);
  assert.equal(next.version, 2);
  assert.notEqual(next.versionId, original.versionId);
  assert.equal(next.value.background, '#FFFFFF');
  assert.equal(original, first);
  assert.equal(original.value.background, paletteSeeds[0].value.background);
  const maxed = importBrandAsset([draft], { ...first, version: Number.MAX_SAFE_INTEGER });
  assert.throws(() => approveBrandAsset(maxed, draft), /No more version numbers/i);
});

test('exact imports are no-ops; conflicting family, draft, version ID and version numbers are rejected', () => {
  const draft = paletteSeeds[0];
  const orderedDifferently = Object.fromEntries(Object.entries(draft).reverse());
  orderedDifferently.value = Object.fromEntries(Object.entries(draft.value).reverse());
  const records = importBrandAsset([], draft);
  assert.equal(importBrandAsset(records, orderedDifferently), records);
  assert.throws(() => importBrandAsset(records, { ...draft, name: 'Different draft' }), /different draft/i);
  assert.throws(() => importBrandAsset(records, { ...typeSeeds[0], id: draft.id }), /another kind/i);
  const [first] = approveBrandAsset(records, draft);
  const both = importBrandAsset(records, portable(first));
  assert.equal(both.length, 2);
  assert.ok(Object.isFrozen(both[1]));
  assert.equal(importBrandAsset(both, portable(first)), both);
  assert.throws(() => importBrandAsset(both, { ...first, name: 'Different version' }), /different content/i);
  assert.throws(() => importBrandAsset(both, { ...first, id: 'unrelated' }), /another asset/i);
  assert.throws(() => importBrandAsset(both, { ...first, versionId: 'other-version' }), /version number/i);
  for (const versionId of [first.id, 'draft', 'Draft', 'v/1']) {
    assert.throws(() => parseBrandAsset({ ...first, versionId }), /version ID/i);
  }
  for (const version of [0, -1, 1.5, '2', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => parseBrandAsset({ ...first, version }), /asset version/i);
  }
  const later = { ...first, versionId: 'later-version', version: 12 };
  assert.deepEqual(importBrandAsset(both, later)[2], later);
  assert.equal(approveBrandAsset(importBrandAsset(both, later), draft)[0].version, 13);
});
