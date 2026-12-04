import { useId, useState, type ReactNode } from 'react';
import type { NumberSpec } from '../components/ranking/creative';
import { alignmentLabels, ColorControl, NumberControl, Segmented, Toggle } from '../labs/ranking/CreativeControls';
import {
  brandBounds, colorRoles, typographyRoles,
  type ColorRole, type FontId, type Form, type Palette, type Treatment, type Typography, type TypographyRole,
} from './assets';
import { formSeeds, treatmentSeeds, typeSeeds } from './seeds';
import './brand-controls.css';

const colorRoleLabels: Record<ColorRole, string> = {
  background: 'Background',
  foreground: 'Foreground',
  secondaryForeground: 'Secondary foreground',
  primaryAccent: 'Primary accent',
  secondaryAccent: 'Secondary accent',
  dataFill: 'Data fill',
  dataTrack: 'Data track',
  highlight: 'Highlight',
  stickerSurface: 'Sticker surface',
  stickerForeground: 'Sticker foreground',
  subtleSurface: 'Subtle surface',
  divider: 'Divider',
};

const typographyRoleLabels: Record<TypographyRole, string> = {
  display: 'Display',
  section: 'Section',
  supporting: 'Supporting',
  entity: 'Entity',
  value: 'Value',
  time: 'Time',
  attribution: 'Attribution',
  signature: 'Signature',
};

function InspectorCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="brand-inspector-card property-group" open>
      <summary>{title}</summary>
      <div className="brand-inspector-fields">{children}</div>
    </details>
  );
}

function RoleSelect<T extends string>({ label, roles, labels, value, onChange }: {
  label: string;
  roles: readonly T[];
  labels: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <label className="brand-inspector-select">
      <span>{label}</span>
      <select value={value} onChange={event => {
        const role = roles.find(option => option === event.currentTarget.value);
        if (role !== undefined) onChange(role);
      }}>
        {roles.map(role => <option key={role} value={role}>{labels[role]}</option>)}
      </select>
    </label>
  );
}

function ColorRoleSelect(props: { label: string; value: ColorRole; onChange: (value: ColorRole) => void }) {
  return <RoleSelect {...props} roles={colorRoles} labels={colorRoleLabels} />;
}

type ContrastCheck = { label: string; ratio: number; threshold: number };

