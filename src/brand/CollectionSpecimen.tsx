import type { CSSProperties } from 'react';
import { Brand } from '../components/composition/Brand';
import { defaultCompositionCreative } from '../components/composition/creative';
import { WorldframeGlobe } from '../templates/population-ranking/PopulationRanking';
import type { Palette, Treatment, Typography } from './assets';
import { brandTypeStyle, TextTreatment } from './TextTreatment';
import './fonts.css';
import './specimen.css';

export type CollectionVariant = 'sticker' | 'plain' | 'shapes' | 'number' | 'minimal';

interface CollectionSpecimenProps {
  palette: Palette;
  typography: Typography;
  treatment: Treatment;
  title: string;
  variant: CollectionVariant;
  index: number;
}

const headlineScale: Record<CollectionVariant, number> = {
  sticker: 0.79,
  plain: 0.94,
  shapes: 0.66,
  number: 0.63,
  minimal: 0.54,
};

function CollectionShape({ variant, palette }: {
  variant: 'sticker' | 'shapes';
  palette: Palette;
}) {
  return (
    <svg className="brand-collection-shape" viewBox="0 0 304 172" aria-hidden="true" focusable="false">
      {variant === 'sticker' ? (
        <g transform="translate(221 86) rotate(-23)">
          <circle r={76} fill={palette.subtleSurface} />
          <g fill="none" stroke={palette.secondaryAccent} strokeWidth={2}>
            <circle r={76} />
            <ellipse rx={37} ry={76} />
            <ellipse rx={76} ry={31} />
          </g>
        </g>
      ) : (
        <>
          <path d="M10 158v-66a66 66 0 0 1 132 0v66Z" fill={palette.primaryAccent} />
          <circle cx={177} cy={105} r={53} fill={palette.secondaryAccent} />
          <path d="M230 158V97a31 31 0 0 1 62 0v61Z" fill={palette.dataTrack} />
          <circle cx={244} cy={34} r={16} fill={palette.highlight} />
        </>
      )}
    </svg>
  );
}

export function CollectionSpecimen({ palette, typography, treatment, title, variant, index }: CollectionSpecimenProps) {
  const { signature, attribution, display, time } = typography;
  const collectionTitle = { ...display, width: 304, wrap: true,
    size: Math.max(24, Math.min(64, Math.round(display.size * headlineScale[variant]))) };
  const isSticker = variant === 'sticker';
  const seriesNumber = String(index + 1).padStart(2, '0');
  const context = {
    '--composition-background': palette.background,
    '--collection-accent': palette.primaryAccent,
    '--collection-secondary-accent': palette.secondaryAccent,
    '--collection-signature-alignment': signature.alignment,
    background: palette.background,
    color: palette.foreground,
  } as CSSProperties;

  return (
    <svg className="brand-collection-specimen" data-variant={variant} viewBox="0 0 360 450"
      role="group" aria-label="Worldframe cover study" focusable="false" style={context}>
      <foreignObject width={360} height={450}>
        <div className="brand-collection-cover">
          <div className="brand-collection-signature" style={brandTypeStyle(signature, palette)}>
            <Brand settings={{ ...defaultCompositionCreative.brand, iconSize: 15, spacing: 6,
              fontSize: signature.size, fontWeight: signature.weight, color: palette[signature.color] }}
              icon={<WorldframeGlobe />} />
          </div>
          <div className="brand-collection-content">
            {variant === 'shapes' && <CollectionShape variant="shapes" palette={palette} />}
            {variant === 'number' && <div className="brand-collection-number"
              style={brandTypeStyle({ ...time, size: 133, width: 304, lineHeight: 0.9, letterSpacing: -8 }, palette)}>
              <span className="brand-collection-number-label">Study No.</span>
              <span>{seriesNumber}</span>
            </div>}
            <div className="brand-collection-title">
              <TextTreatment text={title} type={collectionTitle} palette={palette}
                treatment={{ ...treatment, kind: isSticker ? 'sticker' : 'plain' }} />
            </div>
            {isSticker && <CollectionShape variant="sticker" palette={palette} />}
            {variant === 'minimal' && <span className="brand-collection-dot" aria-hidden="true" />}
          </div>
          <footer className="brand-collection-credit" style={brandTypeStyle(attribution, palette)}>Cover studies</footer>
        </div>
      </foreignObject>
    </svg>
  );
}
