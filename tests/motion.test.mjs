import assert from 'node:assert/strict';
import test from 'node:test';
import { assertMotion, defaultMotion } from '../src/motion/settings.ts';
import { componentPresentation, ease, motionWarnings, rowStagger, sampleEpisode } from '../src/motion/evaluate.ts';

test('episode samples hold endpoints and skip zero-length intro and ending', () => {
  const timing = defaultMotion.timing;
  assert.deepEqual(sampleEpisode(timing, -5), {
    phase: 'intro', seconds: 0, phaseSeconds: 0, dataSeconds: 0, dataProgress: 0, total: 28,
  });
  assert.equal(sampleEpisode(timing, 1.99).dataProgress, 0);
  assert.equal(sampleEpisode(timing, 2).phase, 'story');
  assert.equal(sampleEpisode(timing, 14).dataProgress, 0.5);
  assert.equal(sampleEpisode(timing, 26).phase, 'ending');
  assert.equal(sampleEpisode(timing, 100).dataProgress, 1);
  for (const story of [0.25, 180]) {
    const single = { intro: 0, story, ending: 0 };
    assert.equal(sampleEpisode(single, 0).phase, 'story');
    assert.equal(sampleEpisode(single, story).phase, 'story');
    assert.equal(sampleEpisode(single, story / 2).dataProgress, 0.5);
  }
});

test('easing curves are clamped, monotonic and consistently defined', () => {
  assert.deepEqual(['linear', 'ease-in', 'ease-out', 'ease-in-out'].map(name => ease(name, 0.25)),
    [0.25, 0.0625, 0.4375, 0.125]);
  for (const easing of ['linear', 'ease-in', 'ease-out', 'ease-in-out']) {
    assert.equal(ease(easing, -1), 0);
    assert.equal(ease(easing, 2), 1);
  }
});

test('component cues are pure timestamp samples and do not truncate invalid sequences', () => {
  const m = structuredClone(defaultMotion);
  Object.assign(m.components.editorial.entrance, { type: 'fade', duration: 1, delay: 0.5, easing: 'linear' });
  Object.assign(m.components.brand.entrance, { type: 'reveal', direction: 'right', duration: 1, delay: 0.5 });
  Object.assign(m.components.editorial.exit, { type: 'slide', duration: 1, direction: 'down', distance: 80, easing: 'linear' });
  const at = (key, time) => componentPresentation(m.components[key], sampleEpisode(m.timing, time), m.timing);
  assert.equal(at('editorial', 0).opacity, 0);
  assert.equal(at('editorial', 1).opacity, 0.5);
  assert.equal(at('brand', 1).clipPath, 'inset(0 0 0 50%)');
  assert.equal(at('editorial', 26.5).y, 40);
  assert.deepEqual([26, 6, 0.1, 1].map(time => at('editorial', time)).at(-1), at('editorial', 1));
  m.components.brand.entrance.duration = 20;
  const warnings = motionWarnings(m, id => id !== 'brand', 8);
  assert.deepEqual(warnings, []);
  assert.match(motionWarnings(m, () => true, 8).join(), /Brand entrance/);
  assert.equal(at('brand', 0).clipPath, undefined);
});

test('row stagger follows its frozen endpoint order and rejects overlong timings', () => {
  const m = structuredClone(defaultMotion);
  const from = ['A', 'B', 'C'];
  const to = ['B', 'C', 'A'];
  Object.assign(m.stagger.entrance, { enabled: true, delay: 0.25, duration: 0.5, easing: 'linear' });
  Object.assign(m.stagger.exit, { enabled: true, delay: 0.25, duration: 0.5, direction: 'bottom', easing: 'linear' });
  const alpha = (time, id) => rowStagger(m.stagger, sampleEpisode(m.timing, time), m.timing, from, to, id);
  assert.deepEqual(from.map(id => alpha(0.25, id)), [0.5, 0, 0]);
  assert.deepEqual(to.map(id => alpha(26.25, id)), [1, 1, 0.5]);
  m.stagger.entrance.delay = 2;
  assert.equal(alpha(0, 'A'), 1);
  assert.match(motionWarnings(m, () => true, 3).join(), /stagger entrance/);
  assertMotion(JSON.parse(JSON.stringify(m)));
  m.components.source.exit.type = 'reveal';
  assert.throws(() => assertMotion(m), /exit.type/);
});
