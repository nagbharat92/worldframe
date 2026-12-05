import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/worldframe/');
url.searchParams.set('view', 'master');
url.hash = '/labs/ranking';
const shots = process.env.PLATFORM_SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
const desktop = { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' };
const select = page => page.getByRole('combobox', { name: 'Artboard preview' });
const layer = page => page.locator('.platform-layer');
const artwork = page => page.locator('.publication-artwork');
const tools = page => page.getByRole('group', { name: 'Viewport controls' });
const shot = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });
const ready = async page => {
  await page.goto(url.href);
  await page.locator('[data-layout=valid] .chart-value').first().waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => {}));
};

try {
  const page = await browser.newPage(desktop);
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await ready(page);
  const original = await artwork(page).innerHTML();
  assert.equal(await layer(page).count(), 0);
  await shot(page, '01-clean-artwork');
  await select(page).selectOption('safe-zones');
  assert.equal(await layer(page).locator('[data-region]').count(), 6);
  assert.equal(await layer(page).locator('[data-region]').first().evaluate(node => getComputedStyle(node).fill), 'rgb(244, 214, 97)');
  for (const role of ['headline', 'value', 'time']) {
    await layer(page).locator(`[data-collision="${role}"]`).first().waitFor();
  }
  assert.equal(await artwork(page).innerHTML(), original, 'diagnostic mode must not modify publication DOM');
  await shot(page, '02-safe-zones-and-collisions');
  const geometry = () => layer(page).locator('[data-collision]').evaluateAll(nodes =>
    nodes.map(node => [node.dataset.collision, node.dataset.regions, ...['x', 'y', 'width', 'height'].map(key => +node.getAttribute(key))]));
  const beforeZoom = await geometry();
  await tools(page).getByRole('button', { name: 'Zoom in', exact: true }).click();
  await select(page).selectOption('clean');
  await select(page).selectOption('safe-zones');
  const afterZoom = await geometry();
  assert.equal(afterZoom.length, beforeZoom.length);
  for (const [index, before] of beforeZoom.entries()) {
    assert.deepEqual(afterZoom[index].slice(0, 2), before.slice(0, 2));
    afterZoom[index].slice(2).forEach((value, i) => assert.ok(Math.abs(value - before[i + 2]) < .0002));
  }
  await tools(page).getByRole('button', { name: 'Reset viewport' }).click();
  await select(page).selectOption('interface');
  assert.equal(await layer(page).locator('[data-interface-region]').count(), 6);
  await shot(page, '03-platform-interface');

  await select(page).selectOption('safe-zones');
  await page.getByRole('slider', { name: 'Timeline position' }).fill('0.35');
  await page.waitForFunction(() => document.querySelector('[data-year]')?.getAttribute('data-year') !== '1950');
  const seekYear = await page.locator('[data-year]').textContent();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForFunction(year => document.querySelector('[data-year]')?.textContent !== year, seekYear);
  assert.equal(await layer(page).locator('[data-region]').count(), 6);
  await layer(page).locator('[data-collision]').first().waitFor();
  await shot(page, '04-collisions-during-playback');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();

  const board = page.locator('.artboard');
  const workspaceBox = await board.boundingBox();
  const artworkNode = await artwork(page).elementHandle();
  await tools(page).getByRole('button', { name: 'Mobile preview' }).click();
  assert.equal(await page.getByRole('complementary', { name: 'Inspector' }).count(), 0);
  assert.equal(await page.locator('.artboard-label').count(), 0);
  assert.ok(await tools(page).getByRole('button', { name: 'Workspace' }).evaluate(node => node === document.activeElement));
  assert.ok(await artwork(page).evaluate((node, initial) => node === initial, artworkNode), 'mobile retains the same renderer node');
  assert.ok(Math.abs((await board.boundingBox()).width - 390) < 1);
  await select(page).selectOption('interface');
  assert.equal(await layer(page).locator('[data-collision]').count(), 0);
  const mobileYear = await page.locator('[data-year]').textContent();
  await tools(page).getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForFunction(year => document.querySelector('[data-year]')?.textContent !== year, mobileYear);
  await tools(page).getByRole('button', { name: 'Pause', exact: true }).click();
  await shot(page, '05-mobile-interface');
  await select(page).selectOption('clean');
  await shot(page, '06-mobile-clean');
  await page.keyboard.press('Escape');
  assert.equal(await select(page).inputValue(), 'safe-zones');
  assert.deepEqual(await board.boundingBox(), workspaceBox);
  assert.ok(await tools(page).getByRole('button', { name: 'Mobile preview' }).evaluate(node => node === document.activeElement));
  await page.getByRole('tab', { name: 'Data', exact: true }).click();
  const title = page.getByRole('textbox', { name: 'Episode title' });
  const originalTitle = await title.inputValue();
  const headlineWidth = () => layer(page).locator('[data-collision=headline]').first().getAttribute('width');
  const originalWidth = await headlineWidth();
  await title.fill('Population through the years');
  await page.waitForFunction(width => {
    const mark = document.querySelector('[data-collision=headline]');
    return mark?.getAttribute('width') !== width;
  }, originalWidth);
  await title.fill(originalTitle);
  await layer(page).locator('[data-collision=headline]').first().waitFor();
  assert.deepEqual(errors, []);
  await page.close();

  const narrow = await browser.newPage({ ...desktop, viewport: { width: 320, height: 650 }, hasTouch: true });
  await ready(narrow);
  await tools(narrow).getByRole('button', { name: 'Mobile preview' }).click();
  await select(narrow).selectOption('interface');
  const narrowBox = await narrow.locator('.artboard').boundingBox();
  const narrowTools = await tools(narrow).boundingBox();
  assert.ok(narrowBox.width <= 296 && narrowBox.y + narrowBox.height < narrowTools.y);
  assert.ok(narrowTools.x >= 0 && narrowTools.x + narrowTools.width <= 320);
  await tools(narrow).getByRole('button', { name: 'Workspace' }).click();
  await narrow.close();

  // Disposable sandbox preferences, not a shipped preset or platform template.
  const fitted = await browser.newPage(desktop);
  const { creative } = JSON.parse(readFileSync(new URL('../templates/example-draft.json', import.meta.url)));
  Object.assign(creative.tokens, { backgroundColor: '#262626', primaryTextColor: '#f5f5f5',
    secondaryTextColor: '#bdbdbd', accentColor: '#c4c4c4' });
  Object.assign(creative.stack, { order: ['brand', 'editorial', 'time', 'source', 'ranking'],
    horizontalPadding: 54, verticalPadding: 46, spacing: 6 });
  creative.stack.components.brand.visible = true;
  Object.assign(creative.brand, { iconSize: 13, fontSize: 11, spacing: 6 });
  Object.assign(creative.editorial, { fontSize: 48, fontWeight: 750, lineHeight: 100, letterSpacing: -2 });
  Object.assign(creative.time, { fontSize: 68, fontWeight: 750 });
  Object.assign(creative.source, { fontSize: 10, lineSpacing: 2, separator: false });
  Object.assign(creative.ranking.layout, { visibleRows: 5, arrangement: 'inside', rowSpacing: 4,
    valueAlignment: 'center', barHeight: 20, internalSpacing: 7 });
  Object.assign(creative.ranking.typography, { nameSize: 16, valueSize: 15, nameWeight: 700, valueWeight: 700 });
  Object.assign(creative.ranking.style, { barCornerRadius: 9, trackOpacity: 70 });
  creative.ranking.visibility.rank = false;
  await fitted.addInitScript(creative => localStorage.setItem('worldframe:ranking-lab:population-history:preferences', JSON.stringify({
    creative, loop: false, artwork: 'editorial', episodeContent: { title: "The world's population", subtitle: '' },
  })), creative);
  await ready(fitted);
  await select(fitted).selectOption('safe-zones');
  assert.equal(await fitted.locator('.chart-row').count(), 5);
  for (const progress of ['0', '0.25', '0.5', '0.75', '1']) {
    await fitted.getByRole('slider', { name: 'Timeline position' }).fill(progress);
    await fitted.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(await layer(fitted).locator('[data-presence=content]').evaluateAll(nodes =>
      nodes.map(node => [node.dataset.collision, node.dataset.regions])),
    [['brand', 'top'], ['brand', 'top']], `V0.8 fixture at ${progress}; V0.8.1 also protects the signature`);
  }
  await fitted.getByRole('slider', { name: 'Timeline position' }).fill('0.5');
  await shot(fitted, '07-fitted-ranking');
  await fitted.close();
  console.log('Platform preview passed: masks, collision roles, zoom, playback, mobile, publication isolation and fitted ranking.');
} finally {
  await browser.close();
}
