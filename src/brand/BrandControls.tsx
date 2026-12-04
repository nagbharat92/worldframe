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

const directColorRoles = [
  'background', 'foreground', 'primaryAccent', 'secondaryAccent', 'stickerSurface',
] as const satisfies readonly ColorRole[];
const additionalColorRoles = colorRoles.filter(role => !directColorRoles.some(direct => direct === role));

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

function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="brand-control-disclosure property-group">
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
  const id = useId();
  return (
    <div className="brand-inspector-select">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={event => {
        const role = roles.find(option => option === event.currentTarget.value);
        if (role !== undefined) onChange(role);
      }}>
        {roles.map(role => <option key={role} value={role}>{labels[role]}</option>)}
      </select>
    </div>
  );
}

function ColorRoleSelect(props: { label: string; value: ColorRole; onChange: (value: ColorRole) => void }) {
  return <RoleSelect {...props} roles={colorRoles} labels={colorRoleLabels} />;
}

type ContrastCheck = { label: string; ratio: number; threshold: number };

function PaletteColor({ role, color, onChange }: { role: ColorRole; color: string; onChange: (color: string) => void }) {
  const hexId = useId();
  return (
    <div className="brand-inspector-color">
      <ColorControl label={colorRoleLabels[role]} value={color} describedBy={hexId} onChange={onChange} />
      <code id={hexId}>{color}</code>
    </div>
  );
}

