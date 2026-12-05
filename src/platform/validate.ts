import { findCollisions } from './collisions';
import { measureProtectedFootprints } from './measure';
import type { PlatformProfile } from './profile';
import type { MotionSettings } from '../motion/settings';

export type ValidationStatus = { state: 'checking' | 'valid' | 'needs-room'; checked: number; total: number; issue?: string };

export function validationTimes(motion: MotionSettings, intervals: number, changeTimes: readonly number[]) {
  const { intro, story, ending } = motion.timing;
  const times = new Set([0, intro, intro + story, intro + story + ending]);
  for (let i = 0; i < intervals; i++) times.add(intro + i * story / intervals);
  for (const cue of Object.values(motion.components)) {
    if (cue.entrance.type !== 'none') for (const factor of [0, .5, 1]) {
      times.add(Math.min(intro, cue.entrance.delay + factor * cue.entrance.duration));
    }
    const window = Math.max(motion.ranking.positionDuration, motion.ranking.entry.duration, motion.ranking.exit.duration);
    for (const offset of changeTimes) {
      for (const fraction of [0, .5, 1]) {
        times.add(Math.min(intro + story + ending, intro + offset + window * fraction));
      }
    }
    if (cue.exit.type !== 'none') for (const factor of [0, .5, 1]) {
      times.add(intro + story + Math.min(ending, cue.exit.delay + factor * cue.exit.duration));
    }
  }
  if (intro) times.add(intro / 2);
  if (ending) times.add(intro + story + ending / 2);
  return [...times].sort((a, b) => a - b);
}

export function validateRendered(root: HTMLElement, profile: PlatformProfile): string | undefined {
  const art = root.querySelector<SVGSVGElement>('.ranking-composition');
  if (!art || art.dataset.layout === 'measuring') return 'Waiting for artwork';
  if (art.dataset.fitIssue) return art.dataset.fitIssue;
  if (art.dataset.expectedRows !== undefined && art.querySelectorAll('.chart-row').length !== Number(art.dataset.expectedRows)) {
    return 'Required ranking rows are missing';
  }
  if (art.dataset.requiredSource !== undefined && !art.querySelector('.chart-source')) return 'Required source is missing';
  const footprint = measureProtectedFootprints(root).filter(item => item.presence === 'content');
  if (findCollisions(footprint, profile.regions).length) return 'Protected content meets the platform interface';
  const artRect = art.getBoundingClientRect();
  for (const block of art.querySelectorAll<HTMLElement>('.composition-block')) {
    const box = block.getBoundingClientRect();
    if (box.bottom > artRect.bottom + .5 || box.right > artRect.right + .5) return 'Content extends beyond the artboard';
  }
  for (const label of art.querySelectorAll<HTMLElement>('[data-layout-role]')) {
    if (!(label instanceof HTMLElement) || label.closest('[data-layout-presence=transition]')) continue;
    const style = getComputedStyle(label);
    if (label.clientWidth > 0 && label.scrollWidth > label.clientWidth + 1
      || label.matches('.chart-label-text') && label.clientHeight > 0 && label.scrollHeight > label.clientHeight + 2) {
      return `Text is clipped: ${label.textContent?.trim().slice(0, 42)}`;
    }
    const role = label.dataset.layoutRole;
    if (role !== 'visualization' && label.textContent?.trim()) {
      const min = role === 'value' || role === 'entity-name' ? 11 : label.matches('h2') ? 18
        : label.matches('.chart-year') ? 28 : 10;
      if (parseFloat(style.fontSize) < min) return 'Protected text is below the readability floor';
    }
  }
  for (const row of art.querySelectorAll<SVGElement>('.chart-row')) {
    const fill = row.querySelector('.chart-bar');
    const fraction = Number(row.dataset.barFraction);
    const scaleWidth = Number(row.dataset.barScaleWidth);
    if (!fill || !Number.isFinite(fraction) || fraction < 0 || fraction > 1 || !(scaleWidth > 0)
      || Math.abs(Number(fill.getAttribute('width')) - fraction * scaleWidth) > 1e-6
      || !(Number(fill.getAttribute('height')) > 0)) {
      return 'Ranking bar geometry is invalid';
    }
    if (!row.closest('[data-layout-presence=transition]')) {
      const labels = [...row.querySelectorAll<HTMLElement>('.chart-country,.chart-value')];
      if (labels.some(label => getComputedStyle(label).visibility !== 'visible' || !label.getClientRects().length)) {
        return 'Required ranking text is not visible';
      }
    }
  }
  const blocks = Array.from(art.querySelectorAll('.composition-block')).map(block => block.getBoundingClientRect());
  if (blocks.some((block, i) => i > 0 && blocks[i - 1].bottom > block.top + .5)) return 'Composition blocks overlap';
}
