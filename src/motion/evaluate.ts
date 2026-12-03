import { motionComponents, type ComponentAnimation, type ComponentMotion, type Easing, type EpisodeTiming,
  type MotionComponent, type MotionSettings, type Stagger, type StaggerMotion } from './settings.ts';

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const totalDuration = ({ intro, story, ending }: EpisodeTiming) => intro + story + ending;
export type EpisodePhase = 'intro' | 'story' | 'ending';
export const phaseLabels = { intro: 'Introduction', story: 'Data story', ending: 'Ending' } as const;

export function ease(easing: Easing, progress: number) {
  const t = clamp01(progress);
  switch (easing) {
    case 'ease-in': return t * t;
    case 'ease-out': return 1 - (1 - t) ** 2;
    case 'ease-in-out': return t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    default: return t;
  }
}

export function sampleEpisode(timing: EpisodeTiming, timestamp: number) {
  const total = totalDuration(timing);
  const seconds = Math.max(0, Math.min(timestamp, total));
  const storyEnd = timing.intro + timing.story;
  const phase: EpisodePhase = seconds < timing.intro ? 'intro' : timing.ending && seconds >= storyEnd ? 'ending' : 'story';
  const dataSeconds = Math.max(0, Math.min(seconds - timing.intro, timing.story));
  const phaseSeconds = phase === 'intro' ? seconds : phase === 'story' ? dataSeconds : seconds - storyEnd;
  return { phase, seconds, phaseSeconds, dataSeconds, dataProgress: dataSeconds / timing.story, total };
}
export type EpisodeSample = ReturnType<typeof sampleEpisode>;

const fits = (length: number, phaseDuration: number) => length <= phaseDuration + 1e-8;
const animationFits = (animation: ComponentAnimation, phase: number) => fits(animation.delay + animation.duration, phase);
const staggerLength = (stagger: Stagger, count: number) => Math.max(0, count - 1) * stagger.delay + stagger.duration;
const percent = (value: number) => `${value * 100}%`;
const shifts = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] } as const;
interface Presentation { opacity: number; x: number; y: number; scale: number; clipPath?: string }
const rest: Presentation = { opacity: 1, x: 0, y: 0, scale: 1 };

export function componentPresentation(pair: ComponentMotion, sample: EpisodeSample, timing: EpisodeTiming): Presentation {
  if (sample.phase === 'story') return rest;
  const entrance = sample.phase === 'intro';
  const animation = entrance ? pair.entrance : pair.exit;
  if (animation.type === 'none' || !animationFits(animation, entrance ? timing.intro : timing.ending)) return rest;
  const t = ease(animation.easing, (sample.phaseSeconds - animation.delay) / animation.duration);
  const hidden = entrance ? 1 - t : t;
  if (!hidden) return rest;
  const [dx, dy] = shifts[animation.direction];
  switch (animation.type) {
    case 'fade': return { ...rest, opacity: 1 - hidden };
    case 'slide': return { ...rest, x: dx * animation.distance * hidden, y: dy * animation.distance * hidden };
    case 'scale': return { ...rest, scale: 1 + (animation.scale / 100 - 1) * hidden };
    case 'reveal': {
      const { direction } = animation;
      const mask = percent(hidden);
      return { ...rest, clipPath: `inset(${direction === 'down' ? mask : 0} ${direction === 'left' ? mask : 0} ${direction === 'up' ? mask : 0} ${direction === 'right' ? mask : 0})` };
    }
  }
}

export function rowStagger(pair: StaggerMotion, sample: EpisodeSample, timing: EpisodeTiming,
  idsAtStart: readonly string[], idsAtEnd: readonly string[], id: string) {
  if (sample.phase === 'story') return 1;
  const entrance = sample.phase === 'intro';
  const stagger = entrance ? pair.entrance : pair.exit;
  const ids = entrance ? idsAtStart : idsAtEnd;
  if (!stagger.enabled || !fits(staggerLength(stagger, ids.length), entrance ? timing.intro : timing.ending)) return 1;
  const index = ids.indexOf(id);
  if (index < 0) return 1;
  const order = stagger.direction === 'top' ? index : ids.length - 1 - index;
  const t = ease(stagger.easing, (sample.phaseSeconds - order * stagger.delay) / stagger.duration);
  return entrance ? t : 1 - t;
}

export function motionWarnings(motion: MotionSettings, visible: (id: MotionComponent) => boolean,
  startCount: number, endCount = startCount) {
  const warnings: string[] = [];
  const { timing, components, stagger, ranking } = motion;
  for (const id of motionComponents) {
    if (!visible(id)) continue;
    for (const [key, phase] of [['entrance', 'intro'], ['exit', 'ending']] as const) {
      const animation = components[id][key];
      if (animation.type !== 'none' && !animationFits(animation, timing[phase])) {
        warnings.push(`${id === 'source' ? 'Source separator' : id[0].toUpperCase() + id.slice(1)} ${key} does not fit in ${phaseLabels[phase].toLowerCase()}.`);
      }
    }
  }
  if (visible('ranking')) {
    for (const [key, phase, count] of [['entrance', 'intro', startCount], ['exit', 'ending', endCount]] as const) {
      if (stagger[key].enabled && count && !fits(staggerLength(stagger[key], count), timing[phase])) {
        warnings.push(`Ranking row stagger ${key} does not fit in ${phaseLabels[phase].toLowerCase()}.`);
      }
    }
    if (ranking.position === 'smooth' && !fits(ranking.positionDuration, timing.story)) {
      warnings.push('Position transition duration exceeds the data story.');
    }
    for (const key of ['entry', 'exit'] as const) {
      if (ranking[key].type !== 'instant' && !fits(ranking[key].duration, timing.story)) {
        warnings.push(`Entity ${key} duration exceeds the data story.`);
      }
    }
  }
  return warnings;
}
