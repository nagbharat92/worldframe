import { useId, useState, type ReactNode } from 'react';
import { alignments, arrangements, barColorModes, creativeRanges, identityModes, isCreativeNumber, snapNumber,
  type NumberSpec, type RankingCreative } from '../../components/ranking/creative';

type Group = Exclude<keyof RankingCreative, 'schemaVersion'>;
type Update = <G extends Group, K extends keyof RankingCreative[G]>(group: G, key: K, value: RankingCreative[G][K]) => void;
interface ControlProps {
  creative: RankingCreative;
  update: Update;
}

function PropertyGroup({ title, children, expanded = false }: { title: string; children: ReactNode; expanded?: boolean }) {
  return <details className="property-group" open={expanded}><summary>{title}</summary><div>{children}</div></details>;
}

function NumberControl({ label, value, spec, onChange, unit }: {
  label: string; value: number; spec: NumberSpec; onChange: (value: number) => void; unit?: string;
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
      <input id={slider} type="range" {...spec} value={value}
        aria-valuetext={unit ? `${value}${unit}` : undefined}
        onChange={event => { setDraft(null); onChange(event.currentTarget.valueAsNumber); }} />
    </div>
  );
}

function Segmented<T extends string>({ label, options, labels, value, onChange }: {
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

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="property-toggle">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={event => onChange(event.currentTarget.checked)} />
    </label>
  );
}

function ColorControl({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="property-color">
      <span>{label}</span>
      <input type="color" value={value} onInput={event => onChange(event.currentTarget.value)} />
    </label>
  );
}

const alignmentLabels = ['Start', 'Center', 'End'];

export function LayoutControls({ creative, update }: ControlProps) {
  const { layout, visibility, identity } = creative;
  const layoutNumber = (label: string, key: keyof typeof creativeRanges.layout) => (
    <NumberControl label={label} value={layout[key]} spec={creativeRanges.layout[key]}
      onChange={value => update('layout', key, value)} />
  );
  const identityNumber = (label: string, key: keyof typeof creativeRanges.identity) => (
    <NumberControl label={label} value={identity[key]} spec={creativeRanges.identity[key]}
      onChange={value => update('identity', key, value)} />
  );
  const toggle = (label: string, key: keyof typeof visibility) => (
    <Toggle label={label} checked={visibility[key]} onChange={value => update('visibility', key, value)} />
  );
  return (
    <div className="creative-properties">
      <PropertyGroup title="Composition" expanded>
        {layoutNumber('Horizontal padding', 'horizontalPadding')}
        {layoutNumber('Vertical padding', 'verticalPadding')}
        {layoutNumber('Visible ranking rows', 'visibleRows')}
        {layoutNumber('Section spacing', 'sectionSpacing')}
      </PropertyGroup>
      <PropertyGroup title="Ranking rows" expanded>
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

export function StyleControls({ creative, update }: ControlProps) {
  const { style, typography, visibility } = creative;
  const colorControl = (label: string, key: 'backgroundColor' | 'primaryTextColor' | 'secondaryTextColor' | 'barColor' | 'trackColor') => (
    <ColorControl label={label} value={style[key]} onChange={value => update('style', key, value)} />
  );
  const typeControl = (label: string, key: keyof typeof typography) => (
    <NumberControl label={label} value={typography[key]} spec={creativeRanges.typography[key]}
      onChange={value => update('typography', key, value)} />
  );
  return (
    <div className="creative-properties">
      <PropertyGroup title="Composition appearance" expanded>
        {colorControl('Background color', 'backgroundColor')}
        {colorControl('Primary text color', 'primaryTextColor')}
        {colorControl('Secondary text color', 'secondaryTextColor')}
      </PropertyGroup>
      <PropertyGroup title="Bars" expanded>
        <Segmented label="Bar color mode" options={barColorModes} labels={['Uniform', 'By entity']}
          value={style.barColorMode} onChange={value => update('style', 'barColorMode', value)} />
        {style.barColorMode === 'uniform' && colorControl('Single bar color', 'barColor')}
        <NumberControl label="Bar corner radius" value={style.barCornerRadius} spec={creativeRanges.style.barCornerRadius}
          onChange={value => update('style', 'barCornerRadius', value)} />
        {visibility.track && (
          <>
            {colorControl('Background track color', 'trackColor')}
            <NumberControl label="Background track opacity" value={style.trackOpacity} spec={creativeRanges.style.trackOpacity}
              unit="%" onChange={value => update('style', 'trackOpacity', value)} />
          </>
        )}
      </PropertyGroup>
      <PropertyGroup title="Typography">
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