function ContrastChecks({ checks }: { checks: readonly ContrastCheck[] }) {
  return (
    <Disclosure title="Contrast checks">
      {checks.length === 0 ? <p className="brand-inspector-note">No contrast checks available.</p> : (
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
      )}
    </Disclosure>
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
  const failures = contrast.filter(({ ratio, threshold }) => ratio < threshold);
  const colorField = (role: ColorRole) => (
    <PaletteColor key={role} role={role} color={value[role]} onChange={color => onChange({ ...value, [role]: color })} />
  );
  return (
    <div className="brand-controls brand-palette-controls">
      <div>
        <fieldset className="brand-palette-colors" aria-label="Palette colors" disabled={disabled}>
          {directColorRoles.map(colorField)}
        </fieldset>
        <div role="status">
          {failures.length > 0 && <p className="brand-inspector-note brand-contrast-warning">
            Low text contrast: {failures[0].label}{failures.length > 1 ? ` and ${failures.length - 1} more` : ''}.
          </p>}
        </div>
      </div>
      <Disclosure title="Additional color roles">
        <fieldset className="brand-palette-colors" aria-label="Additional palette colors" disabled={disabled}>
          {additionalColorRoles.map(colorField)}
        </fieldset>
      </Disclosure>
      <ContrastChecks checks={contrast} />
      <Disclosure title="Preview options">
        <Toggle label="Show swatches" checked={showSwatches} onChange={onSwatches} />
        <Toggle label="Mobile preview" checked={mobile} onChange={onMobile} />
      </Disclosure>
    </div>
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
const directTreatments = ['plain', 'sticker', 'highlight'] as const;
const treatmentLabels = { plain: 'Plain', sticker: 'Sticker', highlight: 'Highlight', outline: 'Outline', mixed: 'Mixed' };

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

function typographyNumbers(value: Typography[TypographyRole], reset: Typography[TypographyRole],
  onChange: (value: Typography[TypographyRole]) => void) {
  return numericFields(value, { ...reset, weight: fontWeight(reset.weight, value.font) },
    { ...typeRanges, weight: range(brandBounds.fontWeight[value.font], 1) }, onChange);
}

export function TypographyControls({ value, onChange, resetValue = typeSeeds[0].value }: EditProps<Typography>) {
  const [role, setRole] = useState<TypographyRole>('display');
  const settings = value[role];
  const update = (settings: Typography[TypographyRole]) => onChange({ ...value, [role]: settings });
  const number = typographyNumbers(settings, resetValue[role], update);
  const displayNumber = typographyNumbers(value.display, resetValue.display, display => onChange({ ...value, display }));
  return (
    <div className="brand-controls brand-typography-controls">
      {displayNumber('size', 'Display size', 'px')}
      {displayNumber('weight', 'Display weight')}
      <Disclosure title="Advanced typography">
        <RoleSelect label="Typography role" roles={typographyRoles} labels={typographyRoleLabels} value={role} onChange={setRole} />
        <div className="brand-inspector-fields" key={role}>
          <Segmented label="Typeface" options={fonts} labels={['Fraunces', 'Manrope']} value={settings.font}
            onChange={font => update({ ...settings, font, weight: fontWeight(settings.weight, font) })} />
          {role !== 'display' && <>
            {number('size', `${typographyRoleLabels[role]} size`, 'px')}
            {number('weight', `${typographyRoleLabels[role]} weight`)}
          </>}
          <Segmented label="Alignment" options={alignments} labels={alignmentLabels} value={settings.alignment}
            onChange={alignment => update({ ...settings, alignment })} />
          {number('letterSpacing', 'Letter spacing', 'px')}
          {number('lineHeight', 'Line-height multiplier', '×')}
          {number('width', 'Max width', 'px')}
          <Toggle label="Wrap text" checked={settings.wrap} onChange={wrap => update({ ...settings, wrap })} />
          <ColorRoleSelect label="Text color role" value={settings.color} onChange={color => update({ ...settings, color })} />
          <Toggle label="Tabular numerals" checked={settings.tabular} onChange={tabular => update({ ...settings, tabular })} />
        </div>
      </Disclosure>
    </div>
  );
}

export function TreatmentControls({ value, onChange, resetValue }: EditProps<Treatment>) {
  const name = useId();
  const advancedKindId = useId();
  const reset = resetValue ?? treatmentSeeds.find(seed => seed.value.kind === value.kind)?.value ?? treatmentSeeds[0].value;
  const number = numericFields(value, reset, treatmentRanges, onChange);
  const advancedKind = value.kind === 'outline' || value.kind === 'mixed' ? value.kind : '';
  const selectKind = (kind: Treatment['kind']) => onChange({ ...value, kind });
  return (
    <div className="brand-controls brand-treatment-controls">
      <fieldset className="property-segmented">
        <legend>Treatment kind</legend>
        <div className="brand-treatment-choices">
          {directTreatments.map(kind => (
            <label key={kind}>
              <input className="sr-only" type="radio" name={name} value={kind} checked={value.kind === kind}
                onChange={() => selectKind(kind)} />
              <span className="brand-treatment-choice">
                <span className="brand-treatment-sample" data-kind={kind} aria-hidden="true">Aa</span>
                {treatmentLabels[kind]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {value.kind === 'sticker' && number('padding', 'Sticker padding', 'px')}
      {advancedKind && <p className="brand-inspector-note">Current treatment: {treatmentLabels[advancedKind]}</p>}
      <Disclosure title="Advanced treatment">
        <div className="brand-inspector-select">
          <label htmlFor={advancedKindId}>Advanced kind</label>
          <select id={advancedKindId} value={advancedKind} onChange={event => {
            const kind = event.currentTarget.value;
            if (kind === 'outline' || kind === 'mixed') selectKind(kind);
          }}>
            <option value="" disabled>Choose an advanced kind</option>
            <option value="outline">{treatmentLabels.outline}</option>
            <option value="mixed">{treatmentLabels.mixed}</option>
          </select>
        </div>
        {value.kind !== 'plain' && <>
          <ColorRoleSelect label="Treatment surface role" value={value.surface} onChange={surface => onChange({ ...value, surface })} />
          <ColorRoleSelect label="Treatment foreground role" value={value.foreground}
            onChange={foreground => onChange({ ...value, foreground })} />
          {value.kind !== 'sticker' && number('padding', 'Treatment padding', 'px')}
          {number('outline', 'Outline width', 'px')}
          {number('rotation', 'Rotation', '°')}
        </>}
      </Disclosure>
    </div>
  );
}

export function FormControls({ value, onChange, resetValue = formSeeds[0].value }: EditProps<Form>) {
  const number = numericFields(value, resetValue, formRanges, onChange);
  return (
    <div className="brand-controls">
      <Disclosure title="Form">
        {number('radius', 'Corner radius', 'px')}
        {number('proportion', 'Proportion', '×')}
        {number('strokeWidth', 'Stroke width', 'px')}
        <ColorRoleSelect label="Stroke color role" value={value.stroke} onChange={stroke => onChange({ ...value, stroke })} />
        <ColorRoleSelect label="Fill color role" value={value.fill} onChange={fill => onChange({ ...value, fill })} />
        {number('padding', 'Form padding', 'px')}
        {number('spacing', 'Form spacing', 'px')}
      </Disclosure>
    </div>
  );
}
