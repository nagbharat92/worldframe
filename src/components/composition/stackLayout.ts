import type { ComponentId, CompositionCreative } from './creative';

type Stack = CompositionCreative['stack'];

/** Returns the visible flow in authored order, with gaps applied before non-first blocks. */
export function resolveStackBlocks(stack: Stack, hasContent: (id: ComponentId) => boolean) {
  return stack.order.filter(id => id === 'source' || (stack.components[id].visible && hasContent(id)))
    .map((id, index) => ({
      id,
      alignment: stack.components[id].alignment,
      gap: index === 0 ? 0 : stack.components[id].spacingBefore ?? stack.spacing,
    }));
}

/** Layout measurements and the flexible slot's minimum are in unscaled design pixels. */
export function validateStackFit(overflows: boolean, rankingHeight: number | null, minimumRankingHeight: number) {
  if (rankingHeight !== null && rankingHeight < minimumRankingHeight) {
    return 'Not enough room for the ranking. Reduce spacing, padding, text size, or the number of rows.';
  }
  if (overflows) {
    return 'The composition does not fit. Reduce spacing, padding, or text size.';
  }
  return null;
}
