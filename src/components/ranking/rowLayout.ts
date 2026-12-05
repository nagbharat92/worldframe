import type { RankingCreative } from './creative';

export type RowGeometry = ReturnType<typeof rowGeometry>;

export interface RowLabelLeading {
  name: number;
  value: number;
}

export function rowGeometry(creative: RankingCreative, x: number, width: number, availableHeight: number,
  leading?: RowLabelLeading, adaptive = false) {
  const { layout, visibility, identity, typography } = creative;
  const showIdentity = visibility.identity && identity.mode !== 'none';
  const hasLabel = visibility.name || showIdentity;
  const naturalLabelHeight = Math.max(
    visibility.rank ? typography.rankSize + 1 : 0,
    visibility.name ? Math.max(1, leading?.name ?? 1) * typography.nameSize + 1 : 0,
    visibility.value ? Math.max(1, leading?.value ?? 1) * typography.valueSize + 1 : 0,
    showIdentity ? identity.size : 0,
  );
  const verticalGap = layout.internalSpacing * 2 / 3;
  const insideLabelHeight = Math.max(visibility.name ? Math.max(1, leading?.name ?? 1) * typography.nameSize + 1 : 0,
    showIdentity ? identity.size : 0);
  const naturalBarHeight = layout.arrangement === 'inside' && hasLabel
    ? Math.max(layout.barHeight, insideLabelHeight + 4)
    : layout.barHeight;
  const stacked = layout.arrangement === 'above' && naturalLabelHeight > 0;
  const naturalHeight = stacked
    ? naturalLabelHeight + verticalGap + naturalBarHeight
    : Math.max(naturalLabelHeight, naturalBarHeight);

  const referencePitch = Math.min(53, (availableHeight - 16) / layout.visibleRows);
  const rowGap = Math.min(layout.rowSpacing, referencePitch / 3);
  const referenceAnatomy = Math.max(24, referencePitch - 8);
  const preferredPitch = referencePitch - 8 + rowGap + Math.max(0, naturalHeight - referenceAnatomy);
  // The last lane may drift down during a crossing. For dense layouts, the row can shrink to pitch - rowGap.
  const lastLane = layout.visibleRows - 0.55;
  const budget = availableHeight - 8;
  const pitchLimit = Math.max((budget - naturalHeight) / lastLane, (budget + rowGap) / (lastLane + 1));
  const pitch = adaptive ? Math.max(naturalHeight + Math.min(layout.rowSpacing, 8),
    Math.min(53, (availableHeight - 8) / layout.visibleRows)) : Math.min(preferredPitch, pitchLimit);
  const fit = adaptive ? 1 : Math.min(1, (pitch - rowGap) / naturalHeight);
  const height = naturalHeight * fit;
  const labelHeight = naturalLabelHeight * fit;
  const barHeight = naturalBarHeight * fit;
  const barY = stacked ? (naturalLabelHeight + verticalGap) * fit : (height - barHeight) / 2;
  const labelY = stacked ? 0 : (height - labelHeight) / 2;

  const gap = layout.internalSpacing;
  const contentX = x + (visibility.rank ? Math.max(20, Math.ceil(typography.rankSize * 1.35)) + gap : 0);
  const contentWidth = x + width - contentX;
  const nameSize = typography.nameSize * fit;
  const valueSize = typography.valueSize * fit;
  const rankSize = typography.rankSize * fit;
  const identitySize = identity.size * fit;
  const labelNeed = (showIdentity ? identitySize : 0)
    + (visibility.name ? nameSize * 4.5 + (showIdentity ? identity.spacing : 0) : 0);
  const valueNeed = visibility.value ? valueSize * 5.6 : 0;
  const inline = layout.arrangement === 'inline';
  const inlineLabelWidth = inline && hasLabel ? Math.min(contentWidth * 0.4, Math.max(contentWidth * 0.28, labelNeed)) : 0;
  const outsideValueWidth = layout.arrangement !== 'above' && visibility.value
    ? Math.min(contentWidth * 0.36, valueNeed) : 0;
  const barX = contentX + (inlineLabelWidth ? inlineLabelWidth + gap : 0);
  const trackWidth = contentX + contentWidth - barX - (outsideValueWidth ? outsideValueWidth + gap : 0);

  return {
    x, pitch, labelY, labelHeight, barX, barY, barHeight, trackWidth, hasLabel,
    gap, inlineLabelWidth, outsideValueWidth, contentX, contentWidth, showIdentity,
    nameSize, valueSize, rankSize, identitySize, labelNeed, valueNeed, naturalHeight,
  };
}

export function occludedLabels(lanes: readonly number[], geometry: RowGeometry, arrangement: RankingCreative['layout']['arrangement']) {
  const { pitch, labelY, labelHeight, barY, barHeight } = geometry;
  const overlaps = (a: number, aSize: number, b: number, bSize: number) => a < b + bSize && b < a + aSize;
  if (!labelHeight) return lanes.map(() => false);
  return lanes.map((lane, index) => lanes.some((other, otherIndex) => {
    if (otherIndex === index) return false;
    const here = lane * pitch + labelY;
    const there = other * pitch;
    // At crossings, favor the row painted on top rather than drawing two labels over one another.
    return (otherIndex > index && overlaps(here, labelHeight, there + labelY, labelHeight))
      || (arrangement === 'above' && overlaps(here, labelHeight, there + barY, barHeight))
      || (arrangement === 'inside' && otherIndex > index && overlaps(here, labelHeight, there + barY, barHeight));
  }));
}

function rgb(hex: string) {
  return [1, 3, 5].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
}

function luminance(color: readonly number[]) {
  const linear = color.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

export function contrastingText(preferred: string, surface: string, overlay = surface, opacity = 1) {
  const foreground = luminance(rgb(preferred));
  const underlay = rgb(surface);
  const background = luminance(rgb(overlay).map((channel, i) => channel * opacity + underlay[i] * (1 - opacity)));
  const contrast = (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  if (contrast >= 4.5) return preferred;
  return (background + 0.05) / 0.05 >= 1.05 / (background + 0.05) ? '#000000' : '#ffffff';
}
