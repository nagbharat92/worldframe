import { useMemo } from 'react';
import { Attribution } from '../../components/composition/Attribution';
import { Brand } from '../../components/composition/Brand';
import { CompositionStack } from '../../components/composition/CompositionStack';
import { Editorial } from '../../components/composition/Editorial';
import { Time } from '../../components/composition/Time';
import { resolveRankingCreative, type CompositionCreative } from '../../components/composition/creative';
import { RankingChart } from '../../components/ranking/RankingChart';
import { formatPeople, formatPopulation, populationScale } from '../../components/ranking/ranking';
import { prepareRankingMotion } from '../../components/ranking/rankingMotion';
import type { PopulationDataset } from '../../datasets/population';
import { rowStagger, sampleEpisode } from '../../motion/evaluate';
import { yearAt } from '../../timeline/timeline';
import { flagUrl } from './flags';
import './composition.css';

export const rankingTemplateVersion = 'population-ranking@0.5.0';
const rankingHeaderHeight = 42;

function WorldframeGlobe() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="7.5" fill="var(--composition-background)" stroke="currentColor" />
      <g fill="none" stroke="currentColor">
        <ellipse cx="8" cy="8" rx="3.1" ry="7" />
        <path d="M1 8h14" />
      </g>
    </svg>
  );
}

interface PopulationRankingProps {
  dataset: PopulationDataset;
  episodeSeconds: number;
  creative: CompositionCreative;
  title: string;
  subtitle: string;
  attribution: readonly string[];
  onLayoutWarning?: (message: string | null) => void;
}

export function PopulationRanking({
  dataset, episodeSeconds, creative, title, subtitle, attribution, onLayoutWarning,
}: PopulationRankingProps) {
  const { motion, source } = creative;
  const sample = sampleEpisode(motion.timing, episodeSeconds);
  const rankingCreative = resolveRankingCreative(creative);
  const { layout } = rankingCreative;
  const year = yearAt(dataset.startYear, dataset.endYear, sample.dataProgress);
  const { story, ending } = motion.timing;
  const { evaluate, idsAtStart, idsAtEnd } = useMemo(() => {
    const { evaluate } = prepareRankingMotion(dataset, layout.visibleRows, motion.ranking, story, story + ending);
    return {
      evaluate,
      idsAtStart: evaluate(0).rows.map(({ id }) => id),
      idsAtEnd: evaluate(story).rows.map(({ id }) => id),
    };
  }, [dataset, layout.visibleRows, motion.ranking, story, ending]);
  // The evaluator clamps data at the last observation but lets pending row transitions finish in the ending.
  const rankingSeconds = sample.dataSeconds + (sample.phase === 'ending' ? sample.phaseSeconds : 0);
  const frame = useMemo(() => evaluate(rankingSeconds), [evaluate, rankingSeconds]);
  const scaleMax = useMemo(() => populationScale(dataset), [dataset]);
  const yearLabel = Math.floor(year);
  const status = Number.isInteger(year) ? 'Midyear estimate'
    : motion.ranking.sampling === 'step' ? 'Observation held' : 'Between estimates';
  const hasEditorial = (creative.editorial.showTitle && title) || (creative.editorial.showSubtitle && subtitle);
  const hasBrand = creative.brand.treatment !== 'text' || creative.brand.name;
  // Keep a useful per-lane budget without changing V0.3's local row-fit policy.
  const minimumRankingHeight = rankingHeaderHeight + 16
    + layout.visibleRows * (layout.arrangement === 'above' ? 20 : 18);

  return (
    <CompositionStack className="ranking-composition" role="group" aria-label="Population ranking"
      data-arrangement={layout.arrangement} data-phase={sample.phase} stack={creative.stack} tokens={creative.tokens}
      motion={motion} sample={sample}
      sourceSeparator={source.separator ? { thickness: source.separatorThickness, color: source.separatorColor } : undefined}
      minimumRankingHeight={minimumRankingHeight} onLayoutWarning={onLayoutWarning}
      blocks={{
        brand: hasBrand ? <Brand settings={creative.brand} icon={<WorldframeGlobe />} /> : null,
        editorial: hasEditorial ? <Editorial settings={creative.editorial} title={title} subtitle={subtitle} /> : null,
        time: <Time settings={creative.time} year={yearLabel} status={status} progress={sample.seconds / sample.total}
          startYear={dataset.startYear} endYear={dataset.endYear} />,
        source: <Attribution settings={{ ...source, separator: false }} lines={attribution}
          backgroundColor={creative.tokens.backgroundColor} />,
      }}
      renderRanking={({ width, height }) => (
        <svg className="composition-ranking-chart" viewBox={`0 0 ${width} ${height}`} focusable="false"
          preserveAspectRatio="none">
          <line className="chart-rule" x2={width} y1={0.5} y2={0.5} />
          <text className="chart-kicker" y={25}>Countries and areas</text>
          <text className="chart-kicker" x={width} y={25} textAnchor="end">People</text>
          <RankingChart frame={frame} creative={rankingCreative} scaleMax={scaleMax}
            bounds={{ x: 0, y: rankingHeaderHeight, width, height: height - rankingHeaderHeight }}
            label="Population ranking" emptyLabel="No estimates at this position"
            formatValue={formatPopulation} formatAccessibleValue={formatPeople}
            rowDataAttributes={row => ({ 'data-country': row.id })}
            rowPresentation={id => ({ opacity: rowStagger(motion.stagger, sample, motion.timing, idsAtStart, idsAtEnd, id) })}
            renderIdentity={({ id }) => {
              const url = flagUrl(id);
              return url ? <img className="chart-flag" src={url} alt="" draggable={false} /> : null;
            }} />
        </svg>
      )} />
  );
}
