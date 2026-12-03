import type { ReactNode } from 'react';
import type { RankingCreative } from './creative';
import { contrastingText, type RowGeometry } from './rowLayout';
import './ranking-row.css';

export type RowDataAttributes = { [name: `data-${string}`]: string };

interface RankingRowProps {
  id: string;
  rank: number;
  name: string;
  valueLabel: string;
  accessibleValueLabel: string;
  identity?: ReactNode;
  labelsOccluded: boolean;
  y: number;
  barWidth: number;
  barColor: string;
  creative: RankingCreative;
  geometry: RowGeometry;
  dataAttributes?: RowDataAttributes;
}

export function RankingRow({
  id, rank, name, valueLabel, accessibleValueLabel, identity, labelsOccluded, y, barWidth, barColor, creative, geometry,
  dataAttributes,
}: RankingRowProps) {
  const { layout, visibility, style, typography } = creative;
  const {
    x, labelY, labelHeight, barX, barY, barHeight, trackWidth, gap, hasLabel,
    contentX, contentWidth, inlineLabelWidth, outsideValueWidth, showIdentity,
    nameSize, valueSize, rankSize, identitySize, labelNeed, valueNeed,
  } = geometry;
  const radius = Math.min(style.barCornerRadius, barHeight / 2);
  let placement: 'above' | 'inside' | 'after-bar' | 'inline' = layout.arrangement;
  let textX = contentX;
  let textWidth = contentWidth;
  const primary = contrastingText(style.primaryTextColor, style.backgroundColor);
  const secondary = contrastingText(style.secondaryTextColor, style.backgroundColor);
  let textColor = primary;
  if (layout.arrangement === 'inside' && hasLabel) {
    const inset = Math.max(3, radius, gap / 2);
    const threshold = Math.min(trackWidth / 2, labelNeed + 2 * inset);
    if (barWidth >= threshold) {
      textX = barX + inset;
      textWidth = barWidth - 2 * inset;
      textColor = contrastingText(style.primaryTextColor, barColor);
    } else {
      // Short bars retain their exact width; place labels beside the fill, not across its edge.
      placement = 'after-bar';
      textX = barX + barWidth + inset;
      textWidth = trackWidth - barWidth - 2 * inset;
      textColor = contrastingText(style.primaryTextColor, style.backgroundColor, style.trackColor,
        visibility.track ? style.trackOpacity / 100 : 0);
    }
  }
  const valueWidth = layout.arrangement === 'above'
    ? visibility.value ? hasLabel ? Math.min(textWidth * 0.45, valueNeed) : textWidth : 0
    : outsideValueWidth;
  const labelWidth = layout.arrangement === 'inline' ? inlineLabelWidth
    : layout.arrangement === 'inside' ? textWidth
      : hasLabel ? textWidth - (valueWidth ? valueWidth + gap : 0) : 0;
  const valueX = layout.arrangement === 'above' ? textX + textWidth - valueWidth : barX + trackWidth + gap;
  const labelVisible = visibility.name || (showIdentity && identity != null);

  return (
    <g {...dataAttributes} role="listitem" aria-label={`${rank}. ${name}: ${accessibleValueLabel}`}
      className="chart-row" data-row-id={id} data-label-placement={placement} transform={`translate(0 ${y})`}>
      <title>{name}: {accessibleValueLabel}</title>
      <g aria-hidden="true">
        {visibility.track && (
          <rect className="chart-track" x={barX} y={barY} width={trackWidth} height={barHeight} rx={radius}
            fill={style.trackColor} fillOpacity={style.trackOpacity / 100} />
        )}
        <rect className="chart-bar" x={barX} y={barY} width={barWidth} height={barHeight} rx={radius} fill={barColor} />
      </g>
      <g aria-hidden="true" visibility={labelsOccluded ? 'hidden' : undefined}>
        {visibility.rank && (
          <text className="chart-rank" x={x} y={labelY + (labelHeight + rankSize) / 2} fill={secondary}
            fontSize={rankSize} fontWeight={typography.rankWeight}>{String(rank).padStart(2, '0')}</text>
        )}
        {labelVisible && (
          <foreignObject className="chart-label" x={textX} y={labelY} width={labelWidth} height={labelHeight}>
            <div className="chart-label-line" style={{ justifyContent: layout.labelAlignment, color: textColor,
              gap: creative.identity.spacing }}>
              {showIdentity && identity != null && (
                <span className="chart-identity" style={{ width: identitySize, height: identitySize,
                  borderRadius: creative.identity.cornerRadius }}>{identity}</span>
              )}
              {visibility.name && (
                <span className="chart-label-text chart-country" style={{ fontSize: nameSize,
                  fontWeight: typography.nameWeight }}>{name}</span>
              )}
            </div>
          </foreignObject>
        )}
        {visibility.value && (
          <foreignObject className="chart-value-label" x={valueX} y={labelY} width={valueWidth} height={labelHeight}>
            <div className="chart-label-line" style={{ justifyContent: layout.valueAlignment, color: primary }}>
              <span className="chart-label-text chart-value" style={{ fontSize: valueSize,
                fontWeight: typography.valueWeight }}>{valueLabel}</span>
            </div>
          </foreignObject>
        )}
      </g>
    </g>
  );
}
