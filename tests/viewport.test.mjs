import assert from 'node:assert/strict';
import test from 'node:test';
import { arrangeArtboards, artboardBounds, aspectRatio, fitCamera, MAX_ZOOM, MIN_ZOOM, panCamera, zoomCamera }
  from '../src/workspace/viewport.ts';

const portrait = { id: 'portrait', name: 'Portrait', compositionId: 'ranking', width: 1080, height: 1920 };
// Synthetic second board exercises arrangement and framing without shipping another format.
const other = { ...portrait, id: 'other', width: 640, height: 480 };

test('artboards are arranged without changing their output sizes or composition reference', () => {
  const [first, second] = arrangeArtboards([portrait, other]);
  assert.deepEqual(first, { ...portrait, position: { x: 0, y: 0 } });
  assert.deepEqual(second, { ...other, position: { x: 1240, y: 0 } });
  assert.equal(aspectRatio(first), '9:16');
  assert.equal(aspectRatio(second), '4:3');
  assert.deepEqual(artboardBounds([first, second]), { x: 0, y: 0, width: 1880, height: 1920 });
});

test('fit frames the selected or combined bounds with space for labels', () => {
  const size = { width: 800, height: 850 };
  const boards = arrangeArtboards([portrait, other]);
  const fitSelected = fitCamera(size, artboardBounds(boards.slice(1)));
  const fitAll = fitCamera(size, artboardBounds(boards));
  assert.ok(fitSelected.zoom > fitAll.zoom);
  assert.equal(fitSelected.center.x, 1560);
  assert.equal(fitAll.center.x, 940);
  const bounds = artboardBounds(boards);
  assert.ok(size.height / 2 - fitAll.center.y * fitAll.zoom >= 48 - 1e-8);
  assert.ok(size.height / 2 + (bounds.height - fitAll.center.y) * fitAll.zoom <= size.height - 24);
  assert.ok(bounds.width * fitAll.zoom <= size.width - 56);
});

test('zoom retains the world point under the cursor, including at the scale limits', () => {
  const camera = { center: { x: 540, y: 960 }, zoom: 0.4 };
  const cursor = { x: 128, y: -64 };
  const world = view => [view.center.x + cursor.x / view.zoom, view.center.y + cursor.y / view.zoom];
  for (const [requested, expected] of [[0.8, 0.8], [0, MIN_ZOOM], [20, MAX_ZOOM]]) {
    const zoomed = zoomCamera(camera, requested, cursor);
    assert.equal(zoomed.zoom, expected);
    world(zoomed).forEach((value, i) => assert.ok(Math.abs(value - world(camera)[i]) < 1e-8));
  }
  assert.deepEqual(panCamera(camera, 40, -20), { center: { x: 440, y: 1010 }, zoom: 0.4 });
});

test('fit leaves the floating toolbar clear without reducing the canvas dimensions', () => {
  const [board] = arrangeArtboards([portrait]);
  const size = { width: 375, height: 306 };
  const inset = 62;
  const { center, zoom } = fitCamera(size, artboardBounds([board]), inset);
  const bottom = size.height / 2 + (board.height - center.y) * zoom;
  assert.ok(bottom < size.height - inset);
  assert.equal(center.x, board.width / 2);
});
