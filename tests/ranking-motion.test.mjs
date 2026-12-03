import assert from 'node:assert/strict';
import test from 'node:test';
import { createRankingFrame } from '../src/components/ranking/ranking.ts';
import { prepareRankingMotion } from '../src/components/ranking/rankingMotion.ts';

const instant = { type: 'instant', duration: 1, easing: 'linear', distance: 18 };
const settings = {
  position: 'smooth', positionDuration: 1, positionEasing: 'linear', sampling: 'linear',
  entry: instant, exit: instant,
};
const fixture = entries => ({
  startYear: 2000, endYear: 1999 + entries[0][1].length,
  entities: entries.map(([id, values]) => ({ id, name: `Name ${id}`, values })),
});
const ids = frame => frame.rows.map(({ id }) => id);
const row = (frame, id) => frame.rows.find(entry => entry.id === id);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`);

test('preserves old frames for legacy settings and jumps to exact lanes in instant mode', () => {
  const dataset = fixture([['B', [0, 100]], ['A', [50, 50]]]);
  const legacy = prepareRankingMotion(dataset, 2, { ...settings, position: 'legacy' }, 10);
  for (const t of [0, 4.5, 5, 5.2, 10]) {
    assert.deepEqual(legacy.evaluate(t), createRankingFrame(dataset, 2000 + t / 10, 2));
  }
  const immediate = prepareRankingMotion(dataset, 2, {
    ...settings, position: 'instant', entry: { ...instant, type: 'fade' },
  }, 10);
  assert.deepEqual(ids(immediate.evaluate(5)), ['A', 'B']);
  assert.deepEqual(immediate.evaluate(5).rows.map(({ lane }) => lane), [0, 1]);
  const after = immediate.evaluate(5.1);
  assert.deepEqual(ids(after), ['B', 'A']);
  assert.deepEqual(after.rows.map(({ lane }) => lane), [0, 1]);
  assert.equal(after.rows[0].value, 51);
});

test('eases actual lanes in episode seconds, regardless of data duration', () => {
  const dataset = fixture([['A', [50, 50]], ['B', [0, 100]]]);
  const prepared = duration => prepareRankingMotion(dataset, 2, {
    ...settings, positionDuration: 2, positionEasing: 'ease-in',
  }, duration);
  const short = prepared(10);
  const long = prepared(20);
  assert.equal(short.evaluate(4.99).hideRanks, undefined);
  assert.deepEqual(ids(short.evaluate(6)), ['B', 'A']);
  assert.equal(short.evaluate(6).hideRanks, true);
  close(row(short.evaluate(6), 'B').lane, 0.75);
  close(row(short.evaluate(6), 'A').lane, 0.25);
  close(row(long.evaluate(11), 'B').lane, 0.75);
  assert.equal(short.evaluate(7).hideRanks, undefined);
});

test('retargets from the current eased lane during rapid crossings without depending on seek order', () => {
  const dataset = fixture([['A', [50, 50]], ['B', [0, 100]], ['C', [0, 99]]]);
  const first = prepareRankingMotion(dataset, 3, settings, 10);
  const second = prepareRankingMotion(dataset, 3, settings, 10);
  const crossing = 500 / 99;
  close(row(first.evaluate(crossing - 1e-9), 'A').lane, row(first.evaluate(crossing + 1e-9), 'A').lane);
  assert.deepEqual(ids(first.evaluate(crossing + 0.1)), ['B', 'C', 'A']);
  close(row(first.evaluate(crossing + 0.1), 'A').lane, (crossing - 5) * 0.9 + 2 * 0.1);
  const times = [0, 5, 5.01, crossing, crossing + 0.1, 10];
  const forward = times.map(first.evaluate);
  assert.deepEqual([...times].reverse().map(second.evaluate).reverse(), forward);
});

test('handles simultaneous crossings as one reorder, and breaks exact ties by stable ID', () => {
  const entries = [['C', [10, 90]], ['A', [90, 10]], ['B', [50, 50]]];
  const first = prepareRankingMotion(fixture(entries), 3, settings, 4);
  const second = prepareRankingMotion(fixture([...entries].reverse()), 3, settings, 4);
  assert.deepEqual(ids(first.evaluate(2)), ['A', 'B', 'C']);
  const frame = first.evaluate(2.5);
  assert.deepEqual(ids(frame), ['C', 'B', 'A']);
  assert.deepEqual(frame.rows.map(({ lane }) => lane), [1, 1, 1]);
  assert.deepEqual(second.evaluate(2.5), frame);
});

test('animates entry and decorative exit by retained event times through rapid replacement', () => {
  const dataset = fixture([['A', [10, 1, 10, 1]], ['B', [1, 10, 1, 10]]]);
  const { evaluate } = prepareRankingMotion(dataset, 1, {
    ...settings, position: 'instant', sampling: 'step',
    entry: { type: 'slideFade', easing: 'ease-in', distance: 20, duration: 1.5 },
    exit: { type: 'slideFade', easing: 'linear', distance: 12, duration: 1.5 },
  }, 3);
  assert.deepEqual(evaluate(0).rows, [{ id: 'A', name: 'Name A', rank: 1, lane: 0, value: 10 }]);
  const first = evaluate(1.25);
  assert.deepEqual(ids(first), ['B']);
  close(first.rows[0].opacity, (1 / 6) ** 2);
  close(first.rows[0].offsetX, -20 * (1 - (1 / 6) ** 2));
  assert.deepEqual(Object.keys(first.exits[0]).sort(), ['id', 'lane', 'name', 'offsetX', 'opacity']);
  assert.equal(first.exits[0].id, 'A');
  close(first.exits[0].opacity, 5 / 6);
  close(first.exits[0].offsetX, 2);
  const second = evaluate(2.25);
  assert.deepEqual(ids(second), ['A']);
  assert.deepEqual(second.exits.map(({ id }) => id), ['B']);
  close(second.rows[0].opacity, first.rows[0].opacity);
  assert.deepEqual(evaluate(1.25), first);
  assert.equal(evaluate(4.5).exits, undefined);
  assert.equal(evaluate(4.5).rows[0].value, 10);
  assert.equal(evaluate(4.5).rows[0].opacity, undefined);
});

test('step sampling holds the left observation; linear samples never bridge missing data', () => {
  const dataset = fixture([['A', [20, null, 30, 40]], ['B', [10, 10, 10, 10]], ['C', [null, 50, null, null]]]);
  const linear = prepareRankingMotion(dataset, 3, settings, 3);
  const step = prepareRankingMotion(dataset, 3, { ...settings, sampling: 'step' }, 3);
  assert.deepEqual(step.evaluate(0.5).rows.map(({ value }) => value), [20, 10]);
  assert.deepEqual(ids(step.evaluate(1)), ['C', 'B']);
  assert.deepEqual(ids(step.evaluate(1.5)), ['C', 'B']);
  assert.deepEqual(step.evaluate(2.5).rows.map(({ value }) => value), [30, 10]);
  assert.deepEqual(ids(linear.evaluate(0.5)), ['B']);
  assert.deepEqual(ids(linear.evaluate(1)), ['C', 'B']);
  assert.deepEqual(ids(linear.evaluate(1.5)), ['B']);
  assert.deepEqual(linear.evaluate(2.5).rows.map(({ value }) => value), [35, 10]);
});

test('keeps exact last observed values and animates a label-only exit after an availability loss', () => {
  const dataset = fixture([['A', [50, 60, null]], ['B', [10, 10, 10]]]);
  const { evaluate } = prepareRankingMotion(dataset, 1, {
    ...settings, entry: { ...instant, type: 'slide' }, exit: { ...instant, type: 'fade' },
  }, 2);
  assert.equal(evaluate(1).rows[0].value, 60);
  assert.equal(evaluate(1).exits, undefined);
  assert.deepEqual(ids(evaluate(1.25)), ['B']);
  assert.equal(evaluate(1.25).rows[0].opacity, 1);
  assert.equal(evaluate(1.25).rows[0].offsetX, -13.5);
  assert.deepEqual(evaluate(1.25).exits, [{ id: 'A', name: 'Name A', lane: 0, opacity: 0.75, offsetX: 0 }]);
});

test('bounds transitions to the episode end so final step observations are fully visible without an ending', () => {
  const dataset = fixture([['A', [10, 1, 10]], ['B', [1, 10, 1]]]);
  const fade = { ...instant, type: 'fade', duration: 5 };
  const { evaluate } = prepareRankingMotion(dataset, 1, {
    ...settings, sampling: 'step', positionDuration: 5, entry: fade, exit: fade,
  }, 2, 2);
  close(evaluate(1.5).rows[0].lane, 0.225);
  close(evaluate(1.5).rows[0].opacity, 0.5);
  close(evaluate(1.5).exits[0].opacity, 0.5);
  assert.deepEqual(evaluate(2), { rows: [{ id: 'A', name: 'Name A', rank: 1, lane: 0, value: 10 }] });
});
