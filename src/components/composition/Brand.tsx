import type { ReactNode } from 'react';
import type { CompositionCreative } from './creative';
import { layoutRole } from './layoutContract';

export function Brand({ settings, icon }: { settings: CompositionCreative['brand']; icon: ReactNode }) {
  const { name, treatment, iconSize, fontSize, fontWeight, color, spacing } = settings;
  return (
    <div className="composition-brand" style={{ fontSize, fontWeight, color: color ?? undefined, gap: spacing }}>
      {treatment !== 'text' && (
        <span className="composition-brand-icon" {...layoutRole('brand')} style={{ width: iconSize, height: iconSize }}
          role={treatment === 'icon' ? 'img' : undefined} aria-label={treatment === 'icon' ? name || 'Brand mark' : undefined}
          aria-hidden={treatment !== 'icon' ? true : undefined}>{icon}</span>
      )}
      {treatment !== 'icon' && name && <span {...layoutRole('brand')}>{name}</span>}
    </div>
  );
}
