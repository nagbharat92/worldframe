import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultCompositionCreative, resolveRankingCreative } from '../src/components/composition/creative.ts';
import { defaultRankingCreative } from '../src/components/ranking/creative.ts';
import {
  approveDraft, createDraft, deleteDraft, duplicateTemplate, emptyLibrary, importTemplate, parseLibrary, parseTemplate,
  renameDraft, reviseTemplate, saveDraft, templateKey, templateNameLimit,
} from '../src/studio/templates.ts';

const clone = value => JSON.parse(JSON.stringify(value));
const reverseObjectOrder = value => {
  if (Array.isArray(value)) return value.map(reverseObjectOrder);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).reverse().map(([key, item]) => [key, reverseObjectOrder(item)]));
  }
  return value;
};
const uuidV4 = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;

test('draft, approved snapshot and library round-trip with authored creative settings intact', () => {
  const creative = clone(defaultCompositionCreative);
  creative.stack.order.reverse();
  creative.stack.components.brand.visible = true;
  creative.stack.components.time.spacingBefore = 17;
  creative.brand.name = 'Frame Studio';
  creative.tokens.fontFamily = 'mono';
  creative.ranking.style.trackColor = '#AABBCC';
  creative.ranking.layout.arrangement = 'inline';
  creative.editorial.letterSpacing = -1.25;
  creative.motion.timing.story = 37.25;
  creative.motion.ranking.entry.type = 'slide';
  creative.motion.components.ranking.entrance.type = 'reveal';
  creative.motion.stagger.exit.enabled = true;
  const draft = createDraft('  Population story  ', creative);

  assert.equal(draft.name, 'Population story');
  assert.match(draft.templateId, uuidV4);
  assert.equal(templateKey(draft), `${draft.templateId}/draft`);
  assert.deepEqual(draft.output, { width: 1080, height: 1920 });
  assert.equal(draft.engine, 'ranking');
  assert.deepEqual(draft.creative, creative);
  assert.deepEqual(parseTemplate(clone(draft)), draft);
  creative.stack.order.reverse();
  assert.notDeepEqual(draft.creative.stack.order, creative.stack.order);

  const recovered = { ...emptyLibrary, recoveredLegacy: true };
  const library = importTemplate(recovered, draft);
  const approvedLibrary = approveDraft(library, draft.templateId);
  const [approved] = approvedLibrary.records;
  assert.equal(approved.state, 'approved');
  assert.equal(approved.version, 1);
  assert.equal(approved.templateId, draft.templateId);
  assert.match(approved.versionId, uuidV4);
  assert.notEqual(approved.versionId, approved.templateId);
  assert.equal(templateKey(approved), `${draft.templateId}/${approved.versionId}`);
  assert.deepEqual(approved.creative, draft.creative);
  assert.deepEqual(parseTemplate(clone(approved)), approved);
  assert.deepEqual(parseLibrary(clone(approvedLibrary)), approvedLibrary);
  assert.deepEqual(parseLibrary(clone(emptyLibrary)), emptyLibrary);
  assert.equal(approvedLibrary.recoveredLegacy, true);
  assert.equal(recovered.records.length, 0);
});

test('only legacy drafts migrate, preserving v1 ranking and v2 composition edits', () => {
  const envelope = createDraft('Legacy draft');
  const ranking = clone(defaultRankingCreative);
  ranking.layout.horizontalPadding = 54;
  ranking.layout.arrangement = 'inside';
  ranking.style.trackColor = '#aa1234';
  ranking.visibility.rank = false;
  const composition = clone(defaultCompositionCreative);
  delete composition.motion;
  composition.schemaVersion = 2;
  composition.brand.name = 'Older brand';
  composition.stack.components.brand.visible = true;
  composition.stack.components.time.spacingBefore = 27;

  for (const creative of [ranking, composition]) {
    const raw = { ...envelope, creativeSchemaVersion: creative.schemaVersion, creative };
    const [migrated] = importTemplate(emptyLibrary, raw).records;
    assert.equal(migrated.state, 'draft');
    assert.equal(migrated.templateId, envelope.templateId);
    assert.equal(migrated.creativeSchemaVersion, 3);
    assert.equal(migrated.creative.schemaVersion, 3);
    assert.deepEqual(migrated.creative.motion.timing, { intro: 0, story: 24, ending: 0 });
    const { motion, schemaVersion, ...retained } = migrated.creative;
    assert.equal(motion.ranking.position, 'legacy');
    if (creative.schemaVersion === 1) assert.deepEqual(resolveRankingCreative(migrated.creative), ranking);
    else assert.deepEqual({ ...retained, schemaVersion: 2 }, composition);
    assert.deepEqual(parseTemplate(clone(migrated)), migrated);
    assert.throws(() => parseTemplate({
      ...raw, state: 'approved', versionId: 'legacy-version', version: 1, approvedAt: envelope.modifiedAt,
    }), /older approvals cannot migrate/);
  }
});

