import { useId, useState, type ReactNode } from 'react';
import { componentIds, componentLabels, type ComponentId } from '../../components/composition/creative';
import type { NumberSpec } from '../../components/ranking/creative';
import { ease, totalDuration } from '../../motion/evaluate';
import { defaultMotion, easings, motionRanges, type ComponentAnimation, type Easing, type EntityMotion,
  type MotionSettings, type Stagger } from '../../motion/settings';
import { NumberControl, Segmented, Toggle } from './CreativeControls';
import './MotionControls.css';

type Timing = MotionSettings['timing'];
type Ranking = MotionSettings['ranking'];
type AnimationPhase = 'entrance' | 'exit';

const phaseNames = { intro: 'Intro', story: 'Story', ending: 'Ending' } as const;
const phases = ['intro', 'story', 'ending'] as const;
const seconds = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 });
const formatDuration = (duration: number) => `${seconds.format(duration)} s`;

export function EpisodePhaseStrip({ timing, compact = false }: { timing: Timing; compact?: boolean }) {
  const total = totalDuration(timing);
  const description = phases.map(phase => `${phaseNames[phase]} ${formatDuration(timing[phase])}`).join(', ');
  const label = `Episode phases: ${description}. Total ${formatDuration(total)}.`;
  return (
    <div className={`episode-phase-strip${compact ? ' episode-phase-strip--compact' : ''}`}
      role="img" aria-label={label} title={compact ? label : undefined}>
      {!compact && <div className="episode-phase-total" aria-hidden="true">
        <span>Total duration</span><strong>{formatDuration(total)}</strong>
      </div>}
      <div className="episode-phase-track" aria-hidden="true">
        {phases.filter(phase => timing[phase] > 0).map(phase => (
          <span key={phase} data-phase={phase} style={{ flexGrow: timing[phase] }} />
        ))}
      </div>
      {!compact && <div className="episode-phase-legend" aria-hidden="true">
        {phases.map(phase => (
          <div key={phase}>
            <span className="episode-phase-key" data-phase={phase} />
            <span>{phaseNames[phase]} <strong>{formatDuration(timing[phase])}</strong></span>
          </div>
        ))}
      </div>}
    </div>
  );
}

function MotionGroup({ title, children, expanded = false }: {
  title: string; children: ReactNode; expanded?: boolean;
}) {
  const heading = useId();
  return (
    <details className="property-group" aria-labelledby={heading} open={expanded}>
      <summary id={heading}>{title}</summary>
      <div>{children}</div>
    </details>
  );
}

function MotionSelect<T extends string>({ label, options, labels, value, onChange }: {
  label: string; options: readonly T[]; labels: Readonly<Record<T, string>>; value: T; onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="motion-select">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={event => {
        const next = options.find(option => option === event.currentTarget.value);
        if (next !== undefined) onChange(next);
      }}>
        {options.map(option => <option key={option} value={option}>{labels[option]}</option>)}
      </select>
    </div>
  );
}

function numberFields<Key extends string>(
  specs: Record<Key, NumberSpec>, values: Record<NoInfer<Key>, number>, defaults: Record<NoInfer<Key>, number>,
  change: (key: NoInfer<Key>, value: number) => void,
) {
  return (key: Key, label: string, unit?: string) => (
    <NumberControl key={key} label={label} value={values[key]} resetValue={defaults[key]} spec={specs[key]}
      onChange={value => change(key, value)} unit={unit} />
  );
}

const easingLabels: Record<Easing, string> = {
  linear: 'Linear', 'ease-in': 'Ease in', 'ease-out': 'Ease out', 'ease-in-out': 'Ease in-out',
};
const easingCurves = Object.fromEntries(easings.map(easing => [easing,
  Array.from({ length: 25 }, (_, sample) => {
    const progress = sample / 24;
    return `${2 + 44 * progress},${21 - 18 * ease(easing, progress)}`;
  }).join(' '),
]));

function EasingControl({ label, value, onChange }: { label: string; value: Easing; onChange: (value: Easing) => void }) {
  return (
    <div className="motion-easing">
      <MotionSelect label={label} options={easings} labels={easingLabels} value={value} onChange={onChange} />
      <svg viewBox="0 0 48 24" aria-hidden="true" focusable="false">
        <path className="motion-easing-axis" d="M2 3v18h44" fill="none" />
        <polyline points={easingCurves[value]} fill="none" />
      </svg>
    </div>
  );
}

