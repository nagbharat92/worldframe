import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const target = process.argv[2] ?? 'http://127.0.0.1:4173/worldframe/';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE,
  headless: true,
});
const datasetPath = '**/data/population-un-wpp-2024.json';
const heading = page => page.getByRole('heading', { name: 'Ranking Lab' });
const rows = page => page.locator('[data-country]');
const year = page => page.locator('[data-year]');
const ready = page => page.getByRole('button', { name: 'Play', exact: true })
  .and(page.locator('button:enabled')).waitFor();

try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const responses = [];
  const errors = [];
  desktop.on('response', response => responses.push([response.url(), response.status()]));
  desktop.on('pageerror', error => errors.push(error.message));
  await desktop.clock.install();
  assert.equal((await desktop.goto(target)).status(), 200);
  await heading(desktop).waitFor();
  await ready(desktop);
  assert.equal(await rows(desktop).count(), 8);
  assert.equal(await rows(desktop).first().getAttribute('data-country'), 'CHN');
  const initialChinaWidth = Number(await rows(desktop).first().locator('.chart-bar').getAttribute('width'));
  assert.equal(await year(desktop).textContent(), '1950');
  assert.equal(await desktop.getByRole('link', { name: 'View source' }).getAttribute('href'),
    'https://ourworldindata.org/grapher/population-unwpp');
  const preview = await desktop.locator('.preview-frame').boundingBox();
  assert.ok(Math.abs(preview.width / preview.height - 9 / 16) < 0.002);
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

  const toggle = desktop.getByRole('button', { name: 'Inspector' });
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(await desktop.getByRole('complementary').count(), 0);
  await toggle.press('Enter');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  await desktop.locator('#visible-count').press('End');
  assert.equal(await rows(desktop).count(), 12);
  await desktop.locator('#visible-count').press('Home');
  assert.equal(await rows(desktop).count(), 3);
  await desktop.locator('#duration').press('Home');
  assert.equal(await timeline.inputValue(), '0.5');
  await desktop.getByRole('button', { name: 'Restart' }).click();
  assert.equal(await timeline.inputValue(), '0');
  await desktop.getByRole('button', { name: 'Play', exact: true }).click();
  await desktop.clock.runFor(1500);
  assert.ok(Number(await timeline.inputValue()) >= 0.23);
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
  await mobile.getByRole('status', { name: '', exact: true }).filter({ hasText: 'Loading population data' }).waitFor();
  assert.ok(await mobile.getByRole('button', { name: 'Play', exact: true }).isDisabled());
  releaseDataset();
  await mobile.getByRole('alert').waitFor();
  await mobile.getByRole('button', { name: 'Try again' }).click();
  await ready(mobile);
  assert.equal(await mobile.getByRole('button', { name: 'Inspector' }).getAttribute('aria-expanded'), 'false');
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 375);
  assert.equal(await year(mobile).textContent(), '1950');
  if (process.env.WORLDFRAME_SCREENSHOT_DIR) {
    await mobile.screenshot({ path: `${process.env.WORLDFRAME_SCREENSHOT_DIR}/worldframe-mobile.png` });
  }
  await mobile.getByRole('button', { name: 'Inspector' }).click();
  assert.equal(await mobile.getByRole('complementary').count(), 1);
  const drawer = await mobile.getByRole('complementary').boundingBox();
  const controls = await mobile.getByRole('region', { name: 'Playback controls' }).boundingBox();
  assert.ok(drawer.y + drawer.height <= controls.y);
  console.log(`Browser smoke passed at ${target}: assets, playback, deterministic seeks, inspector, and mobile recovery.`);
} finally {
  await browser.close();
}
