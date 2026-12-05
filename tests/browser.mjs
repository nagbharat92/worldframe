import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const labUrl = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/worldframe/');
labUrl.searchParams.set('view', 'master');
labUrl.hash = '/labs/ranking';
const target = labUrl.href;
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE,
  headless: true,
});
const datasetPath = '**/data/population-un-wpp-2024.json';
const preferenceKey = 'worldframe:ranking-lab:population-history:preferences';
const classicCreative = JSON.parse(readFileSync(new URL('../templates/example-draft.json', import.meta.url))).creative;
const rows = page => page.locator('[data-country]');
const year = page => page.locator('[data-year]');
const board = page => page.locator('[data-artboard-id=population-portrait]');
const canvas = page => page.getByRole('main', { name: 'Ranking Lab composition canvas' });
const tools = page => page.getByRole('group', { name: 'Viewport controls' });
const toggleInspector = page => tools(page).getByRole('button', { name: /^(Hide|Show) inspector$/ });
const ready = page => page.getByRole('button', { name: 'Play', exact: true })
  .and(page.locator('button:enabled')).waitFor();
const tab = (page, name) => page.getByRole('tab', { name, exact: true });
const panel = (page, name) => page.getByRole('tabpanel', { name, exact: true });
const clippedValues = page => page.locator('.chart-value').evaluateAll(nodes =>
  nodes.filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.textContent));

function near(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 0.1, `${message}: ${actual} vs ${expected}`);
}

function sameBox(actual, expected, message) {
  for (const key of ['x', 'y', 'width', 'height']) near(actual[key], expected[key], `${message} (${key})`);
}

async function doubleClickThumb(slider) {
  const { width, height } = await slider.boundingBox();
  const { min, max, valueAsNumber } = await slider.evaluate(node => ({
    min: Number(node.min), max: Number(node.max), valueAsNumber: node.valueAsNumber,
  }));
  await slider.dblclick({ position: { x: 7.5 + (width - 15) * (valueAsNumber - min) / (max - min), y: height / 2 } });
}

async function checkSliderResets(sliders) {
  for (const slider of sliders) {
    const defaultValue = await slider.inputValue();
    const minimum = await slider.getAttribute('min');
    await slider.press(defaultValue === minimum ? 'End' : 'Home');
    assert.notEqual(await slider.inputValue(), defaultValue);
    await doubleClickThumb(slider);
    assert.equal(await slider.inputValue(), defaultValue, `Double-click resets ${await slider.getAttribute('id')}`);
  }
}

async function resetLabSettings(page, accept = true) {
  page.once('dialog', dialog => accept ? dialog.accept() : dialog.dismiss());
  await page.getByRole('button', { name: 'Reset to defaults', exact: true }).click();
}

async function checkDock(page, width, height) {
  assert.equal(await page.getByRole('banner').count(), 0);
  const stage = await canvas(page).boundingBox();
  const toolbar = await tools(page).boundingBox();
  near(stage.y, 0, 'Canvas starts at top of viewport');
  near(toolbar.x + toolbar.width / 2, stage.x + stage.width / 2, 'Toolbar centers on canvas');
  assert.ok(toolbar.x >= 0 && toolbar.x + toolbar.width <= stage.x + stage.width);
  assert.ok(toolbar.y >= 0 && toolbar.y + toolbar.height < stage.y + stage.height);
  assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]), [width, height]);
  return toolbar;
}