const entityTypes = ['instant', 'fade', 'slide', 'slideFade'] as const;
const entityTypeLabels = { instant: 'Instant', fade: 'Fade', slide: 'Slide', slideFade: 'Slide + fade' };

function EntityControls({ phase, value, defaults, onChange }: {
  phase: 'Entry' | 'Exit'; value: EntityMotion; defaults: EntityMotion; onChange: (patch: Partial<EntityMotion>) => void;
}) {
  const number = numberFields(motionRanges.entity, value, defaults, (key, next) => onChange({ [key]: next }));
  return (
    <fieldset className="motion-fields">
      <legend>Entity {phase.toLowerCase()}</legend>
      <MotionSelect label={`${phase} transition`} options={entityTypes} labels={entityTypeLabels}
        value={value.type} onChange={type => onChange({ type })} />
      {value.type !== 'instant' && <>
        {number('duration', `${phase} duration`, 's')}
        <EasingControl label={`${phase} easing`} value={value.easing} onChange={easing => onChange({ easing })} />
        {(value.type === 'slide' || value.type === 'slideFade') && number('distance', `${phase} distance`, 'px')}
      </>}
    </fieldset>
  );
}

const currentPositions = ['instant', 'smooth'] as const;
const legacyPositions = ['instant', 'smooth', 'legacy'] as const;
const positionLabels: Record<Ranking['position'], string> = { instant: 'Instant', smooth: 'Smooth', legacy: 'Legacy smooth' };
const samplingModes = ['linear', 'step'] as const;
const samplingLabels = ['Linear', 'Step'] as const;

function RankingControls({ value, onChange }: { value: Ranking; onChange: (patch: Partial<Ranking>) => void }) {
  const defaults = defaultMotion.ranking;
  const positions = value.position === 'legacy' ? legacyPositions : currentPositions;
  return (
    <>
      <Segmented label="Position transition" options={positions} labels={positions.map(position => positionLabels[position])}
        value={value.position} onChange={position => onChange({ position })} />
      {value.position === 'smooth' && <>
        <NumberControl label="Position duration" value={value.positionDuration} resetValue={defaults.positionDuration}
          spec={motionRanges.ranking.positionDuration} unit="s" onChange={positionDuration => onChange({ positionDuration })} />
        <EasingControl label="Position easing" value={value.positionEasing} onChange={positionEasing => onChange({ positionEasing })} />
      </>}
      <fieldset className="motion-fields">
        <legend>Value sampling</legend>
        <p className="control-hint">
          Bars and numbers share one sample. {value.sampling === 'linear'
            ? 'Both blend adjacent years.' : 'Both hold each year’s value.'} Changing either control updates both.
        </p>
        <Segmented label="Bar sampling" options={samplingModes} labels={samplingLabels}
          value={value.sampling} onChange={sampling => onChange({ sampling })} />
        <Segmented label="Numerical value sampling" options={samplingModes} labels={samplingLabels}
          value={value.sampling} onChange={sampling => onChange({ sampling })} />
      </fieldset>
      <EntityControls phase="Entry" value={value.entry} defaults={defaults.entry}
        onChange={patch => onChange({ entry: { ...value.entry, ...patch } })} />
      <EntityControls phase="Exit" value={value.exit} defaults={defaults.exit}
        onChange={patch => onChange({ exit: { ...value.exit, ...patch } })} />
    </>
  );
}

const exitAnimationTypes = ['none', 'fade', 'slide', 'scale'] as const;
const entranceAnimationTypes = [...exitAnimationTypes, 'reveal'] as const;
const animationLabels = { none: 'None', fade: 'Fade', slide: 'Slide', scale: 'Scale', reveal: 'Reveal' };
const animationDirections = ['left', 'right', 'up', 'down'] as const;
const animationDirectionLabels = { left: 'Left', right: 'Right', up: 'Up', down: 'Down' };
const animationPhases = ['entrance', 'exit'] as const;
const animationPhaseNames = { entrance: 'Entrance', exit: 'Exit' };

