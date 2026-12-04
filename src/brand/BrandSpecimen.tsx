import { useState } from 'react';
import { defaultCompositionCreative, type CompositionCreative } from '../components/composition/creative';
import { populationSource, type PopulationDataset } from '../datasets/population';
import { PopulationRanking } from '../templates/population-ranking/PopulationRanking';
import type { Form, Palette, Treatment, Typography } from './assets';
import { brandTypeStyle, TextTreatment } from './TextTreatment';
import './specimen.css';

export interface BrandSpecimenProps {
  palette: Palette;
  typography: Typography;
  treatment: Treatment;
  form: Form;
  dataset: PopulationDataset;
  title: string;
  subtitle: string;
  mode?: 'cover' | 'form';
  insideBars?: boolean;
}

const base = defaultCompositionCreative;
const coverCreative: CompositionCreative = {
  ...base,
  motion: { ...base.motion, ranking: { ...base.motion.ranking, position: 'instant' } },
  stack: {
    ...base.stack,
    horizontalPadding: 24,
    verticalPadding: 14,
    spacing: 5,
    components: { ...base.stack.components, brand: { ...base.stack.components.brand, visible: true } },
  },
  brand: { ...base.brand, iconSize: 15 },
  time: { ...base.time, progress: true, yearLabels: true, spacing: 2 },
  source: { ...base.source, lineSpacing: 2 },
  ranking: {
    ...base.ranking,
    layout: { ...base.ranking.layout, visibleRows: 6, barHeight: 8, rowSpacing: 5 },
  },
};
const { intro, story } = coverCreative.motion.timing;
const midpoint = intro + story / 2;

function FormSpecimen({ palette, typography, form, title, subtitle }: Pick<BrandSpecimenProps,
  'palette' | 'typography' | 'form' | 'title' | 'subtitle'>) {
  const { radius, proportion, strokeWidth, stroke, fill, padding, spacing } = form;
  const edge = palette[stroke];
  const material = palette[fill];
  const shapeWidth = 94 * proportion;
  const chartWidth = Math.min(256, shapeWidth * 1.2 + 20);
  const cardY = 37 + spacing / 2;
  const left = strokeWidth / 2;
  const mainX = Math.max(left, (312 - shapeWidth - 68 - spacing) / 2);
  const endX = mainX + shapeWidth + spacing;
  const columnWidth = 12 * proportion;
  const columnGap = 3 + spacing * 0.18;
  const circleRadius = 6 + proportion * 4;

  return (
    <svg className="brand-form-specimen" viewBox="0 0 360 640" focusable="false" role="group"
      aria-label="Worldframe form specimen" style={{ background: palette.background, color: palette.foreground }}>
      <foreignObject x={24} y={24} width={312} height={592}>
        <div className="brand-form-flow">
          <div className="brand-form-signature" style={brandTypeStyle(typography.signature, palette)}>Worldframe</div>
          <header className="brand-form-header">
            <p style={brandTypeStyle(typography.section, palette)}>Form study</p>
            <h2 style={brandTypeStyle(typography.display, palette)}>{title}</h2>
            <p style={brandTypeStyle(typography.supporting, palette)}>{subtitle}</p>
          </header>
          <svg className="brand-form-shapes" viewBox="0 0 312 278" role="img"
            aria-label="Rounded panel, pill, offset tiles, horizontal bars, vertical bars and circles">
            <rect x={left} y={left} width={312 - strokeWidth} height={35 - strokeWidth}
              rx={Math.min(radius, 17.5)} fill={palette.subtleSurface} stroke={edge} strokeWidth={strokeWidth} />
            <rect x={left + padding} y={left + padding * .3} width={Math.min(shapeWidth, 312 - strokeWidth - 2 * padding)}
              height={Math.max(3, 35 - strokeWidth - padding * .6)} rx={radius} fill={material} />
            <rect x={mainX} y={cardY} width={shapeWidth} height={112} rx={radius}
              fill={material} stroke={edge} strokeWidth={strokeWidth} />
            <rect x={mainX + padding} y={cardY + padding} width={Math.max(0, shapeWidth - 2 * padding)}
              height={112 - 2 * padding} rx={Math.max(0, radius - padding)} fill={palette.highlight} />
            <rect x={endX + 8} y={cardY + 16} width={58} height={68} rx={radius}
              fill={palette.secondaryAccent} stroke={edge} strokeWidth={strokeWidth} />
            <rect x={endX} y={cardY + 36} width={58} height={68} rx={radius}
              fill={palette.primaryAccent} stroke={edge} strokeWidth={strokeWidth} />
            {[1, .73, .42].map((fraction, index) => (
              <rect key={fraction} x={left + padding} y={154 + spacing / 2 + index * (16 + spacing / 2)}
                width={Math.min(chartWidth, 162 - strokeWidth - padding) * fraction} height={14}
                rx={Math.min(radius, 7)} fill={material} stroke={edge} strokeWidth={strokeWidth} />
            ))}
            <g data-form-study="vertical-bars" fill={material} stroke={edge} strokeWidth={strokeWidth}>
              {[.49, .72, 1].map((fraction, index) => {
                const height = (54 + proportion * 12) * fraction;
                return <rect key={fraction} x={174 + index * (columnWidth + columnGap)} y={262 - height}
                  width={columnWidth} height={height} rx={Math.min(radius, columnWidth / 2)} />;
              })}
            </g>
            <g data-form-study="circles" stroke={edge} strokeWidth={strokeWidth}>
              <circle cx={290} cy={198 - spacing / 4} r={circleRadius} fill={material} />
              <circle cx={290} cy={236 + spacing / 4} r={circleRadius * 0.78} fill={palette.primaryAccent} />
            </g>
          </svg>
          <footer className="brand-form-source" style={{ ...brandTypeStyle(typography.attribution, palette),
            borderBlockStart: `1px solid ${palette.divider}` }}>Worldframe · Form specimen</footer>
        </div>
      </foreignObject>
    </svg>
  );
}