try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desktop.addInitScript(({ preferenceKey, classicCreative }) => {
    if (sessionStorage.getItem('ranking-regression-profile')) return;
    sessionStorage.setItem('ranking-regression-profile', 'classic');
    localStorage.setItem(preferenceKey, JSON.stringify({
      creative: classicCreative, episodeContent: { title: 'Historical population', subtitle: '' }, loop: false,
    }));
  }, { preferenceKey, classicCreative });
  desktop.setDefaultTimeout(10000);
  const responses = [];
  const errors = [];
  desktop.on('response', response => responses.push([response.url(), response.status()]));
  desktop.on('pageerror', error => errors.push(error.message));
  await desktop.clock.install();
  assert.equal((await desktop.goto(target)).status(), 200);
  await ready(desktop);
  await desktop.keyboard.press('Tab');
  assert.ok(await canvas(desktop).locator('.canvas-focus').isVisible());
  assert.equal(await canvas(desktop).evaluate(node => getComputedStyle(node).outlineStyle), 'none');
  await desktop.keyboard.press('Tab');
  assert.equal(await tools(desktop).getByRole('button', { name: 'Zoom out' })
    .evaluate(node => node.matches(':focus-visible') && getComputedStyle(node).outlineStyle === 'solid'), true);
  const toolbar = await checkDock(desktop, 1440, 900);
  assert.equal(await desktop.title(), 'Ranking Lab | Worldframe');
  const favicon = await desktop.locator('link[rel=icon]').getAttribute('href');
  assert.equal(favicon, '/worldframe/worldframe.svg');
  const icon = await desktop.request.get(new URL(favicon, target).href);
  assert.equal(icon.status(), 200);
  assert.match(icon.headers()['content-type'], /image\/svg\+xml/);
  assert.equal(await desktop.evaluate(async () => {
    const image = new Image();
    image.src = document.querySelector('link[rel=icon]').href;
    await image.decode();
    return image.naturalWidth > 0;
  }), true);
  assert.equal(await rows(desktop).count(), 8);
  assert.deepEqual(await clippedValues(desktop), []);
  assert.equal(await rows(desktop).first().getAttribute('data-country'), 'CHN');
  const initialChinaWidth = Number(await rows(desktop).first().locator('.chart-bar').getAttribute('width'));
  assert.equal(await year(desktop).textContent(), '1950');
  await tab(desktop, 'Data').click();
  assert.equal(await panel(desktop, 'Data').getByRole('link', { name: 'View source' }).getAttribute('href'),
    'https://ourworldindata.org/grapher/population-unwpp');
  const flagLicense = await panel(desktop, 'Data').getByRole('link', { name: 'Flag asset license' }).getAttribute('href');
  const license = await desktop.request.get(new URL(flagLicense, target).href);
  assert.equal(license.status(), 200);
  assert.match(await license.text(), /MIT License/);
  await tab(desktop, 'Data').press('Home');
  assert.equal(await tab(desktop, 'Layout').getAttribute('aria-selected'), 'true');
  await tab(desktop, 'Layout').press('ArrowRight');
  assert.ok(await panel(desktop, 'Style').isVisible());
  await tab(desktop, 'Style').press('ArrowRight');
  assert.ok(await panel(desktop, 'Motion').isVisible());
  assert.ok(await desktop.getByRole('button', { name: 'Play', exact: true }).isEnabled());
  await tab(desktop, 'Layout').click();
  const preview = await board(desktop).boundingBox();
  assert.ok(preview.y + preview.height < toolbar.y);
  assert.ok(Math.abs(preview.width / preview.height - 9 / 16) < 0.002);
  assert.deepEqual(await board(desktop).locator('.artboard-label span').allTextContents(), ['Portrait', '9:16 · 1080 × 1920']);
  assert.ok((await board(desktop).locator('.artboard-label').boundingBox()).y < preview.y);
  assert.equal(await canvas(desktop).locator('button, input, a').count(), 0);
  const inspector = desktop.getByRole('complementary', { name: 'Inspector' });
  assert.equal(await inspector.locator('.inspector-body').evaluate(node =>
    node.lastElementChild?.querySelector('button')?.textContent), 'Reset to defaults');
  assert.deepEqual(await inspector.getByRole('tab').allTextContents(), ['Layout', 'Style', 'Motion', 'Data']);
  assert.equal(await inspector.getByLabel('Elapsed / total playback time').textContent(), '0:00 / 0:28');
  assert.equal(await tools(desktop).getByRole('button', { name: 'Play' }).count(), 0);
  if (process.env.WORLDFRAME_SCREENSHOT_DIR) {
    await desktop.screenshot({ path: `${process.env.WORLDFRAME_SCREENSHOT_DIR}/worldframe-desktop.png` });
  }

  const timeline = desktop.getByRole('slider', { name: 'Timeline position' });
  await timeline.press('End');
  assert.equal(await year(desktop).textContent(), '2023');
  assert.equal(await rows(desktop).first().getAttribute('data-country'), 'IND');
  const finalChina = await desktop.locator('[data-country=CHN] .chart-bar').getAttribute('width');
  assert.ok(Number(finalChina) > initialChinaWidth);
  await timeline.fill('0.5');
  const fingerprint = () => rows(desktop).evaluateAll(elements => elements.map(element => element.outerHTML));
  const firstFrame = await fingerprint();
  await timeline.press('Home');
  await timeline.fill('0.5');
  assert.deepEqual(await fingerprint(), firstFrame);

  const zoomIn = tools(desktop).getByRole('button', { name: 'Zoom in' });
  const zoomOut = tools(desktop).getByRole('button', { name: 'Zoom out' });
  const fitSelected = tools(desktop).getByRole('button', { name: 'Fit selected artboard' });
  const fitAll = tools(desktop).getByRole('button', { name: 'Fit all artboards' });
  const reset = tools(desktop).getByRole('button', { name: 'Reset viewport' });
  await inspector.locator('.inspector-artboards summary').filter({ hasText: 'Artboards' }).click();
  const option = inspector.getByRole('button', { name: /Portrait.*1080/ });
  const initialStage = await canvas(desktop).boundingBox();
  assert.equal(await option.getAttribute('aria-pressed'), 'true');
  await desktop.mouse.click(20, initialStage.y + 20);
  assert.equal(await canvas(desktop).locator('.canvas-focus').isVisible(), false);
  assert.ok(await fitSelected.isDisabled());
  assert.equal(await board(desktop).getAttribute('data-selected'), 'false');
  await option.press('Space');
  assert.equal(await board(desktop).getAttribute('data-selected'), 'true');
  await desktop.mouse.click(20, initialStage.y + 20);
  await board(desktop).locator('.artboard-label').click();
  assert.equal(await option.getAttribute('aria-pressed'), 'true');

  const zoomPoint = { x: Math.round(preview.x + preview.width * 0.25), y: Math.round(preview.y + preview.height * 0.2) };
  await desktop.mouse.move(zoomPoint.x, zoomPoint.y);
  await desktop.keyboard.down('Control');
  await desktop.mouse.wheel(0, -160);
  await desktop.waitForFunction(width => document.querySelector('.artboard').getBoundingClientRect().width > width * 1.4,
    preview.width);
  await desktop.keyboard.up('Control');
  const zoomed = await board(desktop).boundingBox();
  near(zoomed.x, zoomPoint.x - (zoomPoint.x - preview.x) * zoomed.width / preview.width, 'Cursor zoom X anchor');
  near(zoomed.y, zoomPoint.y - (zoomPoint.y - preview.y) * zoomed.height / preview.height, 'Cursor zoom Y anchor');
  assert.equal(await tools(desktop).getByLabel('Current zoom').textContent(), `${Math.round(zoomed.width / 1080 * 100)}%`);

  await desktop.mouse.wheel(72, -45);
  await desktop.waitForFunction(x => document.querySelector('.artboard').getBoundingClientRect().x < x - 70, zoomed.x);
  const panned = await board(desktop).boundingBox();
  sameBox(panned, { ...zoomed, x: zoomed.x - 72, y: zoomed.y + 45 }, 'Two-axis trackpad wheel pan');
  await desktop.keyboard.down('Space');
  await desktop.mouse.down();
  await desktop.mouse.move(zoomPoint.x + 82, zoomPoint.y - 36, { steps: 4 });
  await desktop.keyboard.up('Space');
  await desktop.mouse.up();
  const dragged = await board(desktop).boundingBox();
  sameBox(dragged, { ...panned, x: panned.x + 82, y: panned.y - 36 }, 'Space + drag');
  assert.equal(await option.getAttribute('aria-pressed'), 'true');
  await canvas(desktop).press('ArrowDown');
  sameBox(await board(desktop).boundingBox(), { ...dragged, y: dragged.y - 48 }, 'Keyboard pan');
  sameBox(await tools(desktop).boundingBox(), toolbar, 'Toolbar is unaffected by viewport transforms');

  const toggle = toggleInspector(desktop);
  const beforeCollapse = await board(desktop).boundingBox();
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(await desktop.getByRole('complementary').count(), 0);
  assert.ok(await zoomIn.isVisible());
  const expandedStage = await canvas(desktop).boundingBox();
  assert.ok(expandedStage.width > initialStage.width);
  sameBox(await board(desktop).boundingBox(),
    { ...beforeCollapse, x: beforeCollapse.x + (expandedStage.width - initialStage.width) / 2 }, 'Camera survives collapse');
  await toggle.press('Enter');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  sameBox(await board(desktop).boundingBox(), beforeCollapse, 'Camera survives reopening');
  await reset.click();
  sameBox(await board(desktop).boundingBox(), preview, 'Reset restores opening camera');
  await zoomOut.click();
  assert.ok((await board(desktop).boundingBox()).width < preview.width);
  await fitSelected.click();
  sameBox(await board(desktop).boundingBox(), preview, 'Fit selected');
  await zoomIn.click();
  assert.ok((await board(desktop).boundingBox()).width > preview.width);
  await fitAll.click();
  sameBox(await board(desktop).boundingBox(), preview, 'Fit all');
  assert.deepEqual(await board(desktop).locator('.artboard-content').evaluate(node => [node.offsetWidth, node.offsetHeight]), [1080, 1920]);
  assert.deepEqual(await fingerprint(), firstFrame);
  assert.equal(await timeline.inputValue(), '0.5');
  assert.equal(await inspector.getByLabel('Current year').textContent(), '1986');
  assert.equal(await inspector.getByLabel('Elapsed / total playback time').textContent(), '0:14 / 0:28');

  const visibleRows = panel(desktop, 'Layout').getByRole('slider', { name: 'Visible ranking rows' });
  await visibleRows.press('End');
  assert.equal(await rows(desktop).count(), 12);
  await visibleRows.press('Home');
  assert.equal(await rows(desktop).count(), 3);
  const playbackBeforeScroll = await inspector.getByRole('region', { name: 'Playback' }).boundingBox();
  await panel(desktop, 'Layout').locator('summary').filter({ hasText: /^Identity$/ }).click();
  await panel(desktop, 'Layout').getByText('Flag', { exact: true }).scrollIntoViewIfNeeded();
  assert.ok(await inspector.locator('.inspector-body').evaluate(node => node.scrollTop > 0));
  sameBox(await inspector.getByRole('region', { name: 'Playback' }).boundingBox(), playbackBeforeScroll,
    'Playback stays fixed when creative controls scroll');
  await desktop.locator('#duration').fill('16');
  assert.equal(await timeline.inputValue(), '0.7');
  assert.equal(await inspector.getByLabel('Elapsed / total playback time').textContent(), '0:14 / 0:20');
  await desktop.locator('#duration').fill('6');
  assert.equal(await timeline.inputValue(), '1', 'A shortened episode clamps an out-of-range timestamp');
  await desktop.getByRole('button', { name: 'Restart' }).click();
  assert.equal(await timeline.inputValue(), '0');
  await desktop.getByRole('button', { name: 'Play', exact: true }).click();
  await desktop.clock.runFor(1500);
  const playingPosition = Number(await timeline.inputValue());
  assert.ok(playingPosition >= 0.14);
  await zoomIn.click();
  await canvas(desktop).press('ArrowRight');
  await desktop.clock.runFor(500);
  assert.ok(Number(await timeline.inputValue()) > playingPosition);
  await desktop.getByRole('button', { name: 'Pause', exact: true }).click();
  const paused = await timeline.inputValue();
  await desktop.clock.runFor(1000);
  assert.equal(await timeline.inputValue(), paused);
  await desktop.getByRole('button', { name: 'Play', exact: true }).click();
  await timeline.fill('0.8');
  await ready(desktop);
  await desktop.getByRole('button', { name: 'Play', exact: true }).click();
  await desktop.getByRole('button', { name: 'Restart' }).click();
  assert.ok(Number(await timeline.inputValue()) < 0.05);
  await desktop.clock.runFor(10500);
  await ready(desktop);
  assert.equal(await timeline.inputValue(), '1');
  await desktop.getByRole('button', { name: 'Play', exact: true }).click();
  assert.ok(Number(await timeline.inputValue()) < 0.05);
  await desktop.getByRole('button', { name: 'Pause', exact: true }).click();
  const loop = inspector.getByRole('button', { name: 'Loop playback' });
  assert.equal(await loop.getAttribute('aria-pressed'), 'false');
  await timeline.fill('0.9');
  await loop.press('Space');
  assert.equal(await loop.getAttribute('aria-pressed'), 'true');
  assert.equal(await timeline.inputValue(), '0.9');
  await desktop.getByRole('button', { name: 'Play', exact: true }).click();
  await desktop.clock.runFor(1200);
  assert.ok(await desktop.getByRole('button', { name: 'Pause', exact: true }).isEnabled());
  assert.ok(Number(await timeline.inputValue()) < 0.15);
  const firstLoopPosition = Number(await timeline.inputValue());
  await desktop.clock.runFor(20000);
  assert.ok(Math.abs(Number(await timeline.inputValue()) - firstLoopPosition) < 0.02);
  await loop.click();
  assert.equal(await loop.getAttribute('aria-pressed'), 'false');
  await desktop.clock.runFor(10500);
  await ready(desktop);
  assert.equal(await timeline.inputValue(), '1');
  await tab(desktop, 'Layout').click();
  const layout = panel(desktop, 'Layout');
  const numeric = (activePanel, name, value) => activePanel
    .getByRole('spinbutton', { name: `${name} value`, exact: true }).fill(String(value));
  const choose = (activePanel, label) => activePanel.getByText(label, { exact: true }).click();
  const group = (activePanel, label) => activePanel.locator('summary').filter({ hasText: new RegExp(`^${label}$`) });
  const china = desktop.locator('[data-country=CHN]');
  const chart = desktop.locator('.ranking-composition');
  const creativeCamera = await board(desktop).boundingBox();
  await resetLabSettings(desktop);
  await timeline.press('End');
  const activePosition = await timeline.inputValue();
  const defaultAtEnd = await fingerprint();
  assert.equal(await rows(desktop).count(), 8);
  assert.equal(await layout.getByRole('spinbutton', { name: 'Identity size value' }).count(), 0);
  const paddingEntry = layout.getByRole('spinbutton', { name: 'Horizontal padding value' });
  await paddingEntry.fill('999');
  assert.equal(await layout.getByRole('slider', { name: 'Horizontal padding', exact: true }).inputValue(), '30');
  await paddingEntry.press('Enter');
  assert.equal(await paddingEntry.inputValue(), '54');
  await choose(layout, 'Flag');
  assert.ok(await layout.getByRole('spinbutton', { name: 'Identity size value' }).isVisible());
  const chinaFlag = china.locator('image, img');
  assert.equal(await chinaFlag.count(), 1);
  const flagSrc = await chinaFlag.evaluate(node => node.getAttribute('href') ?? node.getAttribute('src'));
  assert.equal(flagSrc, '/worldframe/flags/CN.svg');
  const flagResponse = await desktop.request.get(new URL(flagSrc, target).href);
  assert.equal(flagResponse.status(), 200);
  assert.match(flagResponse.headers()['content-type'], /image\/svg\+xml/);
  await choose(layout, 'None');
  assert.equal(await chinaFlag.count(), 0);
  assert.equal(await layout.getByRole('spinbutton', { name: 'Identity size value' }).count(), 0);
  await choose(layout, 'Flag');
  await group(layout, 'Visibility').click();
  for (const [label, selector] of [
    ['Rank position', '.chart-rank'], ['Entity name', '.chart-country'], ['Numerical value', '.chart-value'],
    ['Entity identity', 'image, img'], ['Background track', '.chart-track'],
  ]) {
    const control = layout.getByRole('checkbox', { name: label, exact: true });
    const before = await china.locator(selector).count();
    assert.ok(before > 0, `${label} initially rendered`);
    await control.uncheck();
    assert.equal(await china.locator(selector).count(), 0, `${label} independently hidden`);
    assert.equal(await china.locator('.chart-bar').count(), 1);
    await control.check();
    assert.equal(await china.locator(selector).count(), before);
  }
  await numeric(layout, 'Vertical padding', 46);
  await numeric(layout, 'Component spacing', 32);
  await numeric(layout, 'Visible ranking rows', 12);
  await numeric(layout, 'Row spacing', 20);
  await numeric(layout, 'Bar height', 20);
  await numeric(layout, 'Internal spacing', 12);
  await numeric(layout, 'Identity size', 24);
  await numeric(layout, 'Identity corner radius', 10);
  await numeric(layout, 'Identity spacing', 12);
  assert.equal(await rows(desktop).count(), 12);
  assert.equal(await timeline.inputValue(), activePosition);
  sameBox(await board(desktop).boundingBox(), creativeCamera, 'Creative edits preserve camera');
  assert.notDeepEqual(await fingerprint(), defaultAtEnd);
  await tab(desktop, 'Style').click();
  const style = panel(desktop, 'Style');
  await style.getByLabel('Background color').fill('#151a22');
  assert.equal(await chart.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(21, 26, 34)');
  await style.getByLabel('Primary text color', { exact: true }).fill('#eee3dd');
  await style.getByLabel('Secondary text color', { exact: true }).fill('#dedac9');
  await choose(style, 'By entity');
  assert.equal(await style.getByLabel('Single bar color').count(), 0);
  await numeric(style, 'Bar corner radius', 12);
  await numeric(style, 'Background track opacity', 25);
  await group(style, 'Typography').click();
  for (const [name, value] of [
    ['Entity name size', 20], ['Entity name weight', 800], ['Numerical value size', 19],
    ['Numerical value weight', 800], ['Rank indicator size', 16], ['Rank indicator weight', 800],
  ]) await numeric(style, name, value);
  const appearance = async () => ({
    fill: await china.locator('.chart-bar').evaluate(node => getComputedStyle(node).fill),
    flag: await chinaFlag.evaluate(node => node.getAttribute('href') ?? node.getAttribute('src')),
  });
  const entityAppearance = await appearance();
  await timeline.press('Home');
  assert.equal(await rows(desktop).first().getAttribute('data-country'), 'CHN');
  assert.deepEqual(await appearance(), entityAppearance);
  await timeline.press('End');
  assert.equal(await rows(desktop).first().getAttribute('data-country'), 'IND');
  assert.deepEqual(await appearance(), entityAppearance);
  await tab(desktop, 'Layout').click();
  for (const [label, arrangement] of [['Inside bar', 'inside'], ['Before bar', 'inline'], ['Above bar', 'above']]) {
    await choose(layout, label);
    assert.equal(await chart.getAttribute('data-arrangement'), arrangement);
    const proportions = await rows(desktop).evaluateAll(elements => elements.map(node => {
      const bar = node.querySelector('.chart-bar');
      const track = node.querySelector('.chart-track');
      const value = node.querySelector('.chart-value-label');
      const start = Number(bar.getAttribute('x'));
      const width = Number(bar.getAttribute('width'));
      if (node.getAttribute('data-label-placement') !== 'above' &&
          Number(value.getAttribute('x')) < start + Number(track.getAttribute('width'))) {
        throw new Error('Value overlaps the bar column');
      }
      if (node.getAttribute('data-label-placement') === 'inside') {
        const label = node.querySelector('.chart-label');
        const x = Number(label.getAttribute('x'));
        if (x < start || x + Number(label.getAttribute('width')) > start + width + 1e-8) {
          throw new Error('Inside label is outside its bar fill');
        }
      }
      return width / Number(track.getAttribute('width'));
    }));
    assert.ok(Math.abs(proportions[0] - 1) < 1e-8, 'Largest population fills its scale');
    const pinned = JSON.parse(readFileSync(new URL('../public/data/population-un-wpp-2024.json', import.meta.url), 'utf8'));
    const chinaLast = pinned.entities.find(entity => entity.id === 'CHN').values.at(-1);
    assert.ok(Math.abs(proportions[1] - chinaLast / 1_438_069_597) < 1e-8, 'China uses the fixed population scale');
    assert.deepEqual(await clippedValues(desktop), [], 'Values remain fully visible at maximum font size');
    assert.ok(await chart.evaluate(node => {
      const year = node.querySelector('.chart-year').getBoundingClientRect();
      const status = node.querySelector('.chart-note').getBoundingClientRect();
      return year.right <= status.left || year.bottom <= status.top || status.bottom <= year.top;
    }), 'Year and estimate status remain separate at maximum horizontal padding');
    const boardBox = await chart.boundingBox();
    for (const entry of await rows(desktop).all()) {
      const box = await entry.boundingBox();
      assert.ok(box.x >= boardBox.x - 1 && box.x + box.width <= boardBox.x + boardBox.width + 1);
      assert.ok(box.y >= boardBox.y && box.y + box.height < boardBox.y + boardBox.height);
    }
    assert.equal(await chart.locator('.chart-source').count(), 2);
    if (process.env.WORLDFRAME_SCREENSHOT_DIR) {
      await fitAll.click();
      await desktop.screenshot({ path: `${process.env.WORLDFRAME_SCREENSHOT_DIR}/worldframe-${arrangement}.png` });
    }
  }
  const authored = await fingerprint();
  await timeline.fill('0.4');
  await timeline.press('End');
  assert.deepEqual(await fingerprint(), authored);
  const beforeReset = await board(desktop).boundingBox();
  await resetLabSettings(desktop);
  assert.deepEqual(await fingerprint(), defaultAtEnd);
  assert.equal(await timeline.inputValue(), '1');
  sameBox(await board(desktop).boundingBox(), beforeReset, 'Creative reset preserves camera');
  await desktop.getByRole('button', { name: 'Play', exact: true }).click();
  await desktop.clock.runFor(600);
  const beforeLiveEdit = Number(await timeline.inputValue());
  await numeric(layout, 'Visible ranking rows', 10);
  await desktop.clock.runFor(600);
  assert.ok(await desktop.getByRole('button', { name: 'Pause', exact: true }).isEnabled());
  assert.ok(Number(await timeline.inputValue()) > beforeLiveEdit);
  await desktop.getByRole('button', { name: 'Pause', exact: true }).click();
  assert.equal(await rows(desktop).count(), 10);
  for (const suffix of [/\/worldframe\/assets\/.+\.js$/, /\/worldframe\/assets\/.+\.css$/, /\/worldframe\/data\/.+\.json$/]) {
    assert.ok(responses.some(([url, code]) => suffix.test(url) && code === 200), `Missing 200 for ${suffix}: ${JSON.stringify(responses)}`);
  }
  assert.deepEqual(errors, []);

  await desktop.reload();
  await ready(desktop);
  assert.equal(await visibleRows.inputValue(), '10', 'Creative control values survive a refresh');
  await resetLabSettings(desktop);
  const flagOption = panel(desktop, 'Layout').locator('summary').filter({ hasText: /^Identity$/ });
  await flagOption.click();
  await choose(layout, 'Flag');
  const layoutSliders = [
    'Horizontal padding', 'Vertical padding', 'Component spacing', 'Visible ranking rows', 'Row spacing',
    'Bar height', 'Internal spacing', 'Identity size', 'Identity corner radius', 'Identity spacing',
  ].map(name => layout.getByRole('slider', { name, exact: true }));
  await checkSliderResets(layoutSliders);
  assert.equal(await chinaFlag.count(), 1, 'Resetting identity sliders does not disable flags');
  await visibleRows.press('End');
  await visibleRows.press('Enter');
  assert.equal(await visibleRows.inputValue(), '8', 'Enter resets a focused slider');
  const rowSliderBox = await visibleRows.boundingBox();
  await visibleRows.dblclick({ position: { x: rowSliderBox.width - 3, y: rowSliderBox.height / 2 } });
  assert.equal(await visibleRows.inputValue(), '12', 'Double-clicking the track still seeks instead of resetting');
  await tab(desktop, 'Style').click();
  await group(style, 'Typography').click();
  const styleSliders = [
    'Bar corner radius', 'Background track opacity', 'Entity name size', 'Entity name weight',
    'Numerical value size', 'Numerical value weight', 'Rank indicator size', 'Rank indicator weight',
  ].map(name => style.getByRole('slider', { name, exact: true }));
  await checkSliderResets(styleSliders);
  await timeline.fill('0.625');
  const duration = inspector.getByRole('slider', { name: 'Duration', exact: false });
  await duration.fill('48');
  assert.ok(Math.abs(Number(await timeline.inputValue()) * 52 - 17.5) < 0.005);
  await doubleClickThumb(duration);
  assert.equal(await duration.inputValue(), '24');
  assert.equal(await timeline.inputValue(), '0.625', 'Resetting duration preserves playhead');
  await doubleClickThumb(timeline);
  assert.equal(await timeline.inputValue(), '0');
  assert.equal(await year(desktop).textContent(), '1950');
  assert.ok(await desktop.getByRole('button', { name: 'Play', exact: true }).isEnabled());
  assert.ok(await style.getByRole('slider', { name: 'Numerical value size', exact: true }).isVisible());
  assert.equal(await rows(desktop).count(), 12, 'Resetting playback sliders preserves the authored row count');

  await desktop.reload();
  await ready(desktop);
  assert.equal(await visibleRows.inputValue(), '12');
  assert.equal(await chinaFlag.count(), 1);
  await resetLabSettings(desktop);
  const compositionBlock = id => chart.locator(`[data-component="${id}"]`);
  const visibleOrder = () => chart.locator('[data-component]:visible').evaluateAll(nodes =>
    nodes.map(node => node.getAttribute('data-component')));
  const stableBox = await board(desktop).boundingBox();
  assert.deepEqual(await visibleOrder(), ['editorial', 'time', 'ranking', 'source']);
  const credit = () => compositionBlock('source').locator('.chart-source').allTextContents();
  assert.deepEqual(await credit(), ['UN World Population Prospects 2024', 'Processed by Our World in Data']);
  const edits = panel(desktop, 'Data');
  await tab(desktop, 'Data').click();
  const titleField = edits.getByRole('textbox', { name: 'Episode title', exact: true });
  const subtitleField = edits.getByRole('textbox', { name: 'Episode subtitle', exact: true });
  await titleField.fill('How the world population changed');
  await subtitleField.fill('Historical estimates\nPeople counted at midyear');
  assert.match(await compositionBlock('editorial').innerText(), /How the world population changed/);
  assert.match(await compositionBlock('editorial').innerText(), /Historical estimates\s+People counted at midyear/);
  await timeline.fill('0.625');
  assert.equal(await year(desktop).textContent(), String(Math.floor(1950 + 73 * (28 * 0.625 - 2) / 24)));
  sameBox(await board(desktop).boundingBox(), stableBox, 'Editing episode copy preserves camera');
  const noOverlap = () => chart.locator('[data-component]:visible').evaluateAll(nodes =>
    nodes.slice(1).every((node, index) => nodes[index].getBoundingClientRect().bottom
      <= node.getBoundingClientRect().top + 0.5));
  assert.ok(await noOverlap(), 'Multiline editorial copy fits without overlap');
  await tab(desktop, 'Layout').click();
  const component = id => layout.locator(`[data-component-id="${id}"]`);
  const selectComponent = (id, name) => component(id).getByRole('button', { name, exact: true }).click();
  await selectComponent('brand', 'Brand identity');
  await tab(desktop, 'Style').click();
  const showBrand = style.getByRole('checkbox', { name: 'Show brand identity', exact: true });
  assert.equal(await showBrand.isChecked(), false);
  assert.equal(await style.getByRole('slider').count(), 0, 'Hidden brand has no appearance sliders');
  await showBrand.check();
  const brand = compositionBlock('brand');
  const brandIcon = brand.locator('.composition-brand-icon');
  const brandName = brand.getByText('Worldframe', { exact: true });
  assert.match(await brand.innerText(), /Worldframe/);
  const brandSize = style.getByRole('slider', { name: 'Brand icon size', exact: true });
  await brandSize.fill('32');
  assert.equal(await brandIcon.evaluate(node => node.offsetWidth), 32);
  await brandSize.press('Enter');
  assert.equal(await brandIcon.evaluate(node => node.offsetWidth), Number(await brandSize.inputValue()));
  await style.getByRole('slider', { name: 'Brand font size', exact: true }).fill('26');
  await style.getByRole('slider', { name: 'Brand font weight', exact: true }).fill('750');
  await style.getByRole('slider', { name: 'Brand spacing', exact: true }).fill('18');
  assert.equal(await brandName.evaluate(node => getComputedStyle(node).fontSize), '26px');
  assert.equal(await brandName.evaluate(node => getComputedStyle(node).fontWeight), '750');
  assert.equal(await brand.locator('.composition-brand').evaluate(node => getComputedStyle(node).columnGap), '18px');
  await tab(desktop, 'Layout').click();
  assert.equal(await component('brand').getByRole('checkbox', { name: 'Show brand identity' }).isChecked(), true);
  await layout.getByRole('textbox', { name: 'Brand name' }).fill('Worldframe Lab');
  assert.match(await compositionBlock('brand').innerText(), /Worldframe Lab/);
  await choose(layout, 'Text');
  await tab(desktop, 'Style').click();
  assert.deepEqual(await style.getByRole('slider').evaluateAll(nodes => nodes.map(node => node.labels[0].textContent)),
    ['Brand font size', 'Brand font weight']);
  await tab(desktop, 'Layout').click();
  await choose(layout, 'Icon');
  assert.equal(await compositionBlock('brand').locator('img, svg').count(), 1);
  assert.doesNotMatch(await compositionBlock('brand').innerText(), /Worldframe Lab/);
  await tab(desktop, 'Style').click();
  assert.equal(await style.getByRole('slider').count(), 1);
  assert.ok(await brandSize.isVisible());
  await tab(desktop, 'Layout').click();
  await component('brand').getByRole('checkbox', { name: 'Show brand identity' }).uncheck();
  await component('time').getByRole('button', { name: 'Move time indicator up' }).click();
  assert.deepEqual(await visibleOrder(), ['time', 'editorial', 'ranking', 'source']);
  const orderButtons = component('editorial').getByRole('button', { name: 'Move editorial header up' });
  await orderButtons.press('Enter');
  assert.deepEqual(await visibleOrder(), ['editorial', 'time', 'ranking', 'source']);
  await selectComponent('time', 'Time indicator');
  await layout.getByRole('checkbox', { name: 'Show progress bar' }).check();
  await layout.getByRole('checkbox', { name: 'Show endpoint year labels' }).check();
  const progressFill = compositionBlock('time').locator('.composition-time-progress');
  assert.equal(await progressFill.evaluate(node => node.style.width), '62.5%');
  await timeline.fill('0.5');
  assert.equal(await progressFill.evaluate(node => node.style.width), '50%');
  assert.equal(await year(desktop).textContent(), '1986');
  await timeline.fill('0.625');
  await layout.getByRole('checkbox', { name: 'Override spacing before' }).check();
  await numeric(layout, 'Spacing before', 16);
  const editorialBounds = await compositionBlock('editorial').boundingBox();
  const timeBounds = await compositionBlock('time').boundingBox();
  const artboardScale = (await board(desktop).boundingBox()).height / 640;
  assert.ok(Math.abs((timeBounds.y - editorialBounds.y - editorialBounds.height) / artboardScale - 16) < 1,
    'Component spacing override replaces the global spacing');
  assert.match(await compositionBlock('time').innerText(), /1950\s+2023/);
  assert.equal(await layout.getByRole('slider', { name: 'Visible ranking rows' }).count(), 0, 'Only selected controls appear');
  assert.ok(await component('source').getByRole('checkbox', { name: 'Source attribution (always visible)' }).isDisabled());
  await tab(desktop, 'Style').click();
  const yearColor = () => year(desktop).evaluate(node => getComputedStyle(node).color);
  const defaultYearColor = await yearColor();
  await style.getByLabel('Accent color', { exact: true }).fill('#b9cc9e');
  assert.equal(await progressFill.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(185, 204, 158)');
  assert.equal(await rows(desktop).first().locator('.chart-bar').evaluate(node => getComputedStyle(node).fill), 'rgb(185, 204, 158)');
  await choose(style, 'Serif');
  assert.match(await year(desktop).evaluate(node => getComputedStyle(node).fontFamily), /Georgia/);
  assert.match(await rows(desktop).first().locator('.chart-country').evaluate(node => getComputedStyle(node).fontFamily), /Georgia/);
  await choose(style, 'System');
  await style.getByLabel('Primary text color', { exact: true }).fill('#e7cfc2');
  await style.getByLabel('Secondary text color', { exact: true }).fill('#e7cfc2');
  assert.notEqual(await yearColor(), defaultYearColor, 'Time indicator inherits its token');
  await style.getByLabel('Time text color', { exact: true }).fill('#aad1cc');
  assert.equal(await yearColor(), 'rgb(170, 209, 204)');
  await style.getByLabel('Primary text color', { exact: true }).fill('#eeeeee');
  await style.getByLabel('Secondary text color', { exact: true }).fill('#eeeeee');
  assert.equal(await yearColor(), 'rgb(170, 209, 204)', 'Override wins over shared changes');
  await style.getByRole('button', { name: 'Reset time text color to inherited' }).click();
  assert.equal(await yearColor(), 'rgb(238, 238, 238)');
  await numeric(style, 'Time font size', 108);
  assert.ok(await noOverlap(), 'A larger year remains in the stack');
  assert.equal(await timeline.inputValue(), '0.625');
  await tab(desktop, 'Layout').click();
  await selectComponent('editorial', 'Editorial header');
  await layout.getByRole('checkbox', { name: 'Show title', exact: true }).uncheck();
  assert.doesNotMatch(await compositionBlock('editorial').innerText(), /How the world population changed/);
  await layout.getByRole('checkbox', { name: 'Show title', exact: true }).check();
  await tab(desktop, 'Style').click();
  await numeric(style, 'Editorial font size', 52);
  await numeric(style, 'Editorial line height', 180);
  await tab(desktop, 'Data').click();
  await titleField.fill('A long editorial title that asks for substantially more room than is available in this layout. '.repeat(2));
  await subtitleField.fill('A longer subtitle that illustrates the layout warning.\n'.repeat(6));
  await inspector.locator('.layout-warning').waitFor();
  assert.match(await inspector.locator('.layout-warning').textContent(), /fit|room|space/i);
  assert.deepEqual(await credit(), ['UN World Population Prospects 2024', 'Processed by Our World in Data']);
  const sourceBounds = await compositionBlock('source').boundingBox();
  assert.ok(sourceBounds.y >= stableBox.y && sourceBounds.y + sourceBounds.height <= stableBox.y + stableBox.height);
  await titleField.fill('A short title');
  await subtitleField.fill('A saved subtitle');
  await duration.fill('48');
  await loop.click();
  await resetLabSettings(desktop, false);
  assert.equal(await duration.inputValue(), '48', 'Cancel keeps the current settings');
  await desktop.reload();
  await ready(desktop);
  assert.equal(await duration.inputValue(), '48');
  assert.equal(await loop.getAttribute('aria-pressed'), 'true');
  assert.equal(await timeline.inputValue(), '0', 'The playhead is not a saved setting');
  await tab(desktop, 'Data').click();
  assert.equal(await titleField.inputValue(), 'A short title');
  assert.equal(await subtitleField.inputValue(), 'A saved subtitle');
  await timeline.fill('0.3365');
  await resetLabSettings(desktop);
  await inspector.locator('.layout-warning').waitFor({ state: 'hidden' });
  assert.equal(await titleField.inputValue(), 'Historical population');
  assert.equal(await subtitleField.inputValue(), '');
  assert.equal(await duration.inputValue(), '24');
  assert.equal(await loop.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(await visibleOrder(), ['editorial', 'time', 'ranking', 'source']);
  assert.ok(Math.abs(Number(await timeline.inputValue()) * 28 - 17.5) < 0.005);
  sameBox(await board(desktop).boundingBox(), stableBox, 'Composition editing preserves viewport transforms');

  const fixture = JSON.parse(readFileSync(new URL('../public/data/population-un-wpp-2024.json', import.meta.url), 'utf8'));
  fixture.entities = fixture.entities.slice(0, 12).map((entity, index) => ({
    ...entity,
    name: index === 11 ? 'A very long example entity with a multiword identity that cannot fit a short bar' : entity.name,
    values: entity.values.map(() => index ? 100 - index : 1_000_000_000_000),
  }));
  await desktop.route(datasetPath, route => route.fulfill({ json: fixture }), { times: 1 });
  await desktop.reload();
  await ready(desktop);
  assert.equal(await duration.inputValue(), '24', 'Reset stays in effect after a refresh');
  assert.match(await compositionBlock('editorial').innerText(), /Historical population/);
  await numeric(layout, 'Visible ranking rows', 12);
  await numeric(layout, 'Horizontal padding', 54);
  await numeric(layout, 'Row spacing', 20);
  await numeric(layout, 'Internal spacing', 12);
  await tab(desktop, 'Style').click();
  await group(style, 'Typography').click();
  await numeric(style, 'Entity name size', 20);
  await numeric(style, 'Numerical value size', 19);
  await tab(desktop, 'Layout').click();
  const shortest = desktop.locator(`[data-country=${fixture.entities[11].id}]`);
  for (const arrangement of ['Inside bar', 'Before bar', 'Above bar']) {
    await choose(layout, arrangement);
    assert.equal(await shortest.locator('.chart-country').count(), 1);
    assert.match(await shortest.getAttribute('aria-label'), /A very long example entity.*89 people/);
    if (arrangement === 'Inside bar') {
      assert.equal(await shortest.getAttribute('data-label-placement'), 'after-bar');
      assert.equal(await rows(desktop).first().getAttribute('data-label-placement'), 'inside');
    }
    const bar = Number(await shortest.locator('.chart-bar').getAttribute('width'));
    const track = Number(await shortest.locator('.chart-track').getAttribute('width'));
    assert.ok(Math.abs(bar / track - 89 / 1_000_000_000_000) < 1e-12, 'A short bar stays true to its value');
    assert.match(await rows(desktop).first().getAttribute('aria-label'), /1,000,000,000,000 people/);
    assert.deepEqual(await clippedValues(desktop), []);
  }
  assert.deepEqual(errors, []);
  await desktop.unroute(datasetPath);
  await resetLabSettings(desktop);
  await desktop.reload();
  await ready(desktop);
  await tab(desktop, 'Motion').click();
  const motion = panel(desktop, 'Motion');
  const phase = desktop.locator('[data-episode-phase]');
  assert.equal(await phase.getAttribute('data-episode-phase'), 'intro');
  const introRows = await fingerprint();
  await timeline.fill('0.0357');
  assert.equal(await year(desktop).textContent(), '1950');
  assert.deepEqual(await fingerprint(), introRows);
  await group(motion, 'Component choreography').click();
  await motion.getByLabel('Motion component', { exact: true }).selectOption('editorial');
  await motion.getByLabel('Entrance animation', { exact: true }).selectOption('fade');
  await numeric(motion, 'Entrance duration', 2);
  await motion.getByLabel('Entrance easing', { exact: true }).selectOption('linear');
  const editorialOpacity = () => compositionBlock('editorial').locator('.composition-block-motion')
    .evaluate(node => Number(getComputedStyle(node).opacity));
  assert.ok(Math.abs(await editorialOpacity() - 0.4998) < 0.001);
  await motion.getByLabel('Motion component', { exact: true }).selectOption('ranking');
  await motion.getByRole('checkbox', { name: 'Stagger row entrances' }).check();
  const rowOpacity = () => rows(desktop).evaluateAll(nodes => nodes.map(node => Number(getComputedStyle(node).opacity)));
  await timeline.fill('0.01');
  const staggered = await rowOpacity();
  assert.ok(staggered[0] > staggered[1] && staggered.at(-1) === 0);
  await motion.getByLabel('Motion component', { exact: true }).selectOption('source');
  await motion.getByLabel('Exit animation', { exact: true }).selectOption('fade');
  await numeric(motion, 'Exit duration', 2);
  await timeline.press('End');
  assert.equal(await phase.getAttribute('data-episode-phase'), 'ending');
  assert.equal(await year(desktop).textContent(), '2023');
  assert.deepEqual(await credit(), ['UN World Population Prospects 2024', 'Processed by Our World in Data']);
  assert.equal(await compositionBlock('source').locator('.composition-source-rule-motion')
    .evaluate(node => getComputedStyle(node).opacity), '0');
  await group(motion, 'Ranking transitions').click();
  const barSampling = motion.getByRole('group', { name: 'Bar sampling' });
  const numberSampling = motion.getByRole('group', { name: 'Numerical value sampling' });
  await choose(barSampling, 'Step');
  assert.ok(await numberSampling.getByRole('radio', { name: 'Step' }).isChecked());
  await timeline.fill('0.083');
  assert.equal(await rows(desktop).first().locator('.chart-value').textContent(), '544.04M');
  assert.equal(await chart.locator('.chart-note').textContent(), 'Observation held');
  await choose(numberSampling, 'Linear');
  assert.ok(await barSampling.getByRole('radio', { name: 'Linear' }).isChecked());
  assert.notEqual(await rows(desktop).first().locator('.chart-value').textContent(), '544.04M');
  const motionSnapshot = () => chart.evaluate(node => ({
    phase: node.getAttribute('data-phase'),
    rows: [...node.querySelectorAll('.chart-row, .chart-exit')].map(row => row.outerHTML),
    blocks: [...node.querySelectorAll('.composition-block-motion, .composition-source-rule-motion')].map(block =>
      block.getAttribute('style')),
  }));
  await timeline.fill('0.01');
  const direct = await motionSnapshot();
  for (const point of ['0.98', '0.5', '0.06', '0.01']) await timeline.fill(point);
  assert.deepEqual(await motionSnapshot(), direct, 'Forward and backward seeks render the same motion');
  await zoomIn.click();
  await canvas(desktop).press('ArrowDown');
  assert.deepEqual(await motionSnapshot(), direct, 'Viewport transforms do not affect motion');
  await numeric(motion, 'Intro duration', 0);
  assert.match(await motion.getByLabel('Motion timing warnings').textContent(), /entrance/);
  assert.equal(await chart.getAttribute('data-phase'), 'story');
  await tab(desktop, 'Layout').click();
  await visibleRows.fill('10');
  await tab(desktop, 'Motion').click();
  await motion.getByRole('button', { name: 'Reset motion', exact: true }).click();
  assert.equal(await motion.getByRole('spinbutton', { name: 'Intro duration value' }).inputValue(), '2');
  await timeline.fill('0.4');
  await desktop.getByRole('button', { name: 'Play', exact: true }).click();
  await desktop.clock.runFor(500);
  const beforeTimingChange = Number(await timeline.inputValue()) * 28;
  await numeric(motion, 'Story duration', 36);
  await desktop.clock.runFor(250);
  assert.ok(await desktop.getByRole('button', { name: 'Pause', exact: true }).isEnabled());
  const afterTimingChange = Number(await timeline.inputValue()) * 40;
  assert.ok(afterTimingChange > beforeTimingChange && afterTimingChange < beforeTimingChange + 1,
    'Timing changes preserve elapsed episode time while playback continues');
  await desktop.getByRole('button', { name: 'Pause', exact: true }).click();
  await tab(desktop, 'Layout').click();
  assert.equal(await visibleRows.inputValue(), '10', 'Motion reset preserves composition settings');
  await desktop.reload();
  await ready(desktop);
  assert.equal(await visibleRows.inputValue(), '10');
  assert.equal(await duration.inputValue(), '36', 'Authored motion timing survives refresh');
  await desktop.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key));
    delete saved.creative.motion;
    saved.creative.schemaVersion = 2;
    saved.duration = 37;
    localStorage.setItem(key, JSON.stringify(saved));
  }, preferenceKey);
  await desktop.reload();
  await ready(desktop);
  assert.equal(await duration.inputValue(), '37', 'A saved V0.4 duration migrates unchanged');
  assert.equal(await phase.getAttribute('data-episode-phase'), 'story');
  assert.equal(await visibleRows.inputValue(), '10');
  assert.match(await inspector.getByLabel('Elapsed / total playback time').textContent(), /0:00 \/ 0:37/);
  assert.deepEqual(errors, []);
  await desktop.close();

  const mobile = await browser.newPage({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
  let releaseDataset;
  const blockedDataset = new Promise(resolve => { releaseDataset = resolve; });
  await mobile.route(datasetPath, async route => {
    await blockedDataset;
    await route.fulfill({ status: 503 });
  }, { times: 1 });
  await mobile.goto(target, { waitUntil: 'domcontentloaded' });
  const mobileToggle = toggleInspector(mobile);
  assert.equal(await mobileToggle.getAttribute('aria-expanded'), 'false');
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 375);
  const mobileStage = await canvas(mobile).boundingBox();
  await mobileToggle.click();
  const mobilePanel = mobile.getByRole('complementary');
  await checkDock(mobile, 375, 667);
  await mobile.getByRole('status', { name: '', exact: true }).filter({ hasText: 'Loading population data' }).waitFor();
  assert.ok(await mobile.getByRole('button', { name: 'Play', exact: true }).isDisabled());
  releaseDataset();
  await mobile.getByRole('alert').waitFor();
  await tab(mobile, 'Data').click();
  await mobile.getByRole('button', { name: 'Try again' }).click();
  await ready(mobile);
  const smallerStage = await canvas(mobile).boundingBox();
  const drawer = await mobilePanel.boundingBox();
  assert.ok(smallerStage.height < mobileStage.height);
  near(smallerStage.y + smallerStage.height, drawer.y, 'Mobile split keeps inspector off canvas');
  await tab(mobile, 'Layout').click();
  assert.ok(await mobilePanel.locator('.inspector-body').evaluate(node => node.scrollHeight > node.clientHeight));
  await tools(mobile).getByRole('button', { name: 'Fit all artboards' }).click();
  const fitted = await board(mobile).boundingBox();
  assert.ok(fitted.y >= smallerStage.y && fitted.y + fitted.height <= drawer.y);
  assert.ok(fitted.y + fitted.height < (await tools(mobile).boundingBox()).y);
  await mobile.getByRole('slider', { name: 'Timeline position' }).press('End');
  assert.equal(await year(mobile).textContent(), '2023');
  await mobile.getByRole('button', { name: 'Restart' }).click();
  assert.equal(await year(mobile).textContent(), '1950');
  await mobileToggle.click();
  near((await canvas(mobile).boundingBox()).height, mobileStage.height, 'Mobile canvas expands on collapse');
  near((await board(mobile).boundingBox()).height, fitted.height, 'Mobile camera scale survives collapse');
  await mobileToggle.click();
  sameBox(await board(mobile).boundingBox(), fitted, 'Mobile camera survives reopening');
  if (process.env.WORLDFRAME_SCREENSHOT_DIR) {
    await mobilePanel.locator('.inspector-body').evaluate(node => { node.scrollTop = 0; });
    await mobile.screenshot({ path: `${process.env.WORLDFRAME_SCREENSHOT_DIR}/worldframe-mobile.png` });
  }
  for (const [width, height] of [[320, 480], [820, 400]]) {
    await mobile.setViewportSize({ width, height });
    await checkDock(mobile, width, height);
    await tools(mobile).getByRole('button', { name: 'Fit all artboards' }).click();
    const artboard = await board(mobile).boundingBox();
    assert.ok(artboard.y >= 0 && artboard.y + artboard.height < (await tools(mobile).boundingBox()).y);
    assert.ok(await mobilePanel.locator('.inspector-body').evaluate(node => node.clientHeight > 30 && node.scrollHeight > node.clientHeight));
    const playback = await mobilePanel.getByRole('region', { name: 'Playback' }).boundingBox();
    assert.ok(playback.y >= 0 && playback.y + playback.height <= height);
  }
  console.log(`Browser smoke passed at ${target}: composition authoring, layout validation, ranking, playback, viewport, assets, and mobile recovery.`);
} finally {
  await browser.close();
}
