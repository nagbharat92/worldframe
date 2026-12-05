import type { NormalizedRect, ReservedRegion } from './profile.ts';
import type { LayoutRole } from '../components/composition/layoutContract.ts';

export interface ProtectedFootprint {
  role: LayoutRole;
  bounds: NormalizedRect;
  presence: 'content' | 'transition';
}

export function intersect(a: NormalizedRect, b: NormalizedRect): NormalizedRect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const width = Math.min(a.x + a.width, b.x + b.width) - x;
  const height = Math.min(a.y + a.height, b.y + b.height) - y;
  return width > 1e-6 && height > 1e-6 ? { x, y, width, height } : null;
}

export function normalize(rect: NormalizedRect, frame: NormalizedRect): NormalizedRect {
  return {
    x: (rect.x - frame.x) / frame.width, y: (rect.y - frame.y) / frame.height,
    width: rect.width / frame.width, height: rect.height / frame.height,
  };
}

export function findCollisions(footprints: readonly ProtectedFootprint[], regions: readonly ReservedRegion[]) {
  return footprints.flatMap(footprint => {
    const hits = regions.filter(region => intersect(footprint.bounds, region)).map(region => region.id);
    return hits.length ? [{ ...footprint, regions: hits }] : [];
  });
}
