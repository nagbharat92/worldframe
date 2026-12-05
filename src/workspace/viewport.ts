export interface Point { x: number; y: number }
export interface Size { width: number; height: number }
export interface Bounds extends Point, Size {}
export interface Camera { center: Point; zoom: number }

/** Pixel dimensions of the deliverable. Aspect ratio is derived, not stored twice. */
export interface OutputFormat extends Size {}

export interface ArtboardDefinition extends OutputFormat {
  id: string;
  name: string;
  compositionId: string;
}

export interface Artboard extends ArtboardDefinition {
  position: Point;
}

export const MIN_ZOOM = 0.01;
export const MAX_ZOOM = 4;

export function arrangeArtboards(definitions: readonly ArtboardDefinition[]): Artboard[] {
  let x = 0;
  return definitions.map(definition => {
    const artboard = { ...definition, position: { x, y: 0 } };
    x += definition.width + 160;
    return artboard;
  });
}

export function aspectRatio({ width, height }: Size): string {
  let a = width;
  let b = height;
  while (b !== 0) [a, b] = [b, a % b];
  return `${width / a}:${height / a}`;
}

export function artboardBounds(artboards: readonly Artboard[]): Bounds {
  const left = Math.min(...artboards.map(board => board.position.x));
  const right = Math.max(...artboards.map(board => board.position.x + board.width));
  const top = Math.min(...artboards.map(board => board.position.y));
  const bottom = Math.max(...artboards.map(board => board.position.y + board.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function clampZoom(zoom: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}

export function fitCamera(size: Size, bounds: Bounds, bottomInset = 0): Camera {
  const side = Math.min(28, size.width * 0.08);
  const top = Math.min(48, size.height * 0.18);
  const bottom = Math.min(Math.min(24, size.height * 0.08) + bottomInset, size.height / 2);
  const zoom = clampZoom(Math.min(
    (size.width - 2 * side) / bounds.width,
    (size.height - top - bottom) / bounds.height,
  ));
  return {
    center: {
      x: bounds.x + bounds.width / 2,
      y: bounds.y + bounds.height / 2 - (top - bottom) / 2 / zoom,
    },
    zoom,
  };
}

// Offsets and pan deltas are in screen pixels; the camera center is in output pixels.
export function zoomCamera(camera: Camera, zoom: number, offset: Point = { x: 0, y: 0 }): Camera {
  const nextZoom = clampZoom(zoom);
  if (nextZoom === camera.zoom) return camera;
  const factor = 1 / camera.zoom - 1 / nextZoom;
  return { center: { x: camera.center.x + offset.x * factor, y: camera.center.y + offset.y * factor }, zoom: nextZoom };
}

export function panCamera(camera: Camera, dx: number, dy: number): Camera {
  return { ...camera, center: { x: camera.center.x - dx / camera.zoom, y: camera.center.y - dy / camera.zoom } };
}
