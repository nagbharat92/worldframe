import { useMemo, type CSSProperties, type ReactNode } from 'react';
import type { Palette, Treatment, Typography } from '../../brand/assets';
import { brandTypeStyle, brandTypeVariables, TextTreatment } from '../../brand/TextTreatment';
import { Attribution } from '../../components/composition/Attribution';
import { Brand } from '../../components/composition/Brand';
import { CompositionStack } from '../../components/composition/CompositionStack';
import { Editorial } from '../../components/composition/Editorial';
import { layoutRole } from '../../components/composition/layoutContract';
import { componentLayout, readableSize, type AdaptiveLayout } from '../../components/composition/adaptiveLayout';
import { Time } from '../../components/composition/Time';
import { defaultCompositionCreative, resolveRankingCreative, type CompositionCreative } from '../../components/composition/creative';
import { RankingChart } from '../../components/ranking/RankingChart';
import { formatPeople, formatPopulation, populationScale } from '../../components/ranking/ranking';
import { prepareRankingMotion } from '../../components/ranking/rankingMotion';
import { rowGeometry } from '../../components/ranking/rowLayout';
import { populationSource, type PopulationDataset } from '../../datasets/population';
import { rowStagger, sampleEpisode } from '../../motion/evaluate';
import { yearAt } from '../../timeline/timeline';
import { flagUrl } from './flags';
import './composition.css';
import '../../brand/fonts.css';
import '../../brand/specimen.css';

export const rankingTemplateVersion = 'population-ranking@0.5.0';
const rankingHeaderHeight = 42;

function previewTypography(type: Typography, creative: CompositionCreative, baseline: CompositionCreative): Typography {
  // Creative stores all values, so differences from its starting preset signal local overrides.
  const preferLocal = <T,>(local: T, previousDefault: T, brand: T) => local === previousDefault ? brand : local;
  const { editorial, brand, time, source, stack, ranking } = creative;
  const typeface = (role: 'display' | 'supporting') => ({
    ...type[role],
    size: preferLocal(editorial.fontSize, baseline.editorial.fontSize, type[role].size),
    weight: preferLocal(editorial.fontWeight, baseline.editorial.fontWeight, type[role].weight),
    lineHeight: preferLocal(editorial.lineHeight / 100, baseline.editorial.lineHeight / 100, type[role].lineHeight),
    letterSpacing: preferLocal(editorial.letterSpacing, baseline.editorial.letterSpacing, type[role].letterSpacing),
    alignment: preferLocal(editorial.textAlign, baseline.editorial.textAlign, type[role].alignment),
  });
  return {
    ...type,
    display: typeface('display'),
    supporting: typeface('supporting'),
    entity: {
      ...type.entity,
      size: preferLocal(ranking.typography.nameSize, baseline.ranking.typography.nameSize, type.entity.size),
      weight: preferLocal(ranking.typography.nameWeight, baseline.ranking.typography.nameWeight, type.entity.weight),
      alignment: preferLocal(ranking.layout.labelAlignment, baseline.ranking.layout.labelAlignment, type.entity.alignment),
    },
    value: {
      ...type.value,
      size: preferLocal(ranking.typography.valueSize, baseline.ranking.typography.valueSize, type.value.size),
      weight: preferLocal(ranking.typography.valueWeight, baseline.ranking.typography.valueWeight, type.value.weight),
      alignment: preferLocal(ranking.layout.valueAlignment, baseline.ranking.layout.valueAlignment, type.value.alignment),
    },
    signature: { ...type.signature,
      size: preferLocal(brand.fontSize, baseline.brand.fontSize, type.signature.size),
      weight: preferLocal(brand.fontWeight, baseline.brand.fontWeight, type.signature.weight),
      alignment: preferLocal(stack.components.brand.alignment, baseline.stack.components.brand.alignment, type.signature.alignment),
    },
    time: { ...type.time,
      size: preferLocal(time.fontSize, baseline.time.fontSize, type.time.size),
      weight: preferLocal(time.fontWeight, baseline.time.fontWeight, type.time.weight),
      alignment: preferLocal(stack.components.time.alignment, baseline.stack.components.time.alignment, type.time.alignment),
    },
    attribution: { ...type.attribution,
      size: preferLocal(source.fontSize, baseline.source.fontSize, type.attribution.size),
      weight: preferLocal(source.fontWeight, baseline.source.fontWeight, type.attribution.weight),
      alignment: preferLocal(stack.components.source.alignment, baseline.stack.components.source.alignment, type.attribution.alignment),
    },
  };
}