export function BrandSpecimen({ palette, typography, treatment, form, dataset, title, subtitle,
  mode = 'cover', insideBars = false }: BrandSpecimenProps) {
  const [layoutWarning, setLayoutWarning] = useState<string | null>(null);
  const creative = {
    ...coverCreative,
    ranking: {
      ...coverCreative.ranking,
      layout: { ...coverCreative.ranking.layout, arrangement: insideBars ? 'inside' as const : 'above' as const },
      style: { ...coverCreative.ranking.style, barCornerRadius: form.radius / 8 },
    },
  };
  const accentShape = { height: 12, borderRadius: form.radius / 10 };
  return (
    <div className="brand-specimen" data-mode={mode}>
      {mode === 'form'
        ? <FormSpecimen palette={palette} typography={typography} form={form} title={title} subtitle={subtitle} />
        : <PopulationRanking dataset={dataset} episodeSeconds={midpoint} creative={creative}
          title={title} subtitle={subtitle} attribution={populationSource.attribution}
          brandTypography={typography} brandPalette={palette} onLayoutWarning={setLayoutWarning} fitSpecimenRows
          editorialSlot={
            <header className="brand-specimen-editorial">
              <div className="brand-specimen-accent" aria-hidden="true" style={{ gap: form.spacing / 2, paddingInline: form.padding / 4 }}>
                <span style={{ ...accentShape, width: 26 * form.proportion,
                  background: palette[form.fill], border: `${form.strokeWidth / 4}px solid ${palette[form.stroke]}` }} />
                <span style={{ ...accentShape, background: palette.secondaryAccent }} />
              </div>
              <TextTreatment text={title} type={typography.display} palette={palette} treatment={treatment} />
              {subtitle && <p className="brand-specimen-subtitle" style={brandTypeStyle(typography.supporting, palette)}>
                {subtitle}
              </p>}
            </header>
          } />}
      {mode === 'cover' && layoutWarning && <p className="brand-specimen-warning" role="note">
        This cover does not fit. Shorten the headline or supporting text, reduce the type size, or reduce treatment padding.
      </p>}
    </div>
  );
}
