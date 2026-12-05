import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { paletteSeeds, treatmentSeeds, typeSeeds } from '../src/brand/seeds.ts';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/worldframe/');
url.hash = '/labs/ranking';
const folder = process.env.PLATFORM_SCREENSHOTS;
if (folder) mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
const ids = ['instagram-reels', 'youtube-shorts', 'tiktok', 'instagram-feed', 'x'];
const assets = [paletteSeeds[0], typeSeeds[0], treatmentSeeds[0], paletteSeeds[2], typeSeeds[2]].map((asset, i) =>
  i < 3 ? asset : { ...asset, state: 'approved', version: 1, versionId: `10000000-0000-4000-8000-00000000000${i}` });
try {
  const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(assets => localStorage.setItem('worldframe:brand-lab:assets:1', JSON.stringify(assets)), assets);
  await page.goto(url.href);
  const art = page.locator('.artboard');
  const board = id => page.locator(`[data-artboard-id="${id}"]`);
  const tools = page.getByRole('group', { name: 'Viewport controls' });
  const mode = page.getByRole('combobox', { name: 'Artboard preview' });
  const timeline = page.getByRole('slider', { name: 'Timeline position' });
  const destinations = page.locator('details').filter({ has: page.getByText('Destinations', { exact: true }) });
  const shot = name => folder && page.screenshot({ path: join(folder, `${name}.png`) });
  const settled = () => page.waitForFunction(() =>
    document.querySelectorAll('.artboard-status:not([data-validation=checking])').length === 5);
  await destinations.locator('summary').click();
  for (const name of ['TikTok', 'Instagram Feed', 'X']) await destinations.getByRole('checkbox', { name, exact: true }).check();
  assert.deepEqual(await art.evaluateAll(nodes => nodes.map(node => node.dataset.artboardId)), ids);
  await settled();
  assert.deepEqual(await page.locator('.artboard-status').evaluateAll(nodes => nodes.map(node => [node.dataset.validation, node.title])),
    Array.from({ length: 5 }, () => ['valid', 'Rendered samples · 95/95 sampled frames']));
  assert.equal(await art.locator('.chart-row').count(), 25);
  assert.equal(await art.locator('.brand-sticker-art').count(), 5);
  await tools.getByRole('button', { name: 'Fit all artboards' }).click();
  await shot('01-five-destinations-clean');
  await mode.selectOption('safe-zones');
  for (const id of ids) {
    await board(id).locator('[data-region]').first().waitFor();
    assert.equal(await board(id).locator('[data-collision][data-presence=content]').count(), 0);
  }
  await shot('02-five-destinations-safe-zones');
  await mode.selectOption('interface');
  assert.equal(await art.locator('[data-mode=interface]').count(), 5);
  assert.equal(await art.locator('[data-context=inline]').count(), 2);
  assert.equal(await art.locator('.publication-artwork .platform-layer').count(), 0);
  await shot('03-five-destinations-platform-interface');
  await mode.selectOption('safe-zones');
  await destinations.getByRole('checkbox', { name: 'Show master', exact: true }).check();
  await tools.getByRole('button', { name: 'Fit all artboards' }).click();
  await board('population-portrait').locator('[data-collision]').first().waitFor();
  await shot('04-master-before-and-derived-after');
  await destinations.getByRole('checkbox', { name: 'Show master', exact: true }).uncheck();
  await tools.getByRole('button', { name: 'Fit all artboards' }).click();

  const geometry = () => art.locator('.composition-stack-inset').evaluateAll(nodes => nodes.map(node => node.getAttribute('style')));
  const originalGeometry = await geometry();
  await timeline.fill('0.5');
  const year = await art.locator('[data-year]').first().textContent();
  assert.equal(new Set(await art.locator('[data-year]').allTextContents()).size, 1);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForFunction(year => {
    const years = [...document.querySelectorAll('.artboard [data-year]')].map(node => node.textContent);
    return years.length === 5 && new Set(years).size === 1 && years[0] !== year;
  }, year);
  assert.deepEqual(await geometry(), originalGeometry);
  await shot('05-synchronized-playback');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();

  await page.getByRole('tab', { name: 'Data', exact: true }).click();
  const title = page.getByRole('textbox', { name: 'Episode title' });
  await title.fill('Population over time');
  assert.deepEqual(await art.locator('.brand-sticker-source').allTextContents(), Array(5).fill('Population over time'));
  await page.getByRole('tab', { name: 'Layout', exact: true }).click();
  const padding = page.getByRole('slider', { name: /Horizontal padding/ });
  await padding.fill('16');
  const rowCount = page.getByRole('slider', { name: /Visible ranking rows/ });
  await rowCount.fill('4');
  assert.equal(await art.locator('.chart-row').count(), 20);
  await settled();
  assert.notDeepEqual(await geometry(), originalGeometry);
  const brand = page.locator('details.ranking-brand-preview');
  await brand.locator('summary').click();
  await page.getByLabel('Preview palette', { exact: true }).selectOption({ label: 'Blue Hour (v1)' });
  await page.getByLabel('Preview typography', { exact: true }).selectOption({ label: 'Mixed Editorial (v1)' });
  await settled();
  assert.deepEqual(await art.locator('.ranking-composition').evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor)),
    Array(5).fill('rgb(237, 245, 250)'));
  assert.equal(await art.locator('.brand-sticker-art').count(), 5);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('worldframe:brand-lab:assets:1'))), assets);
  await shot('06-approved-brand-and-master-changes');

  await page.getByRole('tab', { name: 'Data', exact: true }).click();
  await title.fill('Population and its changes through time across countries and territories. '.repeat(3));
  await page.getByRole('textbox', { name: 'Episode subtitle' }).fill('All the context that must remain visible. '.repeat(9));
  await page.getByRole('tab', { name: 'Layout', exact: true }).click();
  await rowCount.fill('12');
  await settled();
  await page.locator('[data-validation=needs-room]').first().waitFor();
  assert.equal(await board('x').locator('.chart-row').count(), 12);
  await destinations.getByRole('button', { name: 'X: Check fit', exact: true }).click();
  await destinations.getByText('Content exceeds the available layout area', { exact: true }).waitFor();
  await shot('07-unresolved-constraint');

  await page.setViewportSize({ width: 760, height: 530 });
  await destinations.getByRole('button', { name: /^Instagram Feed 4:5/ }).click();
  await mode.selectOption('interface');
  await tools.getByRole('button', { name: 'Mobile preview' }).click();
  assert.equal(await board('instagram-feed').locator('[data-context=inline]').count(), 1);
  assert.equal(await page.getByRole('complementary', { name: 'Inspector' }).count(), 0);
  const footer = await board('instagram-feed').locator('[data-interface-context=post-footer]').boundingBox();
  assert.ok(footer.y + footer.height < (await tools.boundingBox()).y);
  await page.keyboard.press('Escape');
  assert.deepEqual(errors, []);
  console.log('Adaptive browser checks passed: five destinations, sampled fit, synchronized playback, brand versions, master changes, and explicit constraint failure.');
} finally {
  await browser.close();
}
