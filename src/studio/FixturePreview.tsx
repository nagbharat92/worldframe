import type { CompositionCreative } from '../components/composition/creative';
import { populationSource, type PopulationDataset } from '../datasets/population';
import { populationEpisode } from '../episodes/population-history';
import { PopulationRanking } from '../templates/population-ranking/PopulationRanking';

export function representativeTime(creative: CompositionCreative) {
  const { intro, story } = creative.motion.timing;
  return intro + story / 2;
}

export function FixturePreview({ creative, dataset, at = representativeTime(creative), onLayoutWarning }: {
  creative: CompositionCreative;
  dataset: PopulationDataset;
  at?: number;
  onLayoutWarning?: (message: string | null) => void;
}) {
  return <PopulationRanking dataset={dataset} creative={creative} episodeSeconds={at}
    title={populationEpisode.content.title} subtitle={populationEpisode.content.subtitle}
    attribution={populationSource.attribution} onLayoutWarning={onLayoutWarning} />;
}