test('validates portable structure, metadata, keys and creative values without silently dropping fields', () => {
  const draft = createDraft('Portable');
  const approved = approveDraft(importTemplate(emptyLibrary, draft), draft.templateId).records[0];
  assert.equal(parseTemplate({ ...draft, templateId: 'Team_1-original', createdAt: '2024-02-29T04:05:06Z' })
    .createdAt, '2024-02-29T04:05:06.000Z');

  for (const extra of ['dataset', 'episode', 'workspace', 'playback', 'versionId', 'duration']) {
    assert.throws(() => parseTemplate({ ...draft, [extra]: null }), /template fields/);
  }
  for (const [invalid, error] of [
    [{ ...draft, formatVersion: 2 }, /format version/],
    [{ ...draft, engine: 'timeline' }, /ranking engine/],
    [{ ...draft, state: 'published' }, /template state/],
    [{ ...draft, templateId: 'wrong/id' }, /template ID/],
    [{ ...draft, templateId: '%2F' }, /template ID/],
    [{ ...draft, name: ' \t ' }, /template name/],
    [{ ...draft, name: 'x'.repeat(templateNameLimit + 1) }, /template name/],
    [{ ...draft, creativeSchemaVersion: 2 }, /versions do not match/],
    [{ ...draft, creativeSchemaVersion: 4 }, /creative schema version/],
    [{ ...draft, output: { width: 1920, height: 1080 } }, /output/],
    [{ ...draft, output: { ...draft.output, aspect: '9:16' } }, /output/],
    [{ ...draft, createdAt: '2025-02-29T12:00:00Z' }, /creation date/],
    [{ ...draft, createdAt: '2024-02-29' }, /UTC ISO/],
    [{ ...draft, createdAt: '2025-03-01T24:00:00Z' }, /creation date/],
    [{ ...draft, modifiedAt: '2000-01-01T00:00:00Z' }, /precedes creation/],
    [{ ...approved, approvedAt: '2000-01-01T00:00:00Z' }, /precedes modification/],
    [{ ...approved, versionId: 'draft' }, /version ID/],
    [{ ...approved, versionId: approved.templateId }, /version ID/],
    [{ ...approved, version: 1.5 }, /positive safe integer/],
    [{ ...approved, version: 0 }, /positive safe integer/],
    [{ ...approved, version: Number.MAX_SAFE_INTEGER + 1 }, /positive safe integer/],
  ]) assert.throws(() => parseTemplate(invalid), error);

  for (const [edit, error] of [
    [d => { d.stack.components.source.visible = false; }, /source.visible/],
    [d => { d.motion.timing.story = 180.25; }, /motion.timing.story/],
    [d => { d.motion.timing.story = Infinity; }, /portable JSON/],
    [d => { d.episode = {}; }, /composition/],
    [d => { d.cycle = d; }, /portable JSON/],
    [d => { d.stack.order.extra = 'not indexed'; }, /portable JSON/],
    [d => { Object.defineProperty(d.ranking, 'hidden', { value: 'extra' }); }, /portable JSON/],
    [d => { Object.defineProperty(d.brand, 'name', { get() { assert.fail('JSON validation invoked an accessor'); } }); },
      /portable JSON/],
  ]) {
    const creative = clone(draft.creative);
    edit(creative);
    assert.throws(() => parseTemplate({ ...draft, creative }), error);
  }

  assert.throws(() => parseLibrary({ ...emptyLibrary, recoveredLegacy: 'false' }), /template library/);
  assert.throws(() => parseLibrary({ ...emptyLibrary, records: Array(1) }), /template library/);
  assert.throws(() => parseLibrary({ ...emptyLibrary, episode: {} }), /template library/);
});

