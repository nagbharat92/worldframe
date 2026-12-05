import type { ReactNode } from 'react';
import { entityColor, type RankingCreative } from './creative';
import type { RankingIdentity, RankingMotionFrame, RankingMotionRow } from './rankingMotion';
import { RankingExitRow, RankingRow, type RowDataAttributes } from './RankingRow';
import { occludedLabels, rowGeometry, type RowLabelLeading } from './rowLayout';

interface RankingChartProps {
  frame: RankingMotionFrame;
  creative: RankingCreative;
  scaleMax: number;
  bounds: { x: number; y: number; width: number; height: number };
  label: string;
  emptyLabel: string;
  formatValue: (value: number) => string;
  formatAccessibleValue: (value: number) => string;
  renderIdentity?: (row: RankingIdentity) => ReactNode;
  rowDataAttributes?: (row: RankingMotionRow) => RowDataAttributes;
  rowPresentation?: (id: string) => { opacity: number; offsetX?: number };
  authoredLabels?: { valueColor: string };
  labelLeading?: RowLabelLeading;
  adaptive?: boolean;
}

export function RankingChart({
  frame, creative, scaleMax, bounds, label, emptyLabel, formatValue, formatAccessibleValue, renderIdentity,
  rowDataAttributes, rowPresentation, authoredLabels, labelLeading, adaptive,
}: RankingChartProps) {
  const geometry = rowGeometry(creative, bounds.x, bounds.width, bounds.height, labelLeading, adaptive);
  const rows = frame.rows.map(row => {
    const additional = rowPresentation?.(row.id);
    return {
      row,
      opacity: (row.opacity ?? 1) * (additional?.opacity ?? 1),
      offsetX: (row.offsetX ?? 0) + (additional?.offsetX ?? 0),
    };
  });
  const visible = rows.filter(({ opacity }) => opacity > 0);
  const covered = occludedLabels(visible.map(({ row }) => row.lane), geometry, creative.layout.arrangement);
  const hidden = new Set(visible.filter((_, index) => covered[index]).map(({ row }) => row.id));
  return (
    <g role="list" aria-label={label}>
      {frame.exits?.map(exit => (
        <RankingExitRow key={`exit:${exit.id}`} id={exit.id} name={exit.name}
          y={bounds.y + exit.lane * geometry.pitch} opacity={exit.opacity} offsetX={exit.offsetX}
          identity={geometry.showIdentity ? renderIdentity?.(exit) : undefined}
          creative={creative} geometry={geometry} authoredLabels={authoredLabels} />
      ))}
      {rows.map(({ row, opacity, offsetX }) => (
        <RankingRow key={row.id} id={row.id} rank={row.rank} name={row.name} valueLabel={formatValue(row.value)}
          accessibleValueLabel={formatAccessibleValue(row.value)} y={bounds.y + row.lane * geometry.pitch}
          barWidth={scaleMax ? geometry.trackWidth * row.value / scaleMax : 0}
          barColor={creative.style.barColorMode === 'entity' ? entityColor(row.id) : creative.style.barColor}
          identity={geometry.showIdentity ? renderIdentity?.(row) : undefined}
          labelsOccluded={!adaptive && hidden.has(row.id)} hideRank={frame.hideRanks} opacity={opacity} offsetX={offsetX}
          adaptive={adaptive}
          inTransit={Math.abs(row.lane - (row.rank - 1)) > 1e-6}
          dataAttributes={{ ...rowDataAttributes?.(row), ...(adaptive ? {
            'data-bar-fraction': String(scaleMax ? row.value / scaleMax : 0),
            'data-bar-scale-width': String(geometry.trackWidth),
          } : {}) }} creative={creative} geometry={geometry}
          authoredLabels={authoredLabels} />
      ))}
      {!frame.rows.length && <text className="chart-empty" x={bounds.x} y={bounds.y + 12}>{emptyLabel}</text>}
    </g>
  );
}
