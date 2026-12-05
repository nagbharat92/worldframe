import type { CompositionCreative } from './creative';

export function Editorial({ settings, title, subtitle }: {
  settings: CompositionCreative['editorial'];
  title: string;
  subtitle: string;
}) {
  const { showTitle, showSubtitle, fontSize, fontWeight, color, lineHeight, letterSpacing, textAlign, spacing } = settings;
  return (
    <header className="composition-editorial"
      style={{ fontSize, fontWeight, color: color ?? undefined, lineHeight: lineHeight / 100, letterSpacing, textAlign,
        gap: spacing }}>
      {showTitle && title && <h2 className="composition-editorial-title" {...layoutRole('headline')}>{title}</h2>}
      {showSubtitle && subtitle && <p className="composition-editorial-subtitle" {...layoutRole('headline')}>{subtitle}</p>}
    </header>
  );
}
import { layoutRole } from './layoutContract';
