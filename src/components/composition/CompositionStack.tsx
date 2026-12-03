import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { contrastingText } from '../ranking/rowLayout';
import { fontFamilies, toneTrack, type ComponentId, type CompositionCreative } from './creative';
import { resolveStackBlocks, validateStackFit } from './stackLayout';
import './composition-stack.css';

const width = 360;
const height = 640;

interface CompositionStackProps extends Omit<ComponentProps<'svg'>, 'children' | 'ref' | 'viewBox'> {
  stack: CompositionCreative['stack'];
  tokens: CompositionCreative['tokens'];
  blocks: Record<Exclude<ComponentId, 'ranking'>, ReactNode>;
  renderRanking: (size: { width: number; height: number }) => ReactNode;
  minimumRankingHeight: number;
  onLayoutWarning?: (message: string | null) => void;
}

interface Measurement {
  rankingHeight: number | null;
  warning: string | null;
}

export function CompositionStack({
  stack, tokens, blocks, renderRanking, minimumRankingHeight, onLayoutWarning, className, style, ...svgProps
}: CompositionStackProps) {
  const [measurement, setMeasurement] = useState<Measurement>();
  const latest = useRef<Measurement | undefined>(undefined);
  const flow = useRef<HTMLDivElement>(null);
  const rankingSlot = useRef<HTMLDivElement>(null);
  const reportedWarning = useRef<string | null | undefined>(undefined);
  const order = resolveStackBlocks(stack, id => id === 'ranking' || blocks[id] != null);
  const orderKey = order.map(({ id }) => id).join(',');

  useLayoutEffect(() => {
    const node = flow.current;
    if (!node) return;
    const measure = () => {
      // Unlike bounding rects, these values are unaffected by SVG or canvas scale.
      const rankingHeight = rankingSlot.current ? parseFloat(getComputedStyle(rankingSlot.current).height) : null;
      const overflowing = node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth;
      const warning = validateStackFit(overflowing, rankingHeight, minimumRankingHeight);
      if (latest.current?.rankingHeight === rankingHeight && latest.current.warning === warning) return;
      const next = { rankingHeight, warning };
      latest.current = next;
      setMeasurement(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    for (const block of node.children) observer.observe(block);
    return () => observer.disconnect();
  }, [stack, orderKey, minimumRankingHeight]);

  useEffect(() => {
    if (!measurement || measurement !== latest.current || !onLayoutWarning
      || reportedWarning.current === measurement.warning) return;
    reportedWarning.current = measurement.warning;
    onLayoutWarning(measurement.warning);
  }, [measurement, onLayoutWarning]);

  const fallback = measurement?.warning != null;
  const background = tokens.backgroundColor;
  const palette = {
    ...style,
    '--composition-background': background,
    '--composition-primary': contrastingText(tokens.primaryTextColor, background),
    '--composition-secondary': contrastingText(tokens.secondaryTextColor, background),
    '--composition-accent': tokens.accentColor,
    '--composition-track': toneTrack(background, tokens.accentColor),
    fontFamily: fontFamilies[tokens.fontFamily],
  } as CSSProperties;

  return (
    <svg {...svgProps} className={className ? `composition-artboard ${className}` : 'composition-artboard'}
      viewBox={`0 0 ${width} ${height}`} focusable="false" style={palette}
      data-layout={fallback ? 'fallback' : measurement ? 'valid' : 'measuring'}>
      <foreignObject width={width} height={height}>
        <div className="composition-stack-inset"
          style={{ paddingInline: stack.horizontalPadding, paddingBlock: stack.verticalPadding }}>
          <div className="composition-stack" ref={flow}>
            {order.map(({ id, gap, alignment }) => (
              <div key={id} className="composition-block" data-component={id} data-alignment={alignment}
                aria-hidden={fallback && id !== 'source' ? true : undefined}
                ref={id === 'ranking' ? rankingSlot : undefined}
                style={{ '--composition-alignment': alignment, marginBlockStart: gap } as CSSProperties}>
                {id === 'ranking'
                  ? !fallback && measurement?.rankingHeight != null && renderRanking({
                    width: width - 2 * stack.horizontalPadding, height: measurement.rankingHeight,
                  })
                  : blocks[id]}
              </div>
            ))}
          </div>
        </div>
      </foreignObject>
    </svg>
  );
}
