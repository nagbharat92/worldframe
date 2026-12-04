import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Palette, Treatment, Typography } from './assets';

type TypeRole = keyof Typography;

function typographyProperties(type: Typography[TypeRole]) {
  return {
    font: type.font === 'fraunces' ? '"Fraunces", Georgia, serif' : '"Manrope", "Segoe UI", sans-serif',
    size: `${type.size}px`,
    weight: type.weight,
    leading: type.lineHeight,
    tracking: `${type.letterSpacing}px`,
    alignment: type.alignment,
    width: `${type.width}px`,
    space: type.wrap ? 'pre-wrap' : 'nowrap',
    break: type.wrap ? 'anywhere' : 'normal',
    figures: type.tabular ? 'tabular-nums' : 'proportional-nums',
  } as const;
}

export function brandTypeVariables(typography: Typography): CSSProperties {
  return Object.fromEntries(Object.entries(typography).flatMap(([role, type]) =>
    Object.entries(typographyProperties(type)).map(([key, value]) => [`--brand-${role}-${key}`, value]),
  )) as CSSProperties;
}

export function brandTypeStyle(type: Typography[TypeRole], palette: Palette): CSSProperties {
  const { font, size, weight, leading, tracking, alignment, width, space, break: wordBreak, figures }
    = typographyProperties(type);
  return {
    fontFamily: font, fontSize: size, fontWeight: weight, lineHeight: leading, letterSpacing: tracking,
    textAlign: alignment, alignSelf: alignment, width, whiteSpace: space, overflowWrap: wordBreak,
    fontVariantNumeric: figures, color: palette[type.color],
  };
}

type Line = { left: number; right: number; top: number; bottom: number };
type Point = readonly [number, number];

function roundedPolygon(points: Point[], radius: number) {
  const unique = points.filter(([x, y], i) => {
    const [previousX, previousY] = points[(i + points.length - 1) % points.length];
    return x !== previousX || y !== previousY;
  });
  const toward = ([x, y]: Point, [nextX, nextY]: Point): Point => {
    const distance = Math.hypot(nextX - x, nextY - y);
    const t = distance ? Math.min(radius / distance, 0.5) : 0;
    return [x + (nextX - x) * t, y + (nextY - y) * t];
  };
  const xy = (point: Point) => point.map(value => +value.toFixed(2)).join(' ');
  return unique.map((point, i) => {
    const before = toward(point, unique[(i + unique.length - 1) % unique.length]);
    const after = toward(point, unique[(i + 1) % unique.length]);
    return `${i === 0 ? 'M' : 'L'}${xy(before)}Q${xy(point)} ${xy(after)}`;
  }).join('') + 'Z';
}

function lineContour(lines: Line[], padding: number, radius: number) {
  if (!lines.length) return '';
  const padded = lines.map(({ left, right, top, bottom }) => ({
    left: left - padding, right: right + padding, top: top - padding, bottom: bottom + padding,
  }));
  const first = padded[0];
  const last = padded[padded.length - 1];
  const right: Point[] = [[first.left, first.top], [first.right, first.top]];
  const left: Point[] = [[first.left, first.top]];
  for (let i = 1; i < padded.length; i++) {
    const previous = padded[i - 1];
    const line = padded[i];
    // Adjacent bands meet at the baseline midpoint: overlapping padding has no internal seams.
    const y = (previous.bottom + line.top) / 2;
    if (previous.right < line.left || line.right < previous.left) {
      // Disjoint line fragments get a short bridge instead of a self-intersecting step.
      const band = Math.max(0, Math.min(2, (y - previous.top) / 2, (line.bottom - y) / 2));
      right.push([previous.right, y - band], [line.right, y + band]);
      left.push([previous.left, y - band], [line.left, y + band]);
    } else {
      right.push([previous.right, y], [line.right, y]);
      left.push([previous.left, y], [line.left, y]);
    }
  }
  return roundedPolygon([...right, [last.right, last.bottom], [last.left, last.bottom], ...left.slice(1).reverse()], radius);
}

