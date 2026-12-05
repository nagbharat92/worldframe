import type { NormalizedRect } from '../../platform/profile.ts';
import type { CompositionCreative, ComponentId } from './creative.ts';

export interface AdaptiveLayout {
  width: number;
  height: number;
  area: { left: number; top: number; width: number; height: number };
  density: 'authored' | 'compact' | 'readable';
}

export const componentLayout = {
  brand: { minimumType: 10, anchor: 'start', priority: 2, wrap: true },
  editorial: { minimumType: 18, anchor: 'flow', priority: 1, wrap: true },
  time: { minimumType: 28, anchor: 'flow', priority: 1, wrap: false },
  ranking: { minimumType: 11, anchor: 'flex', priority: 1, wrap: false },
  source: { minimumType: 10, anchor: 'flow', priority: 1, wrap: true },
} as const satisfies Record<ComponentId, { minimumType: number; anchor: string; priority: number; wrap: boolean }>;

export function readableSize(preferred: number, minimum: number, density: AdaptiveLayout['density']) {
  return density === 'readable' ? Math.max(Math.min(minimum, preferred), Math.round(preferred * .8)) : preferred;
}

// Use a common vertical flow corridor. Keep the side rail open, but do not extend a
// partial caption or account box to the right edge when calculating the corridor.
export function corridor(regions: readonly NormalizedRect[]) {
  let x = 0, y = 0, right = 1, bottom = 1;
  for (const region of regions) {
    if (region.y < .2 && region.width >= .5) y = Math.max(y, region.y + region.height);
    else if (region.y >= .65 && region.width >= .45) bottom = Math.min(bottom, region.y);
    else if (region.x >= .65) right = Math.min(right, region.x);
    else if (region.x + region.width <= .35) x = Math.max(x, region.x + region.width);
  }
  return { x, y, width: right - x, height: bottom - y };
}

export function adaptiveLayout(width: number, height: number, regions: readonly NormalizedRect[],
  stack: CompositionCreative['stack'], density: AdaptiveLayout['density']): AdaptiveLayout {
  const designWidth = 360;
  const designHeight = designWidth * height / width;
  const available = corridor(regions);
  const hpad = Math.min(stack.horizontalPadding, density === 'authored' ? 26 : density === 'compact' ? 18 : 12);
  const vpad = Math.min(stack.verticalPadding, density === 'authored' ? 16 : density === 'compact' ? 8 : 5);
  return {
    width: designWidth,
    height: designHeight,
    area: {
      left: available.x * designWidth + hpad,
      top: available.y * designHeight + vpad,
      width: Math.max(1, available.width * designWidth - hpad * 2),
      height: Math.max(1, available.height * designHeight - vpad * 2),
    },
    density,
  };
}
