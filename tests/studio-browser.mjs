import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const target = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/worldframe/');
target.hash = '';
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: true });
  const back = () => page.getByRole('link', { name: 'Back to templates', exact: true }).click();
  const waitHome = () => page.getByRole('heading', { name: 'Templates', exact: true }).waitFor();
  const saved = () => page.getByText('Saved locally', { exact: true }).waitFor();
  const rows = () => page.locator('[data-country]');
  const snapshot = () => rows().evaluateAll(nodes => nodes.map(node => node.outerHTML));
  const rowCount = () => page.getByRole('slider', { name: 'Visible ranking rows', exact: true });
  const panel = name => page.getByRole('tab', { name, exact: true }).click();
  const playhead = () => page.getByRole('slider', { name: 'Timeline position' });
  const decide = accept => page.once('dialog', dialog => accept ? dialog.accept() : dialog.dismiss());
  const libraryKey = 'worldframe:template-studio:library:1';
  const localRecords = () => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.records ?? [], libraryKey);

  await page.goto(target.href);
  await waitHome();
  assert.equal((await localRecords()).length, 0);
  await button('New template').click();
  await page.getByRole('textbox', { name: 'Template name' }).fill('Studio test');
  await button('Create draft').click();
  await saved();
  await rowCount().fill('10');
  await page.getByText('Unsaved changes', { exact: true }).waitFor();
  const draftHash = new URL(page.url()).hash;
  decide(false);
  await back();
  await page.waitForURL(url => url.hash === draftHash);
  assert.equal(new URL(page.url()).hash, draftHash);
  assert.equal(await rowCount().inputValue(), '10');
  await button('Save draft').click();
  await saved();
  await page.reload();
  await saved();
  assert.equal(await rowCount().inputValue(), '10');

  await page.getByRole('checkbox', { name: 'Show time indicator' }).uncheck();
  await button('Approve').click();
  const dialog = page.getByRole('dialog', { name: 'Approve template' });
  await dialog.getByText(/Show the time indicator/).waitFor();
  assert.ok(await dialog.getByRole('button', { name: 'Approve version' }).isDisabled());
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('checkbox', { name: 'Show time indicator' }).check();
  await button('Approve').click();
  await dialog.getByText(/passed checks/).waitFor();
  await dialog.getByRole('button', { name: 'Approve version' }).click();
  await button('Create draft revision').waitFor();
  assert.equal(await rowCount().count(), 0);
  const v1Hash = new URL(page.url()).hash;
  const v1 = (await localRecords()).find(item => item.state === 'approved');
  assert.equal(v1.version, 1);
  assert.equal(v1.creative.ranking.layout.visibleRows, 10);
  assert.equal('episodeContent' in v1, false);
  await playhead().fill('0.5');
  const originalFrame = await snapshot();
  assert.equal(originalFrame.length, 10);
  const [exported] = await Promise.all([page.waitForEvent('download'), button('Export version').click()]);
  const contents = await readFile(await exported.path());
  assert.deepEqual(JSON.parse(contents), v1);

  await button('Create draft revision').click();
  await saved();
  await rowCount().fill('12');
  await button('Approve').click();
  await dialog.getByText(/passed checks/).waitFor();
  await dialog.getByRole('button', { name: 'Approve version' }).click();
  await button('Create draft revision').waitFor();
  assert.deepEqual((await localRecords()).filter(item => item.state === 'approved').map(item => item.version).sort(), [1, 2]);
  assert.deepEqual((await localRecords()).find(item => item.version === 1), v1);
  await back();
  await waitHome();
  const family = page.getByTestId('template-card').filter({ has: page.getByRole('heading', { name: 'Studio test', exact: true }) });
  await family.locator('summary').filter({ hasText: 'Version history' }).click();
  await family.getByRole('button', { name: 'Open version 1', exact: true }).click();
  await page.waitForURL(url => url.hash === v1Hash);
  await button('Create draft revision').waitFor();
  await back();
  await waitHome();
  const thumbnail = page.locator('.ranking-composition').first();
  await thumbnail.locator('[data-country]').first().waitFor();
  const thumbBefore = await thumbnail.innerHTML();
  await page.waitForTimeout(100);
  assert.equal(await thumbnail.innerHTML(), thumbBefore);
  const [historyExport] = await Promise.all([
    page.waitForEvent('download'),
    (async () => {
      await family.locator('summary').filter({ hasText: 'Version history' }).click();
      await family.getByRole('button', { name: 'Export version 1', exact: true }).click();
    })(),
  ]);
  assert.deepEqual(JSON.parse(await readFile(await historyExport.path())), v1);
  await family.getByRole('button', { name: 'Template actions for Studio test', exact: true }).click();
  await button('Duplicate').click();
  const copy = page.getByTestId('template-card').filter({ has: page.getByRole('heading', { name: 'Studio test copy', exact: true }) });
  await copy.getByRole('button', { name: 'Template actions for Studio test copy', exact: true }).click();
  await button('Rename').click();
  await page.getByRole('textbox', { name: 'Template name' }).fill('Independent draft');
  await button('Save name').click();
  const variation = page.getByTestId('template-card').filter({ has: page.getByRole('heading', { name: 'Independent draft', exact: true }) });
  await variation.getByRole('button', { name: 'Open', exact: true }).click();
  await saved();
  assert.equal(await rowCount().inputValue(), '12');
  await rowCount().fill('9');
  await button('Save draft').click();
  assert.deepEqual((await localRecords()).filter(item => item.state === 'approved').map(item =>
    item.creative.ranking.layout.visibleRows), [10, 12]);
  // Review inspects the actual rendered fixture, not just the input schema.
  await page.getByRole('button', { name: 'Editorial header', exact: true }).click();
  await panel('Style');
  await page.getByRole('spinbutton', { name: 'Editorial font size value', exact: true }).fill('52');
  await page.getByRole('spinbutton', { name: 'Editorial line height value', exact: true }).fill('180');
  await panel('Layout');
  await page.getByRole('button', { name: 'Ranking visualization', exact: true }).click();
  await rowCount().fill('12');
  await page.getByRole('spinbutton', { name: 'Vertical padding value', exact: true }).fill('46');
  await page.getByRole('spinbutton', { name: 'Component spacing value', exact: true }).fill('40');
  await button('Approve').click();
  await dialog.getByText(/not enough room|does not fit/i).first().waitFor();
  assert.ok(await dialog.getByRole('button', { name: 'Approve version' }).isDisabled());
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  decide(true);
  await back();
  await waitHome();
  await variation.getByRole('button', { name: 'Template actions for Independent draft', exact: true }).click();
  decide(true);
  await button('Delete').click();
  assert.equal(await variation.count(), 0);
  assert.deepEqual((await localRecords()).filter(item => item.state === 'approved').map(item => item.version).sort(), [1, 2]);
  await page.goto(new URL(v1Hash, target).href);
  await button('Create draft revision').waitFor();
  await playhead().fill('0.5');
  assert.deepEqual(await snapshot(), originalFrame);
  await back();
  await waitHome();
  const input = page.locator('input[type=file]');
  const upload = (payload, name = 'template.json') => input.setInputFiles({
    name, mimeType: 'application/json', buffer: Buffer.isBuffer(payload) ? payload : Buffer.from(JSON.stringify(payload)),
  });
  await upload(contents);
  await page.getByText(/exact template is already/).waitFor();
  await upload({ ...v1, name: 'Conflicting snapshot' });
  await page.getByText(/already exists with different content/i).waitFor();
  assert.deepEqual((await localRecords()).find(item => item.version === 1), v1);
  await upload({ ...v1, creativeSchemaVersion: 999 });
  await page.getByText(/unsupported|schema version|must use creative schema/i).first().waitFor();
  await upload(Buffer.from('{bad'), 'invalid.json');
  await page.getByText(/could not read.*JSON/i).waitFor();
  await upload({ ...v1, templateId: crypto.randomUUID(), versionId: crypto.randomUUID(), name: 'Portable snapshot' });
  await page.getByRole('heading', { name: 'Portable snapshot' }).waitFor();
  const imported = (await localRecords()).find(item => item.name === 'Portable snapshot');
  await page.goto(new URL(`#/templates/${imported.templateId}/${imported.versionId}`, target).href);
  await playhead().fill('0.5');
  assert.deepEqual(await snapshot(), originalFrame, 'Imported template renders the same frame');

  const recovered = await browser.newContext();
  await recovered.addInitScript(record => {
    const key = 'worldframe:ranking-lab:population-history:preferences';
    if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify({
      creative: record.creative, episodeContent: { title: 'Private test title', subtitle: '' }, loop: false,
    }));
  }, v1);
  const migration = await recovered.newPage();
  await migration.goto(target.href);
  await migration.getByRole('heading', { name: 'Recovered Ranking Lab' }).waitFor();
  await migration.reload();
  await migration.getByRole('heading', { name: 'Recovered Ranking Lab' }).waitFor();
  assert.equal(await migration.getByRole('heading', { name: 'Recovered Ranking Lab' }).count(), 1);
  const acquired = await migration.evaluate(key => JSON.parse(localStorage.getItem(key)).records, libraryKey);
  assert.equal(acquired.length, 1);
  assert.deepEqual(acquired[0].creative, v1.creative);
  assert.equal(JSON.stringify(acquired).includes('Private test title'), false);
  await recovered.close();
  const mobile = await context.newPage();
  await mobile.setViewportSize({ width: 375, height: 667 });
  await mobile.goto(target.href);
  await mobile.getByTestId('template-thumbnail').first().waitFor();
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 375);
  const thumbSize = await mobile.getByTestId('template-thumbnail').first().boundingBox();
  assert.ok(thumbSize && Math.abs(thumbSize.width / thumbSize.height - 9 / 16) < 0.02);
  await mobile.close();
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`Template Studio passed at ${target.href}: lifecycle, import/export, fixture validation, previews, recovery, and unsaved guards.`);
} finally {
  await browser.close();
}
