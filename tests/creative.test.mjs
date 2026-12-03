import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { creativeRanges, defaultRankingCreative, entityColor, parseRankingCreative, snapNumber }
  from '../src/components/ranking/creative.ts';
import { flagUrl } from '../src/templates/population-ranking/flags.ts';
import { occludedLabels, rowGeometry } from '../src/components/ranking/rowLayout.ts';

test('default and customized creative configurations round trip as versioned JSON', () => {
  const baseline = parseRankingCreative(JSON.parse(JSON.stringify(defaultRankingCreative)));
  assert.deepEqual(baseline, defaultRankingCreative);
  const altered = structuredClone(baseline);
  Object.assign(altered.layout, { arrangement: 'inline', visibleRows: 12, horizontalPadding: 54 });
  Object.assign(altered.identity, { mode: 'flag', size: 24 });
  Object.assign(altered.style, { barColorMode: 'entity', trackOpacity: 25 });
  altered.typography.nameWeight = 800;
  assert.deepEqual(parseRankingCreative(JSON.parse(JSON.stringify(altered))), altered);
  assert.equal(defaultRankingCreative.layout.visibleRows, 8);
});

test('schema rejects unknown versions, non-creative state, invalid values and unsafe color syntax', () => {
  assert.throws(() => parseRankingCreative({ ...defaultRankingCreative, schemaVersion: 2 }), /version/);
  assert.throws(() => parseRankingCreative({ ...defaultRankingCreative, viewport: { zoom: 2 } }), /properties/);
  for (const [group, key, invalid] of [
    ['layout', 'visibleRows', 13], ['layout', 'rowSpacing', Infinity], ['layout', 'arrangement', 'stack'],
    ['visibility', 'rank', 1], ['identity', 'size', null], ['typography', 'nameWeight', 450],
    ['style', 'barColor', 'url(https://example.com/image)'], ['style', 'trackOpacity', -5],
  ]) {
    const config = structuredClone(defaultRankingCreative);
    config[group][key] = invalid;
    assert.throws(() => parseRankingCreative(config), new RegExp(`${group}\\.${key}`));
  }
  assert.equal(snapNumber(999, creativeRanges.layout.visibleRows), 12);
  assert.equal(snapNumber(655, creativeRanges.typography.nameWeight), 700);
});

test('entity colors are stable across rank and render order', () => {
  const ids = ['CHN', 'IND', 'USA', 'RUS', 'IDN', 'BRA'];
  const first = Object.fromEntries(ids.map(id => [id, entityColor(id)]));
  assert.deepEqual(Object.fromEntries(ids.reverse().map(id => [id, entityColor(id)])), first);
  assert.ok(new Set(Object.values(first)).size > 1);
  assert.ok(Object.values(first).every(color => /^#[a-f\d]{6}$/.test(color)));
});

test('flag URLs cover the pinned population entities with local SVGs and do not infer unknown flags', () => {
  const publicDir = new URL('../public/', import.meta.url);
  const dataset = JSON.parse(readFileSync(new URL('data/population-un-wpp-2024.json', publicDir)));
  const urls = dataset.entities.map(({ id }) => flagUrl(id));
  assert.equal(new Set(urls).size, dataset.entities.length);
  for (const url of urls) {
    assert.match(url, /^\/worldframe\/flags\/[A-Z]{2}\.svg$/);
    assert.match(readFileSync(new URL(url.slice('/worldframe/'.length), publicDir), 'utf8'), /<svg\b/);
  }
  assert.equal(flagUrl('OWID_KOS'), '/worldframe/flags/XK.svg');
  assert.equal(flagUrl('toString'), undefined);
  assert.equal(flagUrl('UNKNOWN'), undefined);
});

test('extreme row geometries stay inside composition bounds for every visibility combination', () => {
  const settings = structuredClone(defaultRankingCreative);
  const keys = Object.keys(settings.visibility);
  const edge = (group, end) => Object.fromEntries(Object.entries(creativeRanges[group]).map(([key, spec]) => [key, spec[end]]));
  for (const arrangement of ['above', 'inside', 'inline']) {
    for (const dense of ['min', 'max']) {
      Object.assign(settings.layout, edge('layout', dense), { arrangement });
      Object.assign(settings.typography, edge('typography', dense));
      Object.assign(settings.identity, edge('identity', dense), { mode: 'flag' });
      const x = settings.layout.horizontalPadding;
      const width = 360 - 2 * x;
      const height = 502 - 2 * settings.layout.verticalPadding - 2 * settings.layout.sectionSpacing;
      for (let mask = 0; mask < 2 ** keys.length; mask++) {
        keys.forEach((key, index) => { settings.visibility[key] = Boolean(mask & (1 << index)); });
        const row = rowGeometry(settings, x, width, height);
        assert.ok(row.barX >= x && row.trackWidth > 0 && row.barX + row.trackWidth <= x + width);
        const bottom = (settings.layout.visibleRows - 0.55) * row.pitch
          + Math.max(row.barY + row.barHeight, row.labelY + row.labelHeight);
        assert.ok(bottom < height, `${arrangement} ${dense} ${mask} extends past footer`);
      }
    }
  }
});

test('labels do not overprint at crossing lanes and reappear when rows separate', () => {
  const row = rowGeometry(defaultRankingCreative, 30, 300, 398);
  assert.deepEqual(occludedLabels([0, 1, 2], row, 'above'), [false, false, false]);
  assert.deepEqual(occludedLabels([0.5, 0.5, 2], row, 'above'), [true, false, false]);
});
