import { useId, useState, type ReactNode } from 'react';
import type { CompositionCreative } from '../../components/composition/creative';
import { alignments, arrangements, barColorModes, creativeRanges, defaultRankingCreative, identityModes,
  isCreativeNumber, snapNumber, type NumberSpec } from '../../components/ranking/creative';
import { ResettableSlider } from '../../workspace/ResettableSlider';

type RankingSettings = CompositionCreative['ranking'];
type Group = keyof RankingSettings;
export type UpdateRanking = <G extends Group, K extends keyof RankingSettings[G]>(
  group: G, key: K, value: RankingSettings[G][K],
) => void;
interface ControlProps {
  creative: RankingSettings;
  update: UpdateRanking;
}

function PropertyGroup({ title, children, expanded = false }: { title: string; children: ReactNode; expanded?: boolean }) {
  return <details className="property-group" open={expanded}><summary>{title}</summary><div>{children}</div></details>;
}

export function NumberControl({ label, value, resetValue, spec, onChange, unit }: {
  label: string; value: number; resetValue: number; spec: NumberSpec; onChange: (value: number) => void; unit?: string;
}) {
  const slider = useId();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="property-number">
      <div className="control-label">
        <label htmlFor={slider}>{label}</label>
        <div className="number-entry">
          <input type="number" aria-label={`${label} value`} {...spec} value={draft ?? value}
            onChange={event => {
              const next = event.currentTarget.valueAsNumber;
              if (isCreativeNumber(next, spec)) {
                setDraft(null);
                onChange(next);
              } else setDraft(event.currentTarget.value);
            }}
            onBlur={event => {
              const next = event.currentTarget.valueAsNumber;
              if (draft !== null && Number.isFinite(next)) onChange(snapNumber(next, spec));
              setDraft(null);
            }}
            onKeyDown={event => {
              if (event.key === 'Enter') event.currentTarget.blur();
              if (event.key === 'Escape') setDraft(null);
            }} />
          {unit && <span aria-hidden="true">{unit}</span>}
        </div>
      </div>
      <ResettableSlider id={slider} {...spec} value={value} resetValue={resetValue}
        aria-valuetext={unit ? `${value}${unit}` : undefined}
        onValueChange={next => { setDraft(null); onChange(next); }} />
    </div>
  );
}

