import assert from 'node:assert/strict';
import test from 'node:test';
import { instagramReels } from '../src/platform/profile.ts';
import { findCollisions, intersect, normalize } from '../src/platform/collisions.ts';
import { layoutProtection } from '../src/components/composition/layoutContract.ts';

test('organic Reels profile has independent, normalized, estimated masks', () => {
  assert.deepEqual(instagramReels.regions.map(region => region.id),
    ['top', 'navigation', 'account', 'caption', 'audio', 'engagement']);
  for (const region of instagramReels.regions) {
    assert.equal(region.evidence, 'estimate');
    assert.ok(region.x >= 0 && region.y >= 0 && region.width > 0 && region.height > 0);
    assert.ok(region.x + region.width <= 1 && region.y + region.height <= 1);
  }
  assert.equal(layoutProtection.background, 'bleed');
  assert.equal(layoutProtection.decoration, 'bleed');
  assert.equal(layoutProtection['full-bleed-artwork'], 'bleed');
  for (const role of ['headline', 'entity-name', 'value', 'time', 'visualization', 'attribution']) {
    assert.equal(layoutProtection[role], 'protected');
  }
});

test('normalized collisions survive pan, zoom and output-resolution changes', () => {
  for (const frame of [{ x: 40, y: 80, width: 1080, height: 1920 }, { x: -100, y: 20, width: 270, height: 480 },
    { x: 0, y: 0, width: 2160, height: 3840 }]) {
    const bounds = normalize({ x: frame.x + frame.width * 0.85, y: frame.y + frame.height * 0.6,
      width: frame.width * 0.1, height: frame.height * 0.05 }, frame);
    assert.deepEqual(findCollisions([{ role: 'value', presence: 'transition', bounds }], instagramReels.regions),
      [{ role: 'value', presence: 'transition', bounds, regions: ['engagement'] }]);
    const gap = normalize({ x: frame.x + frame.width * 0.1, y: frame.y + frame.height * 0.3,
      width: frame.width * 0.3, height: frame.height * 0.05 }, frame);
    assert.deepEqual(findCollisions([{ role: 'headline', presence: 'content', bounds: gap }], instagramReels.regions), []);
  }
  assert.equal(intersect({ x: 0, y: 0, width: .5, height: .5 }, { x: .5, y: 0, width: .5, height: .5 }), null);
});
