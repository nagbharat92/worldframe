import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Palette, Treatment, Typography } from './assets';
import './sticker.css';

type TypeRole = keyof Typography;
type TextTreatmentProps = {
  text: string;
  type: Typography['display'];
  palette: Palette;
  treatment: Treatment;
};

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

function stickerLines(text: string, width: number, fits: (line: string, width: number) => boolean, wrap: boolean) {
  if (!wrap) return [text.replace(/[ \t\r\n]+/g, ' ').trim()];
  return text.split(/\r\n?|\n/).flatMap(paragraph => {
    const words = paragraph.match(/[^ \t]+/g) ?? [];
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (fits(candidate, width)) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      if (fits(word, width)) {
        line = word;
        continue;
      }
      // Only a word too wide to fit on its own may break, and only between graphemes.
      line = '';
      for (const { segment } of new Intl.Segmenter().segment(word)) {
        if (line && !fits(line + segment, width)) {
          lines.push(line);
          line = '';
        }
        line += segment;
      }
    }

    if (line.length <= 3 && lines.length) {
      const previous = lines[lines.length - 1];
      const split = previous.lastIndexOf(' ');
      if (split > 0) {
        const paired = `${previous.slice(split + 1)} ${line}`;
        if (fits(paired, width)) {
          lines[lines.length - 1] = previous.slice(0, split);
          line = paired;
        }
      }
    }
    return [...lines, line];
  });
}

function Sticker({ text, type, palette, treatment }: TextTreatmentProps) {
  const glyphId = useId();
  const frame = useRef<HTMLSpanElement>(null);
  const probe = useRef<SVGTextElement>(null);
  const [lines, setLines] = useState<string[] | null>(null);
  const padding = Math.max(0, treatment.padding);
  const outline = Math.max(0, treatment.outline);
  const rotation = treatment.rotation;
  const lift = Math.abs(Math.sin(rotation * Math.PI / 180));
  const reserve = padding + outline / 2 + Math.max(3, type.size * 0.12);
  const foreground = palette[treatment.foreground];
  const surface = palette[treatment.surface];
  const anchor = type.alignment === 'center' ? 'middle' : type.alignment;
  const x = anchor === 'middle' ? '50%' : anchor === 'end' ? '100%' : '0';

  useLayoutEffect(() => {
    const node = frame.current;
    const sample = probe.current;
    if (!node || !sample) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      // Both width and glyph advances are in local design pixels, unaffected by artboard zoom.
      const width = parseFloat(getComputedStyle(node).width);
      if (!(width > 0)) return;
      const next = stickerLines(text, width, (line, limit) => {
        sample.textContent = line;
        return sample.getComputedTextLength() <= limit;
      }, type.wrap);
      sample.textContent = '';
      setLines(previous => previous?.length === next.length && previous.every((line, i) => line === next[i])
        ? previous : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    const fonts = document.fonts;
    fonts.ready.then(measure);
    fonts.addEventListener('loadingdone', measure);
    return () => {
      active = false;
      observer.disconnect();
      fonts.removeEventListener('loadingdone', measure);
    };
  }, [text, type, padding, outline, rotation]);

  // Both underlays reuse the exact foreground glyphs, including shaping and line positions.
  return (
    <h2 className="brand-text-treatment" data-treatment="sticker" {...layoutRole('headline')}
      style={{ ...brandTypeStyle(type, palette), color: foreground }}>
      <span className="brand-sticker-stage" style={{
        paddingInline: `min(${reserve + lift * type.size * 0.8}px, 30%)`,
        paddingBlock: `calc(${reserve}px + ${lift * 50}%)`,
      }}>
        <span className="brand-sticker-frame" ref={frame}>
          <span className={lines ? 'brand-sticker-source brand-sticker-source-ready' : 'brand-sticker-source'}>{text}</span>
          <svg className="brand-sticker-svg brand-sticker-art" aria-hidden="true" focusable="false"
            style={{ height: `${(lines?.length ?? 0) * type.lineHeight}em`, transform: `rotate(${rotation}deg)` }}>
            <text className="brand-sticker-measure" ref={probe} visibility="hidden" />
            {outline > 0 && <use className="brand-sticker-outline" href={`#${glyphId}`}
              fill={foreground} stroke={foreground} strokeWidth={2 * padding + outline} strokeLinejoin="round" />}
            <use className="brand-sticker-surface" href={`#${glyphId}`}
              fill={surface} stroke={surface} strokeWidth={2 * padding} strokeLinejoin="round" />
            <g fill={foreground}>
              <text className="brand-sticker-foreground" id={glyphId} textAnchor={anchor} dominantBaseline="central">
                {lines?.map((line, i) => (
                  <tspan key={i} x={x} y={`${(i + 0.5) * type.lineHeight}em`}>{line}</tspan>
                ))}
              </text>
            </g>
          </svg>
        </span>
      </span>
    </h2>
  );
}

export function TextTreatment(props: TextTreatmentProps) {
  return props.treatment.kind === 'sticker' ? <Sticker {...props} /> : <LineTreatment {...props} />;
}

function LineTreatment({ text, type, palette, treatment }: TextTreatmentProps) {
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
    return <h2 className="brand-text-treatment" data-treatment={kind} style={typeStyle} {...layoutRole('headline')}>{text}</h2>;
  }
  const surface = palette[treatment.surface];
  const foreground = palette[treatment.foreground];
  const reserve = inset + edge / 2 + shadow + Math.max(3, type.size * 0.12);
  return (
    <h2 className="brand-text-treatment" data-treatment={kind} style={{ ...typeStyle, color: foreground }} {...layoutRole('headline')}>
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
import { layoutRole } from '../components/composition/layoutContract';