export function Segmented<T extends string>({ label, options, labels, value, onChange }: {
  label: string; options: readonly T[]; labels: readonly string[]; value: T; onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="property-segmented">
      <legend>{label}</legend>
      <div className="property-segments">
        {options.map((option, index) => (
          <label key={option}>
            <input className="sr-only" type="radio" name={name} value={option} checked={value === option}
              onChange={() => onChange(option)} />
            <span>{labels[index]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="property-toggle">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={event => onChange(event.currentTarget.checked)} />
    </label>
  );
}

export function ColorControl({ label, value, onChange, describedBy }: {
  label: string; value: string; onChange: (value: string) => void; describedBy?: string;
}) {
  return (
    <label className="property-color">
      <span>{label}</span>
      <input type="color" value={value} aria-describedby={describedBy} onInput={event => onChange(event.currentTarget.value)} />
    </label>
  );
}

export function ColorOverrideControl({ label, value, inherited, inheritedDescription, onChange }: {
  label: string; value: string | null; inherited: string; inheritedDescription?: ReactNode; onChange: (value: string | null) => void;
}) {
  const descriptionId = useId();
  return (
    <div className="composition-color-override">
      <ColorControl label={label} value={value ?? inherited} onChange={onChange} describedBy={descriptionId} />
      <div className="composition-color-baseline">
        <span id={descriptionId}>
          {value === null ? 'Inherited: ' : 'Override · Inherited: '}
          {inheritedDescription ?? <code>{inherited}</code>}
        </span>
        <button type="button" className="composition-small-button" disabled={value === null}
          aria-label={`Reset ${label.toLowerCase()} to inherited`} onClick={() => onChange(null)}>Reset</button>
      </div>
    </div>
  );
}

export const alignmentLabels = ['Start', 'Center', 'End'];

export function RankingLayoutControls({ creative, update }: ControlProps) {
  const { layout, visibility, identity } = creative;
  const layoutNumber = (label: string, key: keyof typeof creativeRanges.layout & keyof typeof layout) => (
    <NumberControl label={label} value={layout[key]} resetValue={defaultRankingCreative.layout[key]} spec={creativeRanges.layout[key]}
      onChange={value => update('layout', key, value)} />
  );
  const identityNumber = (label: string, key: keyof typeof creativeRanges.identity) => (
    <NumberControl label={label} value={identity[key]} resetValue={defaultRankingCreative.identity[key]} spec={creativeRanges.identity[key]}
      onChange={value => update('identity', key, value)} />
  );
  const toggle = (label: string, key: keyof typeof visibility) => (
    <Toggle label={label} checked={visibility[key]} onChange={value => update('visibility', key, value)} />
  );
  return (
    <div className="creative-properties">
      <PropertyGroup title="Ranking rows" expanded>
        {layoutNumber('Visible ranking rows', 'visibleRows')}
        <Segmented label="Row arrangement" options={arrangements} labels={['Above bar', 'Inside bar', 'Before bar']}
          value={layout.arrangement} onChange={value => update('layout', 'arrangement', value)} />
        {layoutNumber('Row spacing', 'rowSpacing')}
        {layoutNumber('Bar height', 'barHeight')}
        {layoutNumber('Internal spacing', 'internalSpacing')}
        <Segmented label="Label alignment" options={alignments} labels={alignmentLabels}
          value={layout.labelAlignment} onChange={value => update('layout', 'labelAlignment', value)} />
        <Segmented label="Value alignment" options={alignments} labels={alignmentLabels}
          value={layout.valueAlignment} onChange={value => update('layout', 'valueAlignment', value)} />
      </PropertyGroup>
      <PropertyGroup title="Visibility">
        {toggle('Rank position', 'rank')}
        {toggle('Entity identity', 'identity')}
        {toggle('Entity name', 'name')}
        {toggle('Numerical value', 'value')}
        {toggle('Background track', 'track')}
      </PropertyGroup>
      <PropertyGroup title="Identity">
        <Segmented label="Identity mode" options={identityModes} labels={['None', 'Flag']}
          value={identity.mode} onChange={value => update('identity', 'mode', value)} />
        {identity.mode === 'flag' && (
          <>
            {identityNumber('Identity size', 'size')}
            {identityNumber('Identity corner radius', 'cornerRadius')}
            {identityNumber('Identity spacing', 'spacing')}
          </>
        )}
      </PropertyGroup>
    </div>
  );
}

type LocalColor = 'primaryTextColor' | 'secondaryTextColor' | 'barColor' | 'trackColor';

export function RankingStyleControls({ creative, update, inherited }: ControlProps & { inherited: Record<LocalColor, string> }) {
  const { style, typography, visibility } = creative;
  const colorControl = (label: string, key: LocalColor) => (
    <ColorOverrideControl label={label} value={style[key]} inherited={inherited[key]} onChange={value => update('style', key, value)} />
  );
  const typeControl = (label: string, key: keyof typeof typography) => (
    <NumberControl label={label} value={typography[key]} resetValue={defaultRankingCreative.typography[key]}
      spec={creativeRanges.typography[key]}
      onChange={value => update('typography', key, value)} />
  );
  return (
    <div className="creative-properties">
      <PropertyGroup title="Bars" expanded>
        <Segmented label="Bar color mode" options={barColorModes} labels={['Uniform', 'By entity']}
          value={style.barColorMode} onChange={value => update('style', 'barColorMode', value)} />
        {style.barColorMode === 'uniform' && colorControl('Single bar color', 'barColor')}
        <NumberControl label="Bar corner radius" value={style.barCornerRadius}
          resetValue={defaultRankingCreative.style.barCornerRadius} spec={creativeRanges.style.barCornerRadius}
          onChange={value => update('style', 'barCornerRadius', value)} />
        {visibility.track && (
          <>
            {colorControl('Background track color', 'trackColor')}
            <NumberControl label="Background track opacity" value={style.trackOpacity}
              resetValue={defaultRankingCreative.style.trackOpacity} spec={creativeRanges.style.trackOpacity}
              unit="%" onChange={value => update('style', 'trackOpacity', value)} />
          </>
        )}
      </PropertyGroup>
      <PropertyGroup title="Typography">
        {colorControl('Primary text color override', 'primaryTextColor')}
        {colorControl('Secondary text color override', 'secondaryTextColor')}
        {typeControl('Entity name size', 'nameSize')}
        {typeControl('Entity name weight', 'nameWeight')}
        {typeControl('Numerical value size', 'valueSize')}
        {typeControl('Numerical value weight', 'valueWeight')}
        {typeControl('Rank indicator size', 'rankSize')}
        {typeControl('Rank indicator weight', 'rankWeight')}
      </PropertyGroup>
    </div>
  );
}
