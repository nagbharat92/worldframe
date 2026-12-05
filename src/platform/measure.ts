import { layoutProtection, type LayoutRole } from '../components/composition/layoutContract';
import { intersect, normalize, type ProtectedFootprint } from './collisions';
import type { NormalizedRect } from './profile';

function svgBounds(node: SVGGraphicsElement, stroke = 0): NormalizedRect | null {
  const matrix = node.getScreenCTM();
  if (!matrix) return null;
  const { x, y, width, height } = node.getBBox();
  if (!width || !height) return null;
  const corners = [
    [x - stroke, y - stroke], [x + width + stroke, y - stroke],
    [x - stroke, y + height + stroke], [x + width + stroke, y + height + stroke],
  ].map(([u, v]) => new DOMPoint(u, v).matrixTransform(matrix));
  const xs = corners.map(point => point.x);
  const ys = corners.map(point => point.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

function footprint(node: Element): NormalizedRect[] {
  const sticker = node.querySelector('.brand-sticker-art');
  if (sticker) {
    // These are the shaped glyph runs used by the sticker's actual SVG underlays.
    const edge = sticker.querySelector('.brand-sticker-outline, .brand-sticker-surface');
    const stroke = Number(edge?.getAttribute('stroke-width') ?? 0) / 2;
    const lines = Array.from(sticker.querySelectorAll<SVGTSpanElement>('.brand-sticker-foreground tspan'));
    return lines.flatMap(line => svgBounds(line, stroke) ?? []);
  }
  const contour = node.querySelectorAll<SVGPathElement>('.brand-text-contour path');
  if (contour.length) {
    return Array.from(contour).flatMap(path => svgBounds(path, Number(path.getAttribute('stroke-width') ?? 0) / 2) ?? []);
  }
  if (node instanceof SVGElement || !node.textContent?.trim()) return [node.getBoundingClientRect()];
  const range = node.ownerDocument.createRange();
  range.selectNodeContents(node);
  return Array.from(range.getClientRects());
}

function insetClip(value: string, rect: DOMRect): NormalizedRect | null {
  const match = /^inset\(([^)]+)\)$/.exec(value);
  if (!match) return null;
  const terms = match[1].split(' round ')[0].split(/\s+/);
  const [top, right = top, bottom = top, left = right] = terms;
  // The existing motion evaluator emits percentages.
  if (![top, right, bottom, left].every(term => term.endsWith('%') || parseFloat(term) === 0)) return null;
  const [t, r, b, l] = [top, right, bottom, left].map(term => parseFloat(term) / 100);
  return { x: rect.x + l * rect.width, y: rect.y + t * rect.height,
    width: (1 - l - r) * rect.width, height: (1 - t - b) * rect.height };
}

export function measureProtectedFootprints(publication: HTMLElement): ProtectedFootprint[] {
  const art = publication.firstElementChild;
  if (!art) return [];
  const frame = publication.getBoundingClientRect();
  if (!frame.width || !frame.height) return [];
  const styles = new Map<Element, CSSStyleDeclaration>();
  const styleOf = (element: Element) => {
    const style = styles.get(element) ?? getComputedStyle(element);
    styles.set(element, style);
    return style;
  };
  return Array.from(art.querySelectorAll('[data-layout-role]')).flatMap(node => {
    const role = node.getAttribute('data-layout-role') as LayoutRole;
    const nodeStyle = styleOf(node);
    if (layoutProtection[role] !== 'protected' || nodeStyle.visibility !== 'visible') return [];
    let clip: NormalizedRect | null = frame;
    let transition = false;
    for (let parent: Element | null = node; parent && parent !== publication; parent = parent.parentElement) {
      const style = styleOf(parent);
      if (style.display === 'none' || Number(style.opacity) === 0) return [];
      transition ||= parent.getAttribute('data-layout-presence') === 'transition';
      const clippingBox = parent.localName === 'foreignObject'
        || (parent instanceof HTMLElement && style.overflowX !== 'visible');
      if (clippingBox || style.clipPath !== 'none') {
        const bounds = parent.getBoundingClientRect();
        if (clippingBox) clip = intersect(clip, bounds);
        if (clip && style.clipPath !== 'none') {
          const mask = insetClip(style.clipPath, bounds);
          if (mask) clip = intersect(clip, mask);
        }
        if (!clip) return [];
      }
    }
    return footprint(node).flatMap(bounds => {
      const visible = intersect(bounds, clip);
      return visible ? [{ role, bounds: normalize(visible, frame), presence: transition ? 'transition' : 'content' }] : [];
    });
  });
}
