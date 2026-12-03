import type { ReactNode } from 'react';
import { entityColor, type RankingCreative } from './creative';
import { RankingRow, type RowDataAttributes } from './RankingRow';
import { occludedLabels, rowGeometry } from './rowLayout';

interface RankingDatum {
  id: string;
  rank: number;
  lane: number;
  name: string;
  value: number;
}

interface RankingChartProps {
  frame: { rows: readonly RankingDatum[] };
  creative: RankingCreative;
  scaleMax: number;
  bounds: { x: number; y: number; width: number; height: number };
  label: string;
  emptyLabel: string;
  formatValue: (value: number) => string;
  formatAccessibleValue: (value: number) => string;
  renderIdentity?: (row: RankingDatum) => ReactNode;
  rowDataAttributes?: (row: RankingDatum) => RowDataAttributes;
}

export function RankingChart({
  frame, creative, scaleMax, bounds, label, emptyLabel, formatValue, formatAccessibleValue, renderIdentity, rowDataAttributes,
}: RankingChartProps) {
  const geometry = rowGeometry(creative, bounds.x, bounds.width, bounds.height);
  const covered = occludedLabels(frame.rows.map(row => row.lane), geometry, creative.layout.arrangement);
  return (
    <g role="list" aria-label={label}>
      {frame.rows.map((row, index) => (
        <RankingRow key={row.id} id={row.id} rank={row.rank} name={row.name} valueLabel={formatValue(row.value)}
          accessibleValueLabel={formatAccessibleValue(row.value)} y={bounds.y + row.lane * geometry.pitch}
          barWidth={scaleMax ? geometry.trackWidth * row.value / scaleMax : 0}
          barColor={creative.style.barColorMode === 'entity' ? entityColor(row.id) : creative.style.barColor}
          identity={geometry.showIdentity ? renderIdentity?.(row) : undefined}
          labelsOccluded={covered[index]}
          dataAttributes={rowDataAttributes?.(row)} creative={creative} geometry={geometry} />
      ))}
      {!frame.rows.length && <text className="chart-empty" x={bounds.x} y={bounds.y + 12}>{emptyLabel}</text>}
    </g>
  );
}