test('import is idempotent across object key order, but rejects draft, version ID and version number conflicts', () => {
  const draft = createDraft('Conflict');
  const approved = approveDraft(importTemplate(emptyLibrary, draft), draft.templateId).records[0];
  const library = importTemplate(importTemplate(emptyLibrary, draft), approved);
  assert.equal(importTemplate(library, reverseObjectOrder(clone(draft))), library);
  assert.equal(importTemplate(library, reverseObjectOrder(clone(approved))), library);
  assert.throws(() => importTemplate(library, { ...draft, name: 'Different draft' }), /different draft/);
  assert.throws(() => importTemplate(library, { ...approved, name: 'Edited snapshot' }), /version ID/);
  assert.throws(() => importTemplate(library, { ...approved, templateId: 'another-family' }), /another template/);
  assert.throws(() => importTemplate(library, { ...approved, versionId: 'alternate-v1' }), /version number/);
  assert.throws(() => parseLibrary({
    ...library, records: [...library.records, { ...approved, versionId: 'alternate-v1' }],
  }), /version number/);
  const later = { ...approved, versionId: 'imported-v7', version: 7 };
  const withLater = importTemplate(library, later);
  assert.deepEqual(withLater.records, [draft, approved, later]);
  const next = approveDraft(withLater, draft.templateId);
  assert.deepEqual(next.records.map(r => r.version), [8, 1, 7]);
});

test('revisions and duplicates leave existing approved snapshots immutable', () => {
  const draft = createDraft('First name');
  const initial = approveDraft(importTemplate(emptyLibrary, draft), draft.templateId);
  const [approved] = initial.records;
  const prior = clone(approved);
  assert.throws(() => { approved.creative.brand.name = 'illegal mutation'; }, TypeError);
  const revised = reviseTemplate(initial, approved);
  const revision = revised.records.find(record => record.state === 'draft');
  assert.equal(revision.templateId, approved.templateId);
  assert.deepEqual(revision.creative, approved.creative);
  assert.equal('versionId' in revision, false);
  assert.throws(() => reviseTemplate(revised, approved), /already has a draft/);
  assert.throws(() => renameDraft(initial, approved.templateId, 'invalid'), /draft not found/);
  assert.deepEqual(deleteDraft(revised, draft.templateId), initial);
  assert.equal(renameDraft(revised, draft.templateId, '  First name  '), revised);

  const edits = clone(revision.creative);
  edits.brand.name = 'New brand';
  const saved = saveDraft(renameDraft(revised, draft.templateId, '  Second name  '), draft.templateId, edits);
  edits.brand.name = 'Unsaved change';
  const after = approveDraft(saved, draft.templateId);
  const next = after.records.find(record => record.version === 2);
  assert.equal(next.name, 'Second name');
  assert.equal(next.creative.brand.name, 'New brand');
  assert.notEqual(next.versionId, approved.versionId);
  assert.equal(after.records[0], approved);
  assert.deepEqual(after.records[0], prior);
  assert.deepEqual(revision.creative, prior.creative);

  const duplicated = duplicateTemplate(after, next);
  const copy = duplicated.records.at(-1);
  assert.equal(copy.state, 'draft');
  assert.equal(copy.name, 'Second name copy');
  assert.notEqual(copy.templateId, draft.templateId);
  assert.deepEqual(copy.creative, next.creative);
  assert.notEqual(copy.creative, next.creative);
  const named = duplicateTemplate(duplicated, copy, ' Custom name ');
  assert.equal(named.records.at(-1).name, 'Custom name');
});