function ContrastChecks({ checks }: { checks: readonly ContrastCheck[] }) {
  const warningCount = checks.filter(({ ratio, threshold }) => ratio < threshold).length;
  return (
    <InspectorCard title="Contrast checks">
      {checks.length === 0 ? <p className="brand-inspector-note">No contrast checks available.</p> : (
        <>
          <p className="brand-inspector-note" aria-live="polite">
            {warningCount === 0 ? 'All contrast checks meet their thresholds.'
              : `${warningCount} of ${checks.length} contrast checks below threshold.`}
          </p>
          <ul className="brand-inspector-contrast" role="list">
            {checks.map(({ label, ratio, threshold }) => {
              const below = ratio < threshold;
              const measured = ratio.toFixed(2);
              // Preserve precision if rounding would contradict the threshold result.
              const shownRatio = below === (Number(measured) < threshold) ? measured : String(ratio);
              return (
                <li key={label} data-warning={below}>
                  <span>{label}</span>
                  <span className="brand-inspector-ratio">{shownRatio}:1 <span>(min {threshold}:1)</span></span>
                  <span className="brand-inspector-result">{below ? 'Below threshold' : 'Meets threshold'}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </InspectorCard>
  );
}

export function PaletteControls({ value, onChange, contrast, showSwatches, onSwatches, mobile, onMobile, disabled }: {
  value: Palette;
  onChange: (value: Palette) => void;
  contrast: readonly ContrastCheck[];
  showSwatches: boolean;
  onSwatches: (value: boolean) => void;
  mobile: boolean;
  onMobile: (value: boolean) => void;
  disabled?: boolean;
}) {
  const [role, setRole] = useState<ColorRole>('background');
  const hexId = useId();
  return (
    <>
      <InspectorCard title="Palette">
        <ColorRoleSelect label="Palette role" value={role} onChange={setRole} />
        <fieldset className="brand-inspector-color" disabled={disabled}>
          <ColorControl label={`${colorRoleLabels[role]} color`} value={value[role]} describedBy={hexId}
            onChange={color => onChange({ ...value, [role]: color })} />
          <code id={hexId}>{value[role]}</code>
        </fieldset>
      </InspectorCard>
      <InspectorCard title="Preview options">
        <Toggle label="Show swatches" checked={showSwatches} onChange={onSwatches} />
        <Toggle label="Mobile preview" checked={mobile} onChange={onMobile} />
      </InspectorCard>
      <ContrastChecks checks={contrast} />
    </>
  );
}

type EditProps<T> = {
  value: T;
  onChange: (value: T) => void;
  resetValue?: T;
};

type NumberKey<T> = { [K in keyof T]-?: T[K] extends number ? K : never }[keyof T];

function numericFields<T extends Record<NumberKey<T>, number>>(
  value: T, resetValue: T, ranges: Record<NumberKey<T>, NumberSpec>, onChange: (value: T) => void,
) {
  return (key: NumberKey<T>, label: string, unit?: string) => (
    <NumberControl label={label} value={value[key]} resetValue={resetValue[key]} spec={ranges[key]} unit={unit}
      onChange={number => onChange({ ...value, [key]: number })} />
  );
}

const fonts = ['fraunces', 'manrope'] as const;
const alignments = ['start', 'center', 'end'] as const;
const treatments = ['plain', 'sticker', 'highlight', 'outline', 'mixed'] as const;

const range = (bounds: Pick<NumberSpec, 'min' | 'max'>, step: number): NumberSpec => ({ ...bounds, step });
const typeRanges = {
  size: range(brandBounds.typography.size, 0.1),
  lineHeight: range(brandBounds.typography.lineHeight, 0.01),
  letterSpacing: range(brandBounds.typography.letterSpacing, 0.1),
  width: range(brandBounds.typography.width, 0.1),
};
const treatmentRanges = {
  padding: range(brandBounds.treatment.padding, 0.1),
  outline: range(brandBounds.treatment.outline, 0.1),
  rotation: range(brandBounds.treatment.rotation, 0.1),
};
const formRanges = {
  radius: range(brandBounds.form.radius, 0.1),
  proportion: range(brandBounds.form.proportion, 0.01),
  strokeWidth: range(brandBounds.form.strokeWidth, 0.1),
  padding: range(brandBounds.form.padding, 0.1),
  spacing: range(brandBounds.form.spacing, 0.1),
};

function fontWeight(weight: number, font: FontId) {
  const { min, max } = brandBounds.fontWeight[font];
  return Math.min(max, Math.max(min, weight));
}

export function TypographyControls({ value, onChange, resetValue = typeSeeds[0].value }: EditProps<Typography>) {
  const [role, setRole] = useState<TypographyRole>('display');
  const settings = value[role];
  const update = (settings: Typography[TypographyRole]) => onChange({ ...value, [role]: settings });
  const reset = { ...resetValue[role], weight: fontWeight(resetValue[role].weight, settings.font) };
  const number = numericFields(settings, reset, { ...typeRanges, weight: range(brandBounds.fontWeight[settings.font], 1) }, update);
  return (
    <InspectorCard title="Typography">
      <RoleSelect label="Typography role" roles={typographyRoles} labels={typographyRoleLabels} value={role} onChange={setRole} />
      <div className="brand-inspector-fields" key={role}>
        <Segmented label="Typeface" options={fonts} labels={['Fraunces', 'Manrope']} value={settings.font}
          onChange={font => update({ ...settings, font, weight: fontWeight(settings.weight, font) })} />
        {number('weight', 'Weight')}
        {number('size', 'Size', 'px')}
        {number('lineHeight', 'Line-height multiplier', '×')}
        {number('letterSpacing', 'Letter spacing', 'px')}
        <Segmented label="Alignment" options={alignments} labels={alignmentLabels} value={settings.alignment}
          onChange={alignment => update({ ...settings, alignment })} />
        {number('width', 'Max width', 'px')}
        <ColorRoleSelect label="Text color role" value={settings.color} onChange={color => update({ ...settings, color })} />
        <Toggle label="Wrap text" checked={settings.wrap} onChange={wrap => update({ ...settings, wrap })} />
        <Toggle label="Tabular numerals" checked={settings.tabular} onChange={tabular => update({ ...settings, tabular })} />
      </div>
    </InspectorCard>
  );
}

export function TreatmentControls({ value, onChange, resetValue }: EditProps<Treatment>) {
  const reset = resetValue ?? treatmentSeeds.find(seed => seed.value.kind === value.kind)?.value ?? treatmentSeeds[0].value;
  const number = numericFields(value, reset, treatmentRanges, onChange);
  return (
    <InspectorCard title="Treatment">
      <Segmented label="Treatment kind" options={treatments} labels={['Plain', 'Sticker', 'Highlight', 'Outline', 'Mixed']}
        value={value.kind} onChange={kind => onChange({ ...value, kind })} />
      {value.kind === 'plain' ? (
        <p className="brand-inspector-note">Plain text uses the typography role’s color without decoration.</p>
      ) : (
        <>
          <ColorRoleSelect label="Treatment surface role" value={value.surface} onChange={surface => onChange({ ...value, surface })} />
          <ColorRoleSelect label="Treatment foreground role" value={value.foreground}
            onChange={foreground => onChange({ ...value, foreground })} />
          {number('padding', 'Treatment padding', 'px')}
          {number('outline', 'Outline width', 'px')}
          {number('rotation', 'Rotation', '°')}
        </>
      )}
    </InspectorCard>
  );
}

export function FormControls({ value, onChange, resetValue = formSeeds[0].value }: EditProps<Form>) {
  const number = numericFields(value, resetValue, formRanges, onChange);
  return (
    <InspectorCard title="Form">
      {number('radius', 'Corner radius', 'px')}
      {number('proportion', 'Proportion', '×')}
      {number('strokeWidth', 'Stroke width', 'px')}
      <ColorRoleSelect label="Stroke color role" value={value.stroke} onChange={stroke => onChange({ ...value, stroke })} />
      <ColorRoleSelect label="Fill color role" value={value.fill} onChange={fill => onChange({ ...value, fill })} />
      {number('padding', 'Form padding', 'px')}
      {number('spacing', 'Form spacing', 'px')}
    </InspectorCard>
  );
}
