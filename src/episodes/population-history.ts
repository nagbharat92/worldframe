import { populationSource } from '../datasets/population';
import { rankingTemplateVersion } from '../templates/population-ranking/PopulationRanking';

export const populationEpisode = {
  id: 'population-history',
  content: { title: 'Historical population', subtitle: '' },
  template: rankingTemplateVersion,
  dataset: populationSource.id,
  duration: { initial: 24, min: 6, max: 90, step: 1 },
} as const;
