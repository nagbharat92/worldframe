import type { CSSProperties } from 'react';
import { contrastingText } from '../ranking/rowLayout';
import type { CompositionCreative } from './creative';

export function Attribution({ settings, lines, backgroundColor }: {
  settings: CompositionCreative['source'];
  lines: readonly string[];
  backgroundColor: string;
}) {
  const { fontSize, fontWeight, color, lineSpacing, separator, separatorColor, separatorThickness } = settings;
  const textColor = color === null ? undefined : contrastingText(color, backgroundColor);
  const style = {
    fontSize, fontWeight, color: textColor, gap: lineSpacing,
    '--composition-source-secondary': textColor ?? 'var(--composition-secondary)',
    '--composition-source-secondary-weight': Math.max(400, fontWeight - 200),
    borderBlockStart: separator ? `${separatorThickness}px solid ${separatorColor ?? 'var(--composition-rule)'}` : undefined,
    paddingBlockStart: separator ? 10 : undefined,
  } as CSSProperties;
  return (
    <footer className="composition-attribution" style={style}>
      {lines.map((line, index) => (
        <div key={index} {...layoutRole('attribution')}
          className={index === 0 ? 'chart-source' : 'chart-source chart-source-secondary'}>{line}</div>
      ))}
    </footer>
  );
}
import { layoutRole } from './layoutContract';