export function WorldframeGlobe() {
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

export type RankingSourceOnArt = 'tag' | 'none' | 'full';

interface PopulationRankingProps {
  dataset: PopulationDataset;
  episodeSeconds: number;
  creative: CompositionCreative;
  title: string;
  subtitle: string;
  attribution: readonly string[];
  onLayoutWarning?: (message: string | null) => void;
  brandTypography?: Typography;
  brandTreatment?: Treatment;
  brandPalette?: Palette;
  brandPreviewBaseline?: CompositionCreative;
  editorialSlot?: ReactNode;
  fitSpecimenRows?: boolean;
  specimenCover?: boolean;
  sourceOnArt?: RankingSourceOnArt;
  adaptive?: AdaptiveLayout;
}

export function PopulationRanking({
  dataset, episodeSeconds, creative, title, subtitle, attribution, onLayoutWarning,
  brandTypography, brandPalette, brandTreatment, brandPreviewBaseline = defaultCompositionCreative, adaptive,
  editorialSlot, fitSpecimenRows = false, specimenCover = false, sourceOnArt = specimenCover ? 'tag' : 'full',
}: PopulationRankingProps) {
  const { motion, source } = creative;
  const { brand, time } = creative;
  const palette = brandPalette;
  const scaled = (size: number, min: number) => adaptive ? readableSize(size, min, adaptive.density) : size;
  const compact = Boolean(adaptive && adaptive.density !== 'authored');
  const inheritedType = useMemo(() => brandTypography && previewTypography(brandTypography, creative, brandPreviewBaseline),
    [brandTypography, creative, brandPreviewBaseline]);
  const type = useMemo(() => inheritedType && adaptive ? {
    ...inheritedType,
    display: { ...inheritedType.display, size: scaled(inheritedType.display.size, componentLayout.editorial.minimumType) },
    supporting: { ...inheritedType.supporting, size: scaled(inheritedType.supporting.size, 12) },
    entity: { ...inheritedType.entity, size: scaled(inheritedType.entity.size, componentLayout.ranking.minimumType) },
    value: { ...inheritedType.value, size: scaled(inheritedType.value.size, componentLayout.ranking.minimumType) },
    time: { ...inheritedType.time, size: scaled(inheritedType.time.size, componentLayout.time.minimumType) },
    signature: { ...inheritedType.signature, size: scaled(inheritedType.signature.size, componentLayout.brand.minimumType) },
    attribution: { ...inheritedType.attribution, size: scaled(inheritedType.attribution.size, componentLayout.source.minimumType) },
  } : inheritedType, [inheritedType, adaptive]);
  const color = (role: keyof Typography, fallback: keyof Palette) => palette?.[type?.[role].color ?? fallback];
  const tokens = palette ? { ...creative.tokens, backgroundColor: palette.background, primaryTextColor: palette.foreground,
    secondaryTextColor: palette.secondaryForeground, accentColor: palette.primaryAccent } : creative.tokens;
  const sample = sampleEpisode(motion.timing, episodeSeconds);
  const rankingCreative = resolveRankingCreative(palette ? { ...creative, tokens } : creative);
  const { ranking } = creative;
  if (palette) {
    rankingCreative.style = { ...rankingCreative.style,
      primaryTextColor: ranking.style.primaryTextColor ?? color('entity', 'foreground')!,
      secondaryTextColor: ranking.style.secondaryTextColor ?? color('supporting', 'secondaryForeground')!,
      barColor: ranking.style.barColor ?? palette.dataFill, trackColor: ranking.style.trackColor ?? palette.dataTrack,
    };
  }
  if (type) {
    rankingCreative.layout = { ...rankingCreative.layout,
      labelAlignment: type.entity.alignment, valueAlignment: type.value.alignment,
    };
    rankingCreative.typography = { ...rankingCreative.typography,
      nameSize: type.entity.size, nameWeight: type.entity.weight, valueSize: type.value.size, valueWeight: type.value.weight,
    };
  }
  if (adaptive) {
    rankingCreative.layout = { ...rankingCreative.layout,
      rowSpacing: Math.min(rankingCreative.layout.rowSpacing, compact ? 3 : 8),
      barHeight: Math.min(rankingCreative.layout.barHeight, adaptive.density === 'readable' ? 6 : compact ? 9 : 16),
      internalSpacing: Math.min(rankingCreative.layout.internalSpacing, compact ? 5 : 7),
    };
    if (!type) rankingCreative.typography = { ...rankingCreative.typography,
      nameSize: scaled(rankingCreative.typography.nameSize, componentLayout.ranking.minimumType),
      valueSize: scaled(rankingCreative.typography.valueSize, componentLayout.ranking.minimumType),
      rankSize: scaled(rankingCreative.typography.rankSize, 10),
    };
  }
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
  const timeStatus = specimenCover && status === 'Between estimates'
    ? `Interpolated between ${yearLabel} and ${yearLabel + 1} midyear estimates.` : status;
  const hasEditorial = (creative.editorial.showTitle && title) || (creative.editorial.showSubtitle && subtitle);
  const hasBrand = creative.brand.treatment !== 'text' || creative.brand.name;
  // Keep a useful per-lane budget without changing V0.3's local row-fit policy.
  const sectionWidth = type ? Math.min(type.section.width, 360 - 2 * creative.stack.horizontalPadding - 48) : 0;
  const sectionLines = type?.section.wrap && sectionWidth < type.section.size * 9 ? 2 : 1;
  const headerHeight = specimenCover ? 0 : type ? Math.max(rankingHeaderHeight,
    Math.min(100, Math.ceil(type.section.size * type.section.lineHeight * sectionLines) + 10))
    : rankingHeaderHeight;
  const rowBudget = specimenCover ? Math.max(23, 40 - 3 * Math.max(0, layout.visibleRows - 5))
    : layout.arrangement === 'above' ? 20 : 18;
  // Only static brand specimens may trade rows for headline space; template previews retain the authored count.
  const minRows = !specimenCover && fitSpecimenRows && motion.ranking.position === 'instant'
    ? Math.min(3, layout.visibleRows) : layout.visibleRows;
  const labelLeading = type && {
    name: type.entity.lineHeight * (!adaptive && type.entity.wrap ? 2 : 1),
    value: type.value.lineHeight * (!adaptive && type.value.wrap ? 2 : 1),
  };
  const minimumRankingHeight = adaptive ? headerHeight + 8 + layout.visibleRows *
    (rowGeometry(rankingCreative, 0, adaptive.area.width, 500, labelLeading, true).naturalHeight + layout.rowSpacing)
    : headerHeight + 16 + minRows * rowBudget;
  const previewStyle = type || palette ? {
    ...(type ? brandTypeVariables(type) : {}),
    '--brand-display-color': creative.editorial.color ?? color('display', 'foreground'),
    '--brand-section-color': color('section', 'secondaryForeground'),
    '--brand-supporting-color': color('supporting', 'secondaryForeground'),
    '--brand-attribution-color': source.color ?? color('attribution', 'secondaryForeground'),
  } as CSSProperties : undefined;
  const brandSettings = type || palette || adaptive ? { ...brand, fontSize: type?.signature.size ?? scaled(brand.fontSize, componentLayout.brand.minimumType),
    fontWeight: type?.signature.weight ?? brand.fontWeight, color: brand.color ?? color('signature', 'foreground') ?? null,
  } : brand;
  const timeSettings = type || palette || adaptive ? { ...time, fontSize: type?.time.size ?? scaled(time.fontSize, componentLayout.time.minimumType),
    fontWeight: type?.time.weight ?? time.fontWeight, color: time.color ?? color('time', 'foreground') ?? null,
  } : time;
  const editorialSettings = { ...creative.editorial,
    fontSize: scaled(creative.editorial.fontSize, componentLayout.editorial.minimumType),
    spacing: compact ? Math.min(creative.editorial.spacing, 4) : creative.editorial.spacing,
    color: palette ? null : creative.editorial.color,
  };
  const sourceSettings = { ...source, separator: false, color: palette ? null : source.color,
    lineSpacing: compact ? Math.min(source.lineSpacing, 2) : source.lineSpacing,
    fontSize: type?.attribution.size ?? scaled(source.fontSize, componentLayout.source.minimumType),
    fontWeight: type?.attribution.weight ?? source.fontWeight };
  const requiresFullCredit = dataset.id === populationSource.id && populationSource.requiresOnArtAttribution;
  const sourceMode = requiresFullCredit ? 'full' : sourceOnArt;
  const sourceLines = sourceMode === 'full' ? (requiresFullCredit ? populationSource.attribution : attribution)
    : sourceMode === 'tag' ? ['Sources in caption'] : [];
  const hasSource = sourceLines.length > 0;
  // CompositionStack retains its required source slot. An empty one should not reserve a gap.
  const stack = useMemo(() => hasSource ? creative.stack : {
    ...creative.stack,
    components: { ...creative.stack.components, source: { ...creative.stack.components.source, spacingBefore: 0 } },
  }, [creative.stack, hasSource]);

  return (
    <CompositionStack className="ranking-composition" role="group" aria-label="Population ranking"
      data-arrangement={layout.arrangement} data-phase={sample.phase} stack={stack} tokens={tokens}
      data-specimen-cover={specimenCover ? '' : undefined}
      data-source-on-art={sourceMode}
      data-brand-preview={type || palette ? '' : undefined} data-brand-typography={type ? '' : undefined}
      data-brand-palette={palette ? '' : undefined} style={previewStyle}
      brandColors={palette ? { track: palette.dataTrack, divider: palette.divider } : undefined}
      motion={motion} sample={sample}
      sourceSeparator={hasSource && sourceMode === 'full' && source.separator
        ? { thickness: source.separatorThickness, color: source.separatorColor } : undefined}
      minimumRankingHeight={minimumRankingHeight} onLayoutWarning={onLayoutWarning} adaptive={adaptive}
      data-expected-rows={adaptive && creative.stack.components.ranking.visible ? frame.rows.length : undefined}
      data-required-source={adaptive && hasSource ? '' : undefined}
      blocks={{
        brand: hasBrand ? <Brand settings={brandSettings} icon={<WorldframeGlobe />} /> : null,
        editorial: editorialSlot ?? (hasEditorial ? (
          type && palette && brandTreatment ? <header className="brand-specimen-editorial">
            {creative.editorial.showTitle && title && <TextTreatment text={title} type={type.display}
              palette={palette} treatment={brandTreatment} />}
            {creative.editorial.showSubtitle && subtitle && <p className="brand-specimen-subtitle"
              {...layoutRole('headline')} style={brandTypeStyle(type.supporting, palette)}>{subtitle}</p>}
          </header> : <Editorial settings={editorialSettings} title={title} subtitle={subtitle} />
        ) : null),
        time: specimenCover && !timeSettings.progress && !timeSettings.yearLabels ? (
          <div className="composition-time">
            <div className="composition-time-current">
              <span className="chart-year" data-year={yearLabel} {...layoutRole('time')}
                style={{ fontSize: timeSettings.fontSize, fontWeight: timeSettings.fontWeight, color: timeSettings.color ?? undefined }}>
                {yearLabel}
              </span>
              <span className="brand-cover-sr-only">{timeStatus}</span>
            </div>
          </div>
        ) : <Time settings={timeSettings} year={yearLabel} progress={sample.seconds / sample.total} status={timeStatus}
          startYear={dataset.startYear} endYear={dataset.endYear} />,
        source: hasSource
          ? <Attribution settings={sourceSettings} lines={sourceLines} backgroundColor={tokens.backgroundColor} />
          : null,
      }}
      renderRanking={({ width, height }) => {
        const rowCount = adaptive ? layout.visibleRows
          : Math.max(minRows, Math.min(layout.visibleRows, Math.floor((height - headerHeight - 16) / rowBudget)));
        const compact = rowCount < layout.visibleRows;
        const frameToRender = compact ? {
          ...frame, rows: frame.rows.filter(({ rank }) => rank <= rowCount),
          exits: frame.exits?.filter(({ lane }) => lane < rowCount),
        } : frame;
        const creativeToRender = compact ? { ...rankingCreative, layout: { ...layout, visibleRows: rowCount } } : rankingCreative;
        return <svg className="composition-ranking-chart" viewBox={`0 0 ${width} ${height}`} focusable="false"
          preserveAspectRatio="none">
          {!specimenCover && <line className="chart-rule" x2={width} y1={0.5} y2={0.5} />}
          {!specimenCover && (type ? (
            <foreignObject className="brand-ranking-header" y={1} width={width} height={headerHeight - 1}>
              <div className="brand-ranking-kickers">
                <span>Countries and areas</span><span>People</span>
              </div>
            </foreignObject>
          ) : (
            <>
              <text className="chart-kicker" y={25}>Countries and areas</text>
              <text className="chart-kicker" x={width} y={25} textAnchor="end">People</text>
            </>
          ))}
          <RankingChart frame={frameToRender} creative={creativeToRender} scaleMax={scaleMax} adaptive={Boolean(adaptive)}
            bounds={{ x: 0, y: headerHeight, width, height: height - headerHeight }}
            label={specimenCover ? `Population ranking of countries and areas, top ${layout.visibleRows}`
              : compact ? `Population ranking, top ${rowCount}` : 'Population ranking'}
            emptyLabel="No estimates at this position"
            authoredLabels={palette ? { valueColor: ranking.style.primaryTextColor ?? color('value', 'foreground')! } : undefined}
            labelLeading={labelLeading}
            formatValue={formatPopulation} formatAccessibleValue={formatPeople}
            rowDataAttributes={row => ({ 'data-country': row.id })}
            rowPresentation={id => ({ opacity: rowStagger(motion.stagger, sample, motion.timing, idsAtStart, idsAtEnd, id) })}
            renderIdentity={({ id }) => {
              const url = flagUrl(id);
              return url ? <img className="chart-flag" src={url} alt="" draggable={false} /> : null;
            }} />
        </svg>;
      }} />
  );
}
