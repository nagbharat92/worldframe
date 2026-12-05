import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const target = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/worldframe/');
target.hash = '';
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
const key = 'worldframe:brand-lab:assets:1';

async function checkTabLayout(page) {
  const { start, end, gap, tabs } = await page.getByRole('tablist', { name: 'Inspector properties' }).evaluate(list => {
    const style = getComputedStyle(list);
    const bounds = list.getBoundingClientRect();
    return {
      start: bounds.left + parseFloat(style.paddingLeft),
      end: bounds.right - parseFloat(style.paddingRight),
      gap: parseFloat(style.columnGap),
      tabs: [...list.querySelectorAll('[role=tab]')].map(tab => {
        const rect = tab.getBoundingClientRect();
        const label = document.createRange();
        label.selectNodeContents(tab);
        const text = label.getBoundingClientRect();
        return { x: rect.x, right: rect.right, width: rect.width, y: rect.y, textLeft: text.left, textRight: text.right };
      }),
    };
  });
  assert.equal(tabs.length, 3);
  const width = (end - start - 2 * gap) / 3;
  for (const [index, tab] of tabs.entries()) {
    assert.ok(Math.abs(tab.width - width) < 1, 'Every tab gets an equal share of the row');
    assert.ok(Math.abs(tab.x - (start + index * (width + gap))) < 1, 'No spare columns or wrapped tabs');
    assert.equal(tab.y, tabs[0].y);
    assert.ok(tab.textLeft >= tab.x && tab.textRight <= tab.right, 'The label fits inside its tab');
  }
}

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const tab = name => page.getByRole('tab', { name, exact: true }).click();
  const panel = name => page.getByRole('tabpanel', { name, exact: true });
  const button = name => page.getByRole('button', { name, exact: true });
  const boards = () => page.locator('[data-artboard-id]');
  const firstFrame = () => boards().first().locator('.ranking-composition');
  const rows = () => boards().first().locator('[data-country]');
  const rankValues = () => rows().evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')));
  const stored = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  await page.goto(target.href);
  await page.getByRole('link', { name: 'Brand Lab', exact: true }).click();
  await firstFrame().waitFor();
  await rows().first().waitFor();
  await checkTabLayout(page);
  await page.getByRole('tab', { name: 'Color', exact: true }).press('ArrowRight');
  assert.equal(await page.getByRole('tab', { name: 'Typography', exact: true }).getAttribute('aria-selected'), 'true');
  await tab('Color');
  await page.setViewportSize({ width: 320, height: 640 });
  await checkTabLayout(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await boards().count(), 12);
  const allRanks = await boards().evaluateAll(nodes => nodes.map(board =>
    [...board.querySelectorAll('[data-country]')].map(row => row.getAttribute('aria-label'))));
  assert.equal(allRanks[0].length, 5);
  assert.ok(allRanks.every(frame => JSON.stringify(frame) === JSON.stringify(allRanks[0])));
  assert.equal(await firstFrame().locator('.chart-rank, .chart-kicker, .chart-note, .chart-rule').count(), 0);
  assert.equal(await firstFrame().locator('.brand-cover-context').count(), 0);
  assert.equal(await firstFrame().locator('[data-year]').textContent(), '1986');
  assert.equal(await firstFrame().getByText('Sources in caption', { exact: true }).count(), 1);
  assert.equal(await firstFrame().getByText('UN World Population Prospects 2024', { exact: true }).count(), 0);
  const { widths, height } = await rows().evaluateAll(nodes => ({
    widths: nodes.map(node => {
      const bar = Number(node.querySelector('.chart-bar').getAttribute('width'));
      const people = Number(node.getAttribute('aria-label').match(/:\s+([\d,]+) people$/)[1].replaceAll(',', ''));
      return bar / people;
    }),
    height: Number(nodes[0].querySelector('.chart-bar').getAttribute('height')),
  }));
  assert.ok(height >= 14);
  assert.ok(widths.every(width => Math.abs(width / widths[0] - 1) < 1e-8), 'The bold bars share one linear scale');
  const colors = await boards().locator('.ranking-composition').evaluateAll(nodes =>
    nodes.map(node => getComputedStyle(node).backgroundColor));
  assert.equal(new Set(colors).size, 12);
  assert.equal(colors[0], 'rgb(240, 244, 233)');
  const before = await rankValues();
  await button('Zoom in').click();
  await page.getByRole('main').press('ArrowDown');
  await button('Fit selected artboard').click();
  await button('Fit all artboards').click();
  assert.deepEqual(await rankValues(), before);

  const color = panel('Color');
  await color.getByText('Specimen options', { exact: true }).click();
  const credit = color.getByLabel('On-art attribution', { exact: true });
  await credit.selectOption('none');
  assert.equal(await firstFrame().getByText('Sources in caption', { exact: true }).count(), 0);
  await credit.selectOption('full');
  assert.equal(await firstFrame().getByText('UN World Population Prospects 2024', { exact: true }).count(), 1);
  await credit.selectOption('tag');
  await color.getByText('Source details', { exact: true }).click();
  assert.ok(await color.getByRole('link', { name: 'CC BY 3.0 IGO', exact: true }).isVisible());
  await color.getByRole('checkbox', { name: 'Compare labels inside bars' }).check();
  assert.ok(await firstFrame().locator('[data-label-placement=inside]').count() > 0);
  await color.getByText('Country names inside bars / fill', { exact: true }).waitFor({ state: 'attached' });
  await color.getByRole('checkbox', { name: 'Compare labels inside bars' }).uncheck();
  const headline = color.getByRole('textbox', { name: 'Specimen headline' });
  const sampleHeadline = 'A longer headline:\nPast, present & future?';
  await headline.fill(sampleHeadline);
  const sharedHeadlines = await boards().evaluateAll(nodes => nodes.map(board =>
    board.querySelector('.ranking-composition')?.textContent?.includes('Past, present & future?')));
  assert.ok(sharedHeadlines.every(Boolean));
  const fonts = await page.evaluate(async () => {
    const results = await Promise.all(['Fraunces', 'Manrope'].map(name => document.fonts.load(`700 24px "${name}"`, 'Worldframe')));
    return results.map(items => items.some(item => item.status === 'loaded'));
  });
  assert.deepEqual(fonts, [true, true]);
  const sticker = boards().first().locator('[data-treatment="sticker"]');
  const stickerStroke = sticker.locator('.brand-sticker-surface');
  await stickerStroke.waitFor({ state: 'attached' });
  assert.ok(Number(await stickerStroke.getAttribute('stroke-width')) > 0);
  assert.equal(await stickerStroke.getAttribute('href'), `#${await sticker.locator('.brand-sticker-foreground').getAttribute('id')}`);
  await color.getByText('Preview options', { exact: true }).click();
  await color.getByRole('checkbox', { name: 'Show swatches' }).check();
  assert.equal(await page.locator('.brand-board-swatches').count(), 12);
  await color.getByRole('checkbox', { name: 'Mobile preview' }).check();
  const phone = page.getByRole('dialog', { name: 'Mobile-size preview' });
  await phone.locator('.ranking-composition').waitFor();
  await phone.getByRole('button', { name: 'Close', exact: true }).click();
  const background = color.locator('input[type=color]').first();
  await background.fill('#f1e7de');
  assert.equal(await firstFrame().evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(241, 231, 222)');
  const paletteAsset = color.getByRole('region', { name: 'palette asset' });
  const actions = paletteAsset.getByLabel('palette actions');
  await actions.click();
  page.once('dialog', dialog => dialog.accept('Brand test'));
  await paletteAsset.getByRole('button', { name: 'Rename', exact: true }).click();
  await paletteAsset.getByRole('button', { name: 'Save draft', exact: true }).click();
  const savedPalette = (await stored()).find(asset => asset.id === 'matcha');
  assert.equal(savedPalette.name, 'Brand test');
  assert.equal(savedPalette.value.background.toLowerCase(), '#f1e7de');
  page.once('dialog', dialog => dialog.accept());
  await paletteAsset.getByRole('button', { name: 'Approve', exact: true }).click();
  await paletteAsset.getByText('Approved · v1').waitFor();
  const approved = (await stored()).find(asset => asset.id === 'matcha' && asset.state === 'approved');
  const [exported] = await Promise.all([
    page.waitForEvent('download'), paletteAsset.getByRole('button', { name: 'Export JSON' }).click(),
  ]);
  const json = await readFile(await exported.path());
  assert.deepEqual(JSON.parse(json), approved);
  await paletteAsset.getByRole('button', { name: 'Create draft revision' }).click();
  page.once('dialog', dialog => dialog.accept('Brand test revision'));
  await paletteAsset.getByRole('button', { name: 'Rename', exact: true }).click();
  await paletteAsset.getByRole('button', { name: 'Save draft', exact: true }).click();
  assert.deepEqual((await stored()).find(asset => asset.versionId === approved.versionId), approved);
  const upload = page.getByLabel('Brand asset JSON file');
  await upload.setInputFiles({ name: 'approved.json', mimeType: 'application/json', buffer: json });
  await page.getByText('Brand asset imported.', { exact: true }).waitFor();
  await upload.setInputFiles({ name: 'conflict.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ ...approved, name: 'Wrong snapshot' })) });
  await page.getByRole('status').filter({ hasText: /already|conflict|exists/i }).waitFor();
  assert.deepEqual((await stored()).find(asset => asset.versionId === approved.versionId), approved);

  await tab('Typography');
  assert.equal(await boards().count(), 3);
  const typePanel = panel('Typography');
  assert.ok(await typePanel.getByRole('group', { name: 'Typography systems' }).isVisible());
  assert.equal(await typePanel.getByText('Advanced typography', { exact: true })
    .evaluate(node => node.parentElement.open), false);
  assert.deepEqual(await boards().locator('text.brand-sticker-foreground').evaluateAll(nodes =>
    [...new Set(nodes.map(node => getComputedStyle(node).fontFamily.split(',')[0].replaceAll('"', '')))].sort()),
  ['Fraunces', 'Manrope']);
  assert.equal(await page.getByRole('tab', { name: 'Form', exact: true }).count(), 0);
  await tab('Collection');
  assert.equal(await boards().count(), 9);
  assert.equal(await page.locator('.artboard-label').filter({ hasText: '4:5' }).count(), 9);
  assert.equal(await page.locator('.ranking-composition').count(), 0);
  const a = await boards().first().getAttribute('data-artboard-id');
  await button('Move later').click();
  assert.notEqual(await boards().first().getAttribute('data-artboard-id'), a);
  await panel('Collection').getByRole('combobox', { name: 'Cover palette' }).selectOption('butter');
  await tab('Color');
  assert.equal(await headline.inputValue(), sampleHeadline);

  await page.reload();
  await firstFrame().waitFor();
  assert.deepEqual((await stored()).find(asset => asset.versionId === approved.versionId), approved);
  await page.getByRole('link', { name: 'Back to templates', exact: true }).click();
  const rankingUrl = new URL(page.url());
  rankingUrl.searchParams.set('view', 'master');
  rankingUrl.hash = '/labs/ranking';
  await page.goto(rankingUrl.href);
  const chart = page.locator('.ranking-composition');
  await chart.waitFor();
  await chart.locator('[data-country]').first().waitFor();
  assert.equal(await chart.locator('[data-country]').count(), 5);
  assert.match(await chart.locator('[data-component=editorial]').textContent(), /world's population/i);
  assert.equal(await chart.getByText('Sources in caption', { exact: true }).count(), 1);
  assert.equal(await chart.locator('.brand-cover-context, .chart-kicker').count(), 0);
  const initial = await chart.evaluate(node => getComputedStyle(node).backgroundColor);
  await page.getByText('Brand preview', { exact: true }).click();
  await page.getByLabel('Preview palette', { exact: true }).selectOption('butter');
  assert.equal(await chart.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(252, 249, 232)');
  await page.getByLabel('Preview typography', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Preview palette', { exact: true }).selectOption('');
  assert.equal(await chart.evaluate(node => getComputedStyle(node).backgroundColor), initial);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`Brand Lab passed at ${target.href}: comparison, navigation, fonts, versions, JSON, collection, and Ranking preview.`);
} finally {
  await browser.close();
}