function measureLines(frame: HTMLElement, text: HTMLElement) {
  const bounds = frame.getBoundingClientRect();
  const width = parseFloat(getComputedStyle(frame).width);
  const height = parseFloat(getComputedStyle(frame).height);
  if (!(width > 0 && height > 0 && bounds.width > 0 && bounds.height > 0)) return [];
  // SVG foreignObject lets the artboard scale; convert Range rects back to design pixels.
  const scaleX = width / bounds.width;
  const scaleY = height / bounds.height;
  const range = document.createRange();
  range.selectNodeContents(text);
  const lines: Line[] = [];
  for (const rect of Array.from(range.getClientRects()).sort((a, b) => a.top - b.top)) {
    if (!rect.width || !rect.height) continue;
    const top = (rect.top - bounds.top) * scaleY;
    const bottom = (rect.bottom - bounds.top) * scaleY;
    const left = (rect.left - bounds.left) * scaleX;
    const right = (rect.right - bounds.left) * scaleX;
    const line = lines.find(line => Math.abs(line.top - top) < 1);
    if (line) {
      line.left = Math.min(line.left, left);
      line.right = Math.max(line.right, right);
      line.bottom = Math.max(line.bottom, bottom);
    } else lines.push({ top, bottom, left, right });
  }
  return lines;
}

export function TextTreatment({ text, type, palette, treatment }: {
  text: string;
  type: Typography['display'];
  palette: Palette;
  treatment: Treatment;
}) {
  const frame = useRef<HTMLSpanElement>(null);
  const measurementText = useRef<HTMLSpanElement>(null);
  const [path, setPath] = useState('');
  const { kind, padding, outline, rotation } = treatment;
  const treated = kind !== 'plain';
  const inset = treated ? Math.max(0, padding) : 0;
  const edge = treated ? Math.max(0, outline) : 0;
  const shadow = kind === 'mixed' ? 3 : 0;
  const typeStyle = brandTypeStyle(type, palette);
  const angleReserve = Math.abs(Math.sin(rotation * Math.PI / 180)) * 50;

  useLayoutEffect(() => {
    const node = frame.current;
    const textNode = measurementText.current;
    if (!treated || !node || !textNode) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const lines = measureLines(node, textNode);
      const radius = kind === 'highlight' ? 1 : Math.max(2, Math.min(12, inset * 0.85));
      setPath(lineContour(lines, inset, radius));
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(node);
    const fonts = document.fonts;
    fonts?.ready.then(measure);
    fonts?.addEventListener('loadingdone', measure);
    return () => {
      active = false;
      observer?.disconnect();
      fonts?.removeEventListener('loadingdone', measure);
    };
  }, [text, type, treated, kind, inset, edge, rotation]);

  if (!treated) {
    return <h2 className="brand-text-treatment" data-treatment={kind} style={typeStyle}>{text}</h2>;
  }
  const surface = palette[treatment.surface];
  const foreground = palette[treatment.foreground];
  const reserve = inset + edge / 2 + shadow + Math.max(3, type.size * 0.12);
  return (
    <h2 className="brand-text-treatment" data-treatment={kind} style={{ ...typeStyle, color: foreground }}>
      <span className="brand-text-stage" style={{
        paddingInline: reserve + type.size * (angleReserve / 50) * 0.8,
        paddingBlock: `calc(${reserve}px + ${angleReserve}%)`,
      }}>
        <span className="brand-text-frame" ref={frame}>
          <span className="brand-text-measure" ref={measurementText} aria-hidden="true">{text}</span>
          <span className="brand-text-art" style={{ transform: `rotate(${rotation}deg)` }}>
            <svg className="brand-text-contour" aria-hidden="true" focusable="false">
              {path && kind === 'mixed' && (
                <path d={path} transform="translate(2 3)" fill={palette.secondaryAccent} />
              )}
              {path && (
                <path d={path} fill={kind === 'outline' ? 'none' : surface}
                  stroke={edge > 0 ? kind === 'outline' ? surface : foreground : 'none'}
                  strokeWidth={edge} strokeLinejoin="round" />
              )}
            </svg>
            <span className="brand-text-foreground">{text}</span>
          </span>
        </span>
      </span>
    </h2>
  );
}
