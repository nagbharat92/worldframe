import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultRankingCreative } from '../src/components/ranking/creative.ts';
import { componentIds, defaultCompositionCreative, parseCompositionCreative, resolveRankingCreative, toneTrack }
  from '../src/components/composition/creative.ts';
import { resolveStackBlocks, validateStackFit } from '../src/components/composition/stackLayout.ts';

const clone = value => JSON.parse(JSON.stringify(value));

test('composition settings serialize independently of content, dataset, playback and viewport', () => {
  const edited = clone(defaultCompositionCreative);
  edited.stack.order.reverse();
  edited.stack.components.brand.visible = true;
  edited.stack.components.time.spacingBefore = 17;
  edited.tokens.fontFamily = 'serif';
  edited.time.color = '#aabbcc';
  edited.time.progress = true;
  edited.ranking.layout.arrangement = 'inline';
  assert.deepEqual(parseCompositionCreative(clone(edited)), edited);
  for (const key of ['dataset', 'episode', 'playback', 'viewport']) {
    assert.throws(() => parseCompositionCreative({ ...edited, [key]: {} }), /Invalid composition/);
  }
});

test('v1 ranking settings migrate without losing authored layout or style', () => {
  const legacy = clone(defaultRankingCreative);
  Object.assign(legacy.layout, {
    horizontalPadding: 54, verticalPadding: 16, sectionSpacing: 32, visibleRows: 12, rowSpacing: 19,
    arrangement: 'inside', labelAlignment: 'center',
  });
  Object.assign(legacy.style, {
    backgroundColor: '#ffffff', barColor: '#aabbcc', trackColor: '#edddec', primaryTextColor: '#171717',
    secondaryTextColor: '#424242', trackOpacity: 42, barColorMode: 'entity',
  });
  legacy.visibility.rank = false;
  legacy.identity.mode = 'flag';
  legacy.typography.valueWeight = 800;
  const migrated = parseCompositionCreative(legacy);
  assert.equal(migrated.schemaVersion, 3);
  assert.deepEqual(migrated.motion.timing, { intro: 0, story: 24, ending: 0 });
  assert.equal(migrated.motion.ranking.position, 'legacy');
  assert.deepEqual(migrated.stack.order, componentIds);
  assert.deepEqual(resolveRankingCreative(migrated), legacy);
  assert.deepEqual(parseCompositionCreative(clone(migrated)), migrated);
  assert.deepEqual(resolveRankingCreative(defaultCompositionCreative), defaultRankingCreative);
});

test('v2 browser profiles keep their saved duration and do not gain pre-roll or post-roll', () => {
  const legacy = clone(defaultCompositionCreative);
  delete legacy.motion;
  legacy.schemaVersion = 2;
  legacy.brand.name = 'Saved brand';
  const current = parseCompositionCreative(legacy, 59);
  assert.deepEqual(current.motion.timing, { intro: 0, story: 59, ending: 0 });
  assert.equal(current.brand.name, 'Saved brand');
  assert.deepEqual(parseCompositionCreative(clone(current), 44), current);
});

test('shared tokens flow through rank styling until a local override is set', () => {
  const settings = clone(defaultCompositionCreative);
  settings.tokens.primaryTextColor = '#eeeeee';
  settings.tokens.accentColor = '#aad1cc';
  assert.equal(resolveRankingCreative(settings).style.primaryTextColor, '#eeeeee');
  assert.equal(resolveRankingCreative(settings).style.barColor, '#aad1cc');
  assert.equal(resolveRankingCreative(settings).style.trackColor, toneTrack('#292929', '#aad1cc'));
  settings.ranking.style.barColor = '#aabbcc';
  settings.tokens.accentColor = '#bbd1dd';
  assert.equal(resolveRankingCreative(settings).style.barColor, '#aabbcc');
  settings.ranking.style.barColor = null;
  assert.equal(resolveRankingCreative(settings).style.barColor, '#bbd1dd');
});

test('rejects invalid values, unknown fields, and hidden or duplicated attribution', () => {
  for (const [edit, expectation] of [
    [d => { d.schemaVersion = 4; }, /version/],
    [d => { d.stack.order.splice(0, 1, 'source'); }, /stack.order/],
    [d => { d.stack.components.source.visible = false; }, /source.visible/],
    [d => { d.stack.components.time.spacingBefore = 49; }, /time.spacingBefore/],
    [d => { d.tokens.fontFamily = 'inherit'; }, /tokens.fontFamily/],
    [d => { d.tokens.accentColor = 'url(https://example.com/image)'; }, /tokens.accentColor/],
    [d => { d.time.fontSize = Infinity; }, /time.fontSize/],
    [d => { d.ranking.layout.horizontalPadding = 24; }, /ranking settings/],
    [d => { d.ranking.style.trackColor = undefined; }, /ranking color overrides/],
    [d => { d.source.text = 'Another source'; }, /source/],
  ]) {
    const config = clone(defaultCompositionCreative);
    edit(config);
    assert.throws(() => parseCompositionCreative(config), expectation);
  }
});

test('stack spacing follows visible order and required source survives outside validation', () => {
  const { stack } = clone(defaultCompositionCreative);
  stack.order = ['source', 'time', 'ranking', 'brand', 'editorial'];
  stack.components.source.visible = false;
  stack.components.source.spacingBefore = 48;
  stack.components.ranking.visible = false;
  stack.components.editorial.spacingBefore = 11;
  stack.components.editorial.alignment = 'center';
  assert.deepEqual(resolveStackBlocks(stack, () => true), [
    { id: 'source', alignment: 'start', gap: 0 },
    { id: 'time', alignment: 'start', gap: 24 },
    { id: 'editorial', alignment: 'center', gap: 11 },
  ]);
  assert.equal(validateStackFit(false, 198, 198), null);
  assert.match(validateStackFit(false, 197, 198), /ranking/);
  assert.match(validateStackFit(true, null, 198), /not fit/);
});
