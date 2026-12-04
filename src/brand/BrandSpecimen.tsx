import { useState } from 'react';
import { defaultCompositionCreative, type CompositionCreative } from '../components/composition/creative';
import { creativeRanges } from '../components/ranking/creative';
import { populationSource, type PopulationDataset } from '../datasets/population';
import { PopulationRanking } from '../templates/population-ranking/PopulationRanking';
import type { Form, Palette, Treatment, Typography } from './assets';
import { brandTypeStyle, TextTreatment } from './TextTreatment';
import './specimen.css';

export interface BrandSpecimenProps {
  palette: Palette;
  typography: Typography;
  treatment: Treatment;
  form?: Form;
  dataset: PopulationDataset;
  title: string;
  subtitle: string;
  insideBars?: boolean;
  rowCount?: number;
}

const base = defaultCompositionCreative;
const coverCreative: CompositionCreative = {
  ...base,
  motion: { ...base.motion, ranking: { ...base.motion.ranking, position: 'instant' } },
  stack: {
    ...base.stack,
    order: ['brand', 'editorial', 'ranking', 'time', 'source'],
    horizontalPadding: 26,
    verticalPadding: 24,
    spacing: 12,
    components: {
      ...base.stack.components,
      brand: { ...base.stack.components.brand, visible: true },
      ranking: { ...base.stack.components.ranking, spacingBefore: 20 },
      source: { ...base.stack.components.source, spacingBefore: 8 },
    },
  },
  brand: { ...base.brand, iconSize: 15, spacing: 6 },
  source: { ...base.source, separator: false, lineSpacing: 1 },
  ranking: {
    ...base.ranking,
    visibility: { ...base.ranking.visibility, rank: false },
  },
};
const { intro, story } = coverCreative.motion.timing;
const midpoint = intro + story / 2;
const defaultRowCount = 5;

export function BrandSpecimen({ palette, typography, treatment, form, dataset, title, subtitle,
  insideBars = false, rowCount = defaultRowCount }: BrandSpecimenProps) {
  const [layoutWarning, setLayoutWarning] = useState<string | null>(null);
  const visibleRows = Number.isFinite(rowCount)
    ? Math.max(1, Math.min(creativeRanges.layout.visibleRows.max, Math.round(rowCount)))
    : defaultRowCount;
  const density = Math.max(0, visibleRows - defaultRowCount);
  const barHeight = insideBars ? Math.max(20, 30 - density * 2) : Math.max(8, 20 - density * 2);
  const creative: CompositionCreative = {
    ...coverCreative,
    stack: density >= 5 ? { ...coverCreative.stack, verticalPadding: 18 } : coverCreative.stack,
    ranking: {
      ...coverCreative.ranking,
      layout: { ...coverCreative.ranking.layout, visibleRows, arrangement: insideBars ? 'inside' : 'above',
        barHeight, rowSpacing: Math.max(4, 13 - density * 1.5), internalSpacing: density >= 4 ? 5 : 7 },
      style: { ...coverCreative.ranking.style, barCornerRadius: Math.min(barHeight / 2, (form?.radius ?? 14) * 0.85) },
    },
  };
  return (
    <div className="brand-specimen">
      <PopulationRanking dataset={dataset} episodeSeconds={midpoint} creative={creative}
        title={title} subtitle={subtitle} attribution={populationSource.attribution}
        brandTypography={typography} brandPalette={palette} onLayoutWarning={setLayoutWarning} specimenCover
        editorialSlot={title || subtitle ? (
          <header className="brand-specimen-editorial">
            {title && <TextTreatment text={title} type={typography.display} palette={palette} treatment={treatment} />}
            {subtitle && <p className="brand-specimen-subtitle" style={brandTypeStyle(typography.supporting, palette)}>
              {subtitle}
            </p>}
          </header>
        ) : null} />
      {layoutWarning && <p className="brand-specimen-warning" role="note">
        This cover does not fit. Try a shorter headline or supporting text, smaller type, or fewer rows.
      </p>}
    </div>
  );
}