function AnimationControls({ phase, value, defaults, onChange }: {
  phase: AnimationPhase; value: ComponentAnimation; defaults: ComponentAnimation;
  onChange: (patch: Partial<ComponentAnimation>) => void;
}) {
  const name = animationPhaseNames[phase];
  const number = numberFields(motionRanges.animation, value, defaults, (key, next) => onChange({ [key]: next }));
  return (
    <fieldset className="motion-fields">
      <legend>Component {phase}</legend>
      <MotionSelect label={`${name} animation`} options={phase === 'entrance' ? entranceAnimationTypes : exitAnimationTypes}
        labels={animationLabels}
        value={value.type} onChange={type => onChange({ type })} />
      {value.type !== 'none' && <>
        {number('delay', `${name} delay`, 's')}
        {number('duration', `${name} duration`, 's')}
        <EasingControl label={`${name} easing`} value={value.easing} onChange={easing => onChange({ easing })} />
        {(value.type === 'slide' || value.type === 'reveal') && (
          <MotionSelect label={`${name} direction`} options={animationDirections} labels={animationDirectionLabels}
            value={value.direction} onChange={direction => onChange({ direction })} />
        )}
        {value.type === 'slide' && number('distance', `${name} distance`, 'px')}
        {value.type === 'scale' && number('scale', `${name} scale`, '%')}
      </>}
    </fieldset>
  );
}

const staggerDirections = ['top', 'bottom'] as const;
const staggerDirectionLabels = { top: 'Top', bottom: 'Bottom' };

function StaggerControls({ phase, value, defaults, onChange }: {
  phase: AnimationPhase; value: Stagger; defaults: Stagger; onChange: (patch: Partial<Stagger>) => void;
}) {
  const name = `Row ${phase}`;
  const number = numberFields(motionRanges.stagger, value, defaults, (key, next) => onChange({ [key]: next }));
  return (
    <fieldset className="motion-fields">
      <legend>{name} stagger</legend>
      <Toggle label={`Stagger row ${phase === 'entrance' ? 'entrances' : 'exits'}`}
        checked={value.enabled} onChange={enabled => onChange({ enabled })} />
      {value.enabled && <>
        {number('delay', `${name} delay`, 's')}
        {number('duration', `${name} duration`, 's')}
        <MotionSelect label={`${name} direction`} options={staggerDirections} labels={staggerDirectionLabels}
          value={value.direction} onChange={direction => onChange({ direction })} />
        <EasingControl label={`${name} easing`} value={value.easing} onChange={easing => onChange({ easing })} />
      </>}
    </fieldset>
  );
}

export function MotionControls({ motion, onChange, onReset }: {
  motion: MotionSettings; onChange: (motion: MotionSettings) => void; onReset: () => void;
}) {
  const [component, setComponent] = useState<ComponentId>('ranking');
  const timingNumber = numberFields(motionRanges.timing, motion.timing, defaultMotion.timing,
    (phase, value) => onChange({ ...motion, timing: { ...motion.timing, [phase]: value } }));

  function updateAnimation(phase: AnimationPhase, patch: Partial<ComponentAnimation>) {
    const current = motion.components[component];
    onChange({
      ...motion,
      components: { ...motion.components, [component]: { ...current, [phase]: { ...current[phase], ...patch } } },
    });
  }

  function updateStagger(phase: AnimationPhase, patch: Partial<Stagger>) {
    onChange({ ...motion, stagger: { ...motion.stagger, [phase]: { ...motion.stagger[phase], ...patch } } });
  }

  return (
    <div className="motion-inspector">
      <MotionGroup title="Episode timing" expanded>
        <EpisodePhaseStrip timing={motion.timing} />
        {phases.map(phase => timingNumber(phase, `${phaseNames[phase]} duration`, 's'))}
      </MotionGroup>
      <MotionGroup title="Ranking transitions">
        <RankingControls value={motion.ranking} onChange={patch => onChange({ ...motion, ranking: { ...motion.ranking, ...patch } })} />
      </MotionGroup>
      <MotionGroup title="Component choreography">
        <MotionSelect label="Motion component" options={componentIds} labels={componentLabels} value={component}
          onChange={setComponent} />
        {component === 'source' && <p className="control-hint">
          Animations only affect the separator. Required source credit stays visible.
        </p>}
        {animationPhases.map(phase => (
          <AnimationControls key={`${component}-${phase}`} phase={phase} value={motion.components[component][phase]}
            defaults={defaultMotion.components[component][phase]} onChange={patch => updateAnimation(phase, patch)} />
        ))}
        {component === 'ranking' && <p className="control-hint">Stagger delay is the time between rows.</p>}
        {component === 'ranking' && animationPhases.map(phase => (
          <StaggerControls key={phase} phase={phase} value={motion.stagger[phase]}
            defaults={defaultMotion.stagger[phase]} onChange={patch => updateStagger(phase, patch)} />
        ))}
      </MotionGroup>
      <div className="motion-reset">
        <button type="button" className="panel-button" onClick={onReset}>Reset motion</button>
      </div>
    </div>
  );
}
