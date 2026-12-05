import type { ReactNode } from 'react';
import { layoutRole } from '../composition/layoutContract';
import type { RankingCreative } from './creative';
import { contrastingText, type RowGeometry } from './rowLayout';
import './ranking-row.css';

export type RowDataAttributes = { [name: `data-${string}`]: string };

interface RowIdentityProps {
  id: string;
  name: string;
  identity?: ReactNode;
  y: number;
  opacity?: number;
  offsetX?: number;
  creative: RankingCreative;
  geometry: RowGeometry;
  authoredLabels?: { valueColor: string };
}

interface RankingRowProps extends RowIdentityProps {
  rank: number;
  valueLabel: string;
  accessibleValueLabel: string;
  labelsOccluded: boolean;
  hideRank?: boolean;
  inTransit?: boolean;
  adaptive?: boolean;
  barWidth: number;
  barColor: string;
  dataAttributes?: RowDataAttributes;
}

function IdentityLabel({ name, identity, creative, geometry, color, decorative }: Pick<RowIdentityProps,
  'name' | 'identity' | 'creative' | 'geometry'> & { color: string; decorative?: boolean }) {
  return (
    <div className="chart-label-line" style={{ justifyContent: creative.layout.labelAlignment, color,
      gap: creative.identity.spacing }}>
      {geometry.showIdentity && identity != null && (
        <span className="chart-identity" style={{ width: geometry.identitySize, height: geometry.identitySize,
          borderRadius: creative.identity.cornerRadius }}>{identity}</span>
      )}
      {creative.visibility.name && (
        <span className={decorative ? 'chart-label-text' : 'chart-label-text chart-country'}
          {...layoutRole(decorative ? 'decoration' : 'entity-name')}
          style={{ fontSize: geometry.nameSize, fontWeight: creative.typography.nameWeight }}>{name}</span>
      )}
    </div>
  );
}

export function RankingExitRow({ id, name, identity, y, opacity, offsetX = 0, creative, geometry,
  authoredLabels }: RowIdentityProps) {
  if (!creative.visibility.name && !(geometry.showIdentity && identity != null)) return null;
  const { contentX, contentWidth, inlineLabelWidth, labelY, labelHeight } = geometry;
  const color = authoredLabels ? creative.style.primaryTextColor
    : contrastingText(creative.style.primaryTextColor, creative.style.backgroundColor);
  return (
    <g className="chart-exit" data-exit-id={id} aria-hidden="true" pointerEvents="none"
      opacity={opacity} transform={`translate(${offsetX} ${y})`}>
      <foreignObject className="chart-exit-label" x={contentX} y={labelY}
        width={creative.layout.arrangement === 'inline' ? inlineLabelWidth : contentWidth} height={labelHeight}>
        <IdentityLabel name={name} identity={identity} creative={creative} geometry={geometry} color={color} decorative />
      </foreignObject>
    </g>
  );
}

export function RankingRow({
  id, rank, name, valueLabel, accessibleValueLabel, identity, labelsOccluded, hideRank, inTransit, adaptive, y, barWidth, barColor,
  opacity = 1, offsetX = 0, creative, geometry, dataAttributes, authoredLabels,
}: RankingRowProps) {
  const { layout, visibility, style, typography } = creative;
  const {
    x, labelY, labelHeight, barX, barY, barHeight, trackWidth, gap, hasLabel,
    contentX, contentWidth, inlineLabelWidth, outsideValueWidth, showIdentity,
    valueSize, rankSize, labelNeed, valueNeed,
  } = geometry;
  const radius = Math.min(style.barCornerRadius, barHeight / 2);
  let placement: 'above' | 'inside' | 'after-bar' | 'inline' = layout.arrangement;
  let textX = contentX;
  let textWidth = contentWidth;
  const primary = authoredLabels ? style.primaryTextColor : contrastingText(style.primaryTextColor, style.backgroundColor);
  const secondary = authoredLabels ? style.secondaryTextColor : contrastingText(style.secondaryTextColor, style.backgroundColor);
  let textColor = primary;
  if (layout.arrangement === 'inside' && hasLabel) {
    const inset = Math.max(3, radius, gap / 2);
    const threshold = Math.min(trackWidth / 2, labelNeed + 2 * inset);
    if (barWidth >= threshold) {
      textX = barX + inset;
      textWidth = barWidth - 2 * inset;
      if (!authoredLabels) textColor = contrastingText(style.primaryTextColor, barColor);
    } else {
      // Short bars retain their exact width; place labels beside the fill, not across its edge.
      placement = 'after-bar';
      textX = barX + barWidth + inset;
      textWidth = trackWidth - barWidth - 2 * inset;
      if (!authoredLabels) textColor = contrastingText(style.primaryTextColor, style.backgroundColor, style.trackColor,
        visibility.track ? style.trackOpacity / 100 : 0);
    }
  }
  const valueWidth = layout.arrangement === 'above'
    ? visibility.value ? hasLabel ? Math.min(textWidth * 0.45, adaptive ? Math.max(valueNeed, valueSize * 6) : valueNeed) : textWidth : 0
    : outsideValueWidth;
  const labelWidth = layout.arrangement === 'inline' ? inlineLabelWidth
    : layout.arrangement === 'inside' ? textWidth
      : hasLabel ? textWidth - (valueWidth ? valueWidth + gap : 0) : 0;
  const valueX = layout.arrangement === 'above' ? textX + textWidth - valueWidth : barX + trackWidth + gap;
  const labelVisible = visibility.name || (showIdentity && identity != null);

  return (
    <g {...dataAttributes} role="listitem" aria-label={`${rank}. ${name}: ${accessibleValueLabel}`}
      className="chart-row" data-row-id={id} data-label-placement={placement} transform={`translate(${offsetX} ${y})`}
      data-layout-presence={inTransit || offsetX !== 0 || opacity < 1 ? 'transition' : undefined}
      opacity={opacity === 1 ? undefined : opacity}>
      <title>{`${name}: ${accessibleValueLabel}`}</title>
      <g aria-hidden="true">
        {visibility.track && (
          <rect className="chart-track" x={barX} y={barY} width={trackWidth} height={barHeight} rx={radius}
            fill={style.trackColor} fillOpacity={style.trackOpacity / 100} />
        )}
        <rect className="chart-bar" {...layoutRole('visualization')}
          x={barX} y={barY} width={barWidth} height={barHeight} rx={radius} fill={barColor} />
      </g>
      <g aria-hidden="true" visibility={labelsOccluded ? 'hidden' : undefined}>
        {visibility.rank && !hideRank && (
          <text className="chart-rank" {...layoutRole('value')} x={x} y={labelY + (labelHeight + rankSize) / 2} fill={secondary}
            fontSize={rankSize} fontWeight={typography.rankWeight}>{String(rank).padStart(2, '0')}</text>
        )}
        {labelVisible && (
          <foreignObject className="chart-label" x={textX} y={labelY} width={labelWidth} height={labelHeight}>
            <IdentityLabel name={name} identity={identity} creative={creative} geometry={geometry} color={textColor} />
          </foreignObject>
        )}
        {visibility.value && (
          <foreignObject className="chart-value-label" x={valueX} y={labelY} width={valueWidth} height={labelHeight}>
            <div className="chart-label-line" style={{ justifyContent: layout.valueAlignment,
              color: authoredLabels?.valueColor ?? primary }}>
              <span className="chart-label-text chart-value" {...layoutRole('value')} style={{ fontSize: valueSize,
                fontWeight: typography.valueWeight }}>{valueLabel}</span>
            </div>
          </foreignObject>
        )}
      </g>
    </g>
  );
}
