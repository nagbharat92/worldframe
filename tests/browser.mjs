import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const target = process.argv[2] ?? 'http://127.0.0.1:4173/worldframe/';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE,
  headless: true,
});
const datasetPath = '**/data/population-un-wpp-2024.json';
const rows = page => page.locator('[data-country]');
const year = page => page.locator('[data-year]');
const board = page => page.locator('[data-artboard-id=population-portrait]');
const canvas = page => page.getByRole('main', { name: 'Ranking Lab composition canvas' });
const tools = page => page.getByRole('group', { name: 'Viewport controls' });
const toggleInspector = page => tools(page).getByRole('button', { name: /^(Hide|Show) inspector$/ });
const ready = page => page.getByRole('button', { name: 'Play', exact: true })
  .and(page.locator('button:enabled')).waitFor();

function near(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 0.1, `${message}: ${actual} vs ${expected}`);
}

function sameBox(actual, expected, message) {
  for (const key of ['x', 'y', 'width', 'height']) near(actual[key], expected[key], `${message} (${key})`);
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
  const responses = [];
  const errors = [];
  desktop.on('response', response => responses.push([response.url(), response.status()]));
  desktop.on('pageerror', error => errors.push(error.message));
  await desktop.clock.install();
  assert.equal((await desktop.goto(target)).status(), 200);
  await ready(desktop);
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
  assert.equal(await rows(desktop).first().getAttribute('data-country'), 'CHN');
  const initialChinaWidth = Number(await rows(desktop).first().locator('.chart-bar').getAttribute('width'));
  assert.equal(await year(desktop).textContent(), '1950');
  assert.equal(await desktop.getByRole('link', { name: 'View source' }).getAttribute('href'),
    'https://ourworldindata.org/grapher/population-unwpp');
  const preview = await board(desktop).boundingBox();
  assert.ok(preview.y + preview.height < toolbar.y);
  assert.ok(Math.abs(preview.width / preview.height - 9 / 16) < 0.002);
  assert.deepEqual(await board(desktop).locator('.artboard-label span').allTextContents(), ['Portrait', '9:16 · 1080 × 1920']);
  assert.ok((await board(desktop).locator('.artboard-label').boundingBox()).y < preview.y);
  assert.equal(await canvas(desktop).locator('button, input, a').count(), 0);
  const inspector = desktop.getByRole('complementary', { name: 'Inspector' });
  assert.deepEqual(await inspector.getByRole('heading').allTextContents(),
    ['Playback', 'Composition', 'Artboards', 'Dataset']);
  assert.equal(await inspector.getByLabel('Elapsed / total playback time').textContent(), '0:00 / 0:24');
  assert.equal(await tools(desktop).getByRole('button', { name: 'Play' }).count(), 0);
  if (process.env.WORLDFRAME_SCREENSHOT_DIR) {
    await desktop.screenshot({ path: `${process.env.WORLDFRAME_SCREENSHOT_DIR}/worldframe-desktop.png` });
  }

  await desktop.keyboard.press('Tab');
  assert.ok(await canvas(desktop).locator('.canvas-focus').isVisible());
  assert.equal(await canvas(desktop).evaluate(node => getComputedStyle(node).outlineStyle), 'none');
  await desktop.keyboard.press('Tab');
  assert.equal(await tools(desktop).getByRole('button', { name: 'Zoom out' })
    .evaluate(node => node.matches(':focus-visible') && getComputedStyle(node).outlineStyle === 'solid'), true);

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
  assert.equal(await inspector.getByLabel('Elapsed / total playback time').textContent(), '0:12 / 0:24');

  await desktop.locator('#visible-count').press('End');
  assert.equal(await rows(desktop).count(), 12);
  await desktop.locator('#visible-count').press('Home');
  assert.equal(await rows(desktop).count(), 3);
  await desktop.locator('#duration').press('Home');
  assert.equal(await timeline.inputValue(), '0.5');
  assert.equal(await inspector.getByLabel('Elapsed / total playback time').textContent(), '0:03 / 0:06');
  await desktop.getByRole('button', { name: 'Restart' }).click();
  assert.equal(await timeline.inputValue(), '0');
  await desktop.getByRole('button', { name: 'Play', exact: true }).click();
  await desktop.clock.runFor(1500);
  const playingPosition = Number(await timeline.inputValue());
  assert.ok(playingPosition >= 0.23);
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
  await desktop.clock.runFor(6500);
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
  await desktop.clock.runFor(1000);
  assert.ok(await desktop.getByRole('button', { name: 'Pause', exact: true }).isEnabled());
  assert.ok(Number(await timeline.inputValue()) < 0.15);
  await loop.click();
  assert.equal(await loop.getAttribute('aria-pressed'), 'false');
  await desktop.clock.runFor(6500);
  await ready(desktop);
  assert.equal(await timeline.inputValue(), '1');
  for (const suffix of [/\/worldframe\/assets\/.+\.js$/, /\/worldframe\/assets\/.+\.css$/, /\/worldframe\/data\/.+\.json$/]) {
    assert.ok(responses.some(([url, code]) => suffix.test(url) && code === 200), `Missing 200 for ${suffix}: ${JSON.stringify(responses)}`);
  }
  assert.deepEqual(errors, []);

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
  await mobile.getByRole('button', { name: 'Try again' }).click();
  await ready(mobile);
  const smallerStage = await canvas(mobile).boundingBox();
  const drawer = await mobilePanel.boundingBox();
  assert.ok(smallerStage.height < mobileStage.height);
  near(smallerStage.y + smallerStage.height, drawer.y, 'Mobile split keeps inspector off canvas');
  assert.ok(await mobilePanel.evaluate(node => node.scrollHeight > node.clientHeight && node.scrollTop > 0));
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
    await mobilePanel.evaluate(node => { node.scrollTop = 0; });
    await mobile.screenshot({ path: `${process.env.WORLDFRAME_SCREENSHOT_DIR}/worldframe-mobile.png` });
  }
  for (const [width, height] of [[320, 480], [820, 400]]) {
    await mobile.setViewportSize({ width, height });
    await checkDock(mobile, width, height);
    await tools(mobile).getByRole('button', { name: 'Fit all artboards' }).click();
    const artboard = await board(mobile).boundingBox();
    assert.ok(artboard.y >= 0 && artboard.y + artboard.height < (await tools(mobile).boundingBox()).y);
    assert.ok(await mobilePanel.evaluate(node => node.scrollHeight > node.clientHeight));
  }
  console.log(`Browser smoke passed at ${target}: responsive dock, keyboard and pointer focus, canvas, playback, assets, and mobile recovery.`);
} finally {
  await browser.close();
}
