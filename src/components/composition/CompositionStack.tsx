import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { componentPresentation, type EpisodeSample } from '../../motion/evaluate';
import type { MotionSettings } from '../../motion/settings';
import { contrastingText } from '../ranking/rowLayout';
import { fontFamilies, toneTrack, type ComponentId, type CompositionCreative } from './creative';
import { resolveStackBlocks, validateStackFit } from './stackLayout';
import type { AdaptiveLayout } from './adaptiveLayout';
import './composition-stack.css';


interface CompositionStackProps extends Omit<ComponentProps<'svg'>, 'children' | 'ref' | 'viewBox'> {
  stack: CompositionCreative['stack'];
  tokens: CompositionCreative['tokens'];
  brandColors?: { track: string; divider: string };
  motion: MotionSettings;
  sample: EpisodeSample;
  blocks: Record<Exclude<ComponentId, 'ranking'>, ReactNode>;
  sourceSeparator?: { thickness: number; color: string | null };
  renderRanking: (size: { width: number; height: number }) => ReactNode;
  minimumRankingHeight: number;
  onLayoutWarning?: (message: string | null) => void;
  adaptive?: AdaptiveLayout;
}

interface Measurement {
  rankingHeight: number | null;
  warning: string | null;
}

export function CompositionStack({
  stack, tokens, motion, sample, blocks, sourceSeparator, renderRanking, minimumRankingHeight, onLayoutWarning, brandColors,
  className, style, adaptive, ...svgProps
}: CompositionStackProps) {
  const width = adaptive?.width ?? 360;
  const height = adaptive?.height ?? 640;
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
      const slot = rankingSlot.current;
      const rankingHeight = slot ? parseFloat(getComputedStyle(slot).height) : null;
      // An unlaid-out foreignObject can report "auto". Wait for ResizeObserver rather than drawing NaN geometry.
      if (rankingHeight !== null && !Number.isFinite(rankingHeight)) return;
      // Check authored overflow locally: the slots clip motion before it can affect the stack's measurements.
      const authoredContent = node.querySelectorAll('.composition-block:not([data-component="ranking"]) > .composition-block-motion');
      const overflowing = node.scrollHeight > node.clientHeight + (adaptive ? 1 : 0)
        || node.scrollWidth > node.clientWidth + (adaptive ? 1 : 0)
        || Array.from(authoredContent).some(content => content.scrollWidth > content.clientWidth + (adaptive ? 1 : 0));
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
  }, [stack, orderKey, minimumRankingHeight, adaptive]);

  useEffect(() => {
    if (!measurement || measurement !== latest.current || !onLayoutWarning
      || reportedWarning.current === measurement.warning) return;
    reportedWarning.current = measurement.warning;
    onLayoutWarning(measurement.warning);
  }, [measurement, onLayoutWarning]);

  const fallback = !adaptive && measurement?.warning != null;
  const background = tokens.backgroundColor;
  const palette = {
    ...style,
    '--composition-background': background,
    '--composition-primary': brandColors ? tokens.primaryTextColor : contrastingText(tokens.primaryTextColor, background),
    '--composition-secondary': brandColors ? tokens.secondaryTextColor : contrastingText(tokens.secondaryTextColor, background),
    '--composition-accent': tokens.accentColor,
    '--composition-track': brandColors?.track ?? toneTrack(background, tokens.accentColor),
    '--composition-rule': brandColors?.divider,
    fontFamily: fontFamilies[tokens.fontFamily],
  } as CSSProperties;

  function motionStyle(id: ComponentId): CSSProperties {
    const { opacity, x, y, scale, clipPath } = componentPresentation(motion.components[id], sample, motion.timing);
    return {
      opacity: opacity === 1 ? undefined : opacity,
      transform: x === 0 && y === 0 && scale === 1 ? undefined : `translate(${x}px, ${y}px) scale(${scale})`,
      clipPath,
    };
  }

  return (
    <svg {...svgProps} className={className ? `composition-artboard ${className}` : 'composition-artboard'}
      viewBox={`0 0 ${width} ${height}`} focusable="false" style={palette}
      data-adaptive={adaptive?.density}
      data-fit-issue={adaptive && measurement?.warning ? 'Content exceeds the available layout area' : undefined}
      data-layout={fallback ? 'fallback' : !measurement ? 'measuring' : measurement.warning ? 'overflow' : 'valid'}>
      <foreignObject width={width} height={height}>
        <div className="composition-stack-inset"
          style={adaptive ? { position: 'absolute', ...adaptive.area }
            : { paddingInline: stack.horizontalPadding, paddingBlock: stack.verticalPadding }}>
          <div className="composition-stack" ref={flow}>
            {order.map(({ id, gap, alignment }) => {
              const presentation = motionStyle(id);
              return (
              <div key={id} className="composition-block" data-component={id} data-alignment={alignment}
                aria-hidden={fallback && id !== 'source' ? true : undefined}
                ref={id === 'ranking' ? rankingSlot : undefined}
                style={{ '--composition-alignment': alignment, marginBlockStart: !adaptive ? gap
                  : Math.min(gap, adaptive.density === 'authored' ? 14 : 5),
                ...(adaptive && id === 'ranking' ? { minHeight: Math.ceil(minimumRankingHeight) } : {}) } as CSSProperties}>
                {id === 'source' ? (
                  <>
                    {sourceSeparator && (
                      <div className="composition-source-rule-slot" aria-hidden="true">
                        <div className="composition-source-rule-motion" style={{
                          height: sourceSeparator.thickness,
                          backgroundColor: sourceSeparator.color ?? 'var(--composition-rule)',
                          ...presentation,
                        }} />
                      </div>
                    )}
                    {blocks[id]}
                  </>
                ) : (
                  <div className="composition-block-motion" style={presentation}
                    data-layout-presence={sample.phase !== 'story' && Object.values(presentation).some(value => value !== undefined)
                      ? 'transition' : undefined}>
                    {id === 'ranking'
                      ? !fallback && measurement?.rankingHeight != null && renderRanking({
                        width: adaptive?.area.width ?? width - 2 * stack.horizontalPadding, height: measurement.rankingHeight,
                      })
                      : blocks[id]}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </div>
      </foreignObject>
    </svg>
  );
}
