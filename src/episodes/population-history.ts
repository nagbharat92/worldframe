import { populationSource } from '../datasets/population';
import { rankingTemplateVersion } from '../templates/population-ranking/PopulationRanking';

export const populationEpisode = {
  id: 'population-history',
  title: 'Population by country',
  template: rankingTemplateVersion,
  dataset: populationSource.id,
  attribution: ['UN World Population Prospects 2024', 'Processed by Our World in Data'] as const,
  visibleCount: { initial: 8, min: 3, max: 12 },
  duration: { initial: 24, min: 6, max: 90, step: 1 },
} as const;
