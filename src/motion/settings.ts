import { isCreativeNumber } from '../components/ranking/creative.ts';

export const easings = ['linear', 'ease-in', 'ease-out', 'ease-in-out'] as const;
export type Easing = typeof easings[number];
export const motionComponents = ['brand', 'editorial', 'time', 'ranking', 'source'] as const;
export type MotionComponent = typeof motionComponents[number];
export interface EpisodeTiming { intro: number; story: number; ending: number }
export interface EntityMotion {
  type: 'instant' | 'fade' | 'slide' | 'slideFade';
  duration: number;
  easing: Easing;
  distance: number;
}
export interface RankingMotion {
  position: 'instant' | 'smooth' | 'legacy';
  positionDuration: number;
  positionEasing: Easing;
  sampling: 'linear' | 'step';
  entry: EntityMotion;
  exit: EntityMotion;
}
export interface ComponentAnimation {
  type: 'none' | 'fade' | 'slide' | 'scale' | 'reveal';
  delay: number;
  duration: number;
  easing: Easing;
  direction: 'left' | 'right' | 'up' | 'down';
  distance: number;
  scale: number;
}
export interface ComponentMotion { entrance: ComponentAnimation; exit: ComponentAnimation }
export interface Stagger { enabled: boolean; delay: number; duration: number; direction: 'top' | 'bottom'; easing: Easing }
export interface StaggerMotion { entrance: Stagger; exit: Stagger }
export interface MotionSettings {
  timing: EpisodeTiming;
  ranking: RankingMotion;
  components: Record<MotionComponent, ComponentMotion>;
  stagger: StaggerMotion;
}

const range = (min: number, max: number, step = 1) => ({ min, max, step });
export const motionRanges = {
  timing: { intro: range(0, 30, 0.25), story: range(0.25, 180, 0.25), ending: range(0, 30, 0.25) },
  ranking: { positionDuration: range(0.05, 5, 0.05) },
  entity: { duration: range(0.05, 5, 0.05), distance: range(0, 100) },
  animation: { delay: range(0, 20, 0.05), duration: range(0.05, 20, 0.05), distance: range(0, 120), scale: range(25, 160) },
  stagger: { delay: range(0, 2, 0.05), duration: range(0.05, 10, 0.05) },
};

const entity = (): EntityMotion => ({ type: 'instant', duration: 0.25, easing: 'ease-out', distance: 18 });
const animation = (): ComponentAnimation => ({ type: 'none', delay: 0, duration: 0.5, easing: 'ease-in-out',
  direction: 'left', distance: 24, scale: 80 });
const pair = (): ComponentMotion => ({ entrance: animation(), exit: animation() });
const stagger = (): Stagger => ({ enabled: false, delay: 0.1, duration: 0.4, direction: 'top', easing: 'ease-out' });
export const defaultMotion: MotionSettings = {
  timing: { intro: 2, story: 24, ending: 2 },
  ranking: { position: 'smooth', positionDuration: 0.15, positionEasing: 'ease-in-out', sampling: 'linear',
    entry: entity(), exit: entity() },
  components: { brand: pair(), editorial: pair(), time: pair(), ranking: pair(), source: pair() },
  stagger: { entrance: stagger(), exit: stagger() },
};

export function legacyMotion(duration = 24): MotionSettings {
  return { ...defaultMotion, timing: { intro: 0, story: duration, ending: 0 },
    ranking: { ...defaultMotion.ranking, position: 'legacy' } };
}

type Test = (value: unknown) => boolean;
function shape(value: unknown, fields: Record<string, Test>, path: string): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== Object.keys(fields).length) {
    throw new Error(`Invalid motion.${path}.`);
  }
  for (const [key, test] of Object.entries(fields)) {
    if (!Object.hasOwn(value, key) || !test(Reflect.get(value, key))) throw new Error(`Invalid motion.${path}.${key}.`);
  }
  return true;
}

const oneOf = (...values: unknown[]): Test => value => values.includes(value);
const easing = oneOf(...easings);
function nums(ranges: Record<string, { min: number; max: number; step: number }>) {
  return Object.fromEntries(Object.entries(ranges).map(([key, spec]) => [key, (value: unknown) => isCreativeNumber(value, spec)]));
}
const testEntity = (value: unknown) => shape(value, {
  ...nums(motionRanges.entity), easing, type: oneOf('instant', 'fade', 'slide', 'slideFade'),
}, 'entity');
const testAnimation = (value: unknown, entrance: boolean) => shape(value, {
  ...nums(motionRanges.animation), easing, direction: oneOf('left', 'right', 'up', 'down'),
  type: oneOf('none', 'fade', 'slide', 'scale', ...(entrance ? ['reveal'] : [])),
}, entrance ? 'entrance' : 'exit');
const testStagger = (value: unknown) => shape(value, {
  ...nums(motionRanges.stagger), easing, enabled: oneOf(true, false), direction: oneOf('top', 'bottom'),
}, 'row stagger');

export function assertMotion(value: unknown): asserts value is MotionSettings {
  shape(value, {
    timing: timing => shape(timing, nums(motionRanges.timing), 'timing'),
    ranking: ranking => shape(ranking, {
      ...nums(motionRanges.ranking), position: oneOf('instant', 'smooth', 'legacy'), positionEasing: easing,
      sampling: oneOf('linear', 'step'), entry: testEntity, exit: testEntity,
    }, 'ranking'),
    components: components => shape(components, Object.fromEntries(motionComponents.map(id => [id, (motion: unknown) =>
      shape(motion, { entrance: v => testAnimation(v, true), exit: v => testAnimation(v, false) }, id)])), 'components'),
    stagger: settings => shape(settings, { entrance: testStagger, exit: testStagger }, 'stagger'),
  }, 'settings');
}
