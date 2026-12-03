import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createRankingFrame, formatPopulation, populationScale, valueAt } from '../src/components/ranking/ranking.ts';
import { parsePopulation } from '../src/datasets/population.ts';
import { progressAt, yearAt } from '../src/timeline/timeline.ts';

const load = path => readFileSync(new URL(path, import.meta.url));
const dataset = parsePopulation(JSON.parse(load('../public/data/population-un-wpp-2024.json')));
const codes = frame => frame.rows.map(row => row.id);

test('pinned source hash, yearly boundary values, and entity filters', () => {
  const hash = createHash('sha256').update(load('../data/source/owid-un-wpp-2024.csv')).digest('hex');
  assert.equal(dataset.sourceSha256, hash);
  assert.deepEqual([dataset.startYear, dataset.endYear, dataset.entities.length], [1950, 2023, 237]);
  assert.deepEqual(codes(createRankingFrame(dataset, 1950, 3)), ['CHN', 'IND', 'USA']);
  const finalFrame = createRankingFrame(dataset, 2023, 3);
  assert.deepEqual(codes(finalFrame), ['IND', 'CHN', 'USA']);
  assert.equal(finalFrame.rows[0].value, 1_438_069_597);
  assert.equal(populationScale(dataset), 1_438_069_597);
  assert.ok(dataset.entities.some(entity => entity.id === 'OWID_KOS'));
  assert.ok(dataset.entities.every(entity => entity.id !== 'OWID_WRL' && entity.values.length === 74));
  assert.throws(() => parsePopulation({ ...dataset, entities: [dataset.entities[0], dataset.entities[0]] }), /duplicate/);
  assert.throws(() => parsePopulation({ ...dataset, entities: [{ id: 'XX', name: 'Test', values: [0] }] }), /series/);
});

test('interpolates adjacent estimates but preserves missing data and real zeros', () => {
  const fixture = { id: 'Z', name: 'Test series', values: [0, 30, null, 50] };
  assert.equal(valueAt(fixture, 0), 0);
  assert.equal(valueAt(fixture, 0.5), 15);
  assert.equal(valueAt(fixture, 1.5), null);
  assert.equal(valueAt(fixture, 2), null);
  assert.equal(valueAt(fixture, 2.5), null);
  assert.equal(valueAt(fixture, 3), 50);
  assert.equal(formatPopulation(544_044_355), '544.04M');
  assert.equal(formatPopulation(1_438_069_597), '1.44B');
});

test('rank order follows exact interpolated values with continuous lane motion and stable ties', () => {
  const crossing = {
    startYear: 2000, endYear: 2001,
    entities: [{ id: 'B', name: 'Rising', values: [0, 100] }, { id: 'A', name: 'Flat', values: [55, 55] }],
  };
  const before = createRankingFrame(crossing, 2000.5, 2);
  const after = createRankingFrame(crossing, 2000.6, 2);
  assert.deepEqual(codes(before), ['A', 'B']);
  assert.deepEqual(codes(after), ['B', 'A']);
  assert.equal(after.rows[0].rank, 1);
  assert.ok(before.rows[0].lane > 0 && before.rows[0].lane < after.rows[1].lane);
  assert.deepEqual(codes(createRankingFrame({ ...crossing, entities: [
    crossing.entities[1], { ...crossing.entities[0], values: [55, 55] },
  ] }, 2000.55, 2)), ['A', 'B']);
  assert.deepEqual(createRankingFrame(crossing, 2000.5, 2), before);
  assert.deepEqual(codes(createRankingFrame(crossing, 2000.6, 1)), ['B']);
});

test('timeline uses elapsed time, clamps endpoints, and samples arbitrary positions', () => {
  assert.equal(progressAt(0.25, 3000, 12000), 0.5);
  assert.equal(progressAt(0.25, -100, 12000), 0.25);
  assert.equal(progressAt(0.75, 12000, 12000), 1);
  assert.equal(yearAt(1950, 2023, 0.5), 1986.5);
  assert.equal(yearAt(1950, 2023, 2), 2023);
});

test('looping uses elapsed time across one or more wraps without accumulating drift', () => {
  assert.equal(progressAt(0.75, 2999, 12000, true), 0.75 + 2999 / 12000);
  assert.equal(progressAt(0.75, 3000, 12000, true), 0);
  assert.equal(progressAt(0.75, 30000, 12000, true), 0.25);
});
