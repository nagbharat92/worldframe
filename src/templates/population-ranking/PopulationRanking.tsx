import { useId, useMemo } from 'react';
import { RankingChart } from '../../components/ranking/RankingChart';
import { createRankingFrame, populationScale } from '../../components/ranking/ranking';
import type { PopulationDataset } from '../../datasets/population';
import { yearAt } from '../../timeline/timeline';
import './composition.css';

export const rankingTemplateVersion = 'population-ranking@0.1.0';

interface PopulationRankingProps {
  dataset: PopulationDataset;
  progress: number;
  visibleCount: number;
  title: string;
  attribution: readonly [string, string];
}

export function PopulationRanking({ dataset, progress, visibleCount, title, attribution }: PopulationRankingProps) {
  const labelId = useId();
  const year = yearAt(dataset.startYear, dataset.endYear, progress);
  const frame = createRankingFrame(dataset, year, visibleCount);
  const scaleMax = useMemo(() => populationScale(dataset), [dataset]);
  const yearLabel = Math.floor(year);
  const status = Number.isInteger(year) ? 'Midyear estimate' : 'Between estimates';
  return (
    <svg className="ranking-composition" viewBox="0 0 360 640" role="group" aria-labelledby={labelId}
      focusable="false">
      <title id={labelId}>{title}, {yearLabel}. {status}.</title>
      <text className="chart-kicker" x="30" y="38">Historical population</text>
      <text className="chart-year" x="27" y="112" data-year={yearLabel}>{yearLabel}</text>
      <text className="chart-note" textAnchor="end" x="330" y="107">{status}</text>
      <line className="chart-rule" x1="30" x2="330" y1="131" y2="131" />
      <text className="chart-kicker" x="30" y="155">Countries and areas</text>
      <text className="chart-kicker" x="330" y="155" textAnchor="end">People</text>
      <RankingChart frame={frame} visibleCount={visibleCount} scaleMax={scaleMax} />
      <line className="chart-rule" x1="30" x2="330" y1="571" y2="571" />
      <text className="chart-source" x="30" y="595">{attribution[0]}</text>
      <text className="chart-source chart-source-secondary" x="30" y="612">{attribution[1]}</text>
    </svg>
  );
}
