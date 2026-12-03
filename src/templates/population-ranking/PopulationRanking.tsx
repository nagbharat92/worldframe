import { useId, useMemo, type CSSProperties } from 'react';
import type { RankingCreative } from '../../components/ranking/creative';
import { RankingChart } from '../../components/ranking/RankingChart';
import { createRankingFrame, formatPeople, formatPopulation, populationScale } from '../../components/ranking/ranking';
import { contrastingText } from '../../components/ranking/rowLayout';
import type { PopulationDataset } from '../../datasets/population';
import { yearAt } from '../../timeline/timeline';
import { flagUrl } from './flags';
import './composition.css';

export const rankingTemplateVersion = 'population-ranking@0.3.0';

interface PopulationRankingProps {
  dataset: PopulationDataset;
  progress: number;
  creative: RankingCreative;
  title: string;
  attribution: readonly [string, string];
}

export function PopulationRanking({ dataset, progress, creative, title, attribution }: PopulationRankingProps) {
  const labelId = useId();
  const { layout, style } = creative;
  const year = yearAt(dataset.startYear, dataset.endYear, progress);
  const frame = createRankingFrame(dataset, year, layout.visibleRows);
  const scaleMax = useMemo(() => populationScale(dataset), [dataset]);
  const yearLabel = Math.floor(year);
  const status = Number.isInteger(year) ? 'Midyear estimate' : 'Between estimates';
  const left = layout.horizontalPadding;
  const right = 360 - left;
  const top = layout.verticalPadding;
  const bottom = 640 - top;
  const yearFontSize = 76 - Math.max(0, left - 38) * 0.85;
  const headerRuleY = top + 103;
  const columnHeaderY = headerRuleY + layout.sectionSpacing;
  const rowsY = columnHeaderY + 18;
  const footerRuleY = bottom - 17 - layout.sectionSpacing;
  const palette = {
    '--cp-surface': style.backgroundColor,
    '--cp-text': contrastingText(style.primaryTextColor, style.backgroundColor),
    '--cp-text-soft': contrastingText(style.secondaryTextColor, style.backgroundColor),
  } as CSSProperties;
  return (
    <svg className="ranking-composition" viewBox="0 0 360 640" role="group" aria-labelledby={labelId}
      focusable="false" data-arrangement={layout.arrangement} style={palette}>
      <title id={labelId}>{title}, {yearLabel}. {status}.</title>
      <text className="chart-kicker" x={left} y={top + 10}>Historical population</text>
      <text className="chart-year" x={left - 3} y={top + 84} data-year={yearLabel}
        style={{ fontSize: yearFontSize }}>{yearLabel}</text>
      <text className="chart-note" textAnchor="end" x={right} y={top + 79}>{status}</text>
      <line className="chart-rule" x1={left} x2={right} y1={headerRuleY} y2={headerRuleY} />
      <text className="chart-kicker" x={left} y={columnHeaderY}>Countries and areas</text>
      <text className="chart-kicker" x={right} y={columnHeaderY} textAnchor="end">People</text>
      <RankingChart frame={frame} creative={creative} scaleMax={scaleMax}
        bounds={{ x: left, y: rowsY, width: right - left, height: footerRuleY - rowsY }}
        label="Population ranking" emptyLabel="No estimates at this position"
        formatValue={formatPopulation} formatAccessibleValue={formatPeople}
        rowDataAttributes={row => ({ 'data-country': row.id })}
        renderIdentity={({ id }) => {
          const url = flagUrl(id);
          return url ? <img className="chart-flag" src={url} alt="" draggable={false} /> : null;
        }} />
      <line className="chart-rule" x1={left} x2={right} y1={footerRuleY} y2={footerRuleY} />
      <text className="chart-source" x={left} y={bottom - 17}>{attribution[0]}</text>
      <text className="chart-source chart-source-secondary" x={left} y={bottom}>{attribution[1]}</text>
    </svg>
  );
}
