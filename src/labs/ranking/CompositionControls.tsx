import { useId, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import {
  componentIds, componentLabels, compositionRanges, defaultCompositionCreative, fontFamilies, resolveRankingCreative, toneTrack,
  type ComponentId, type CompositionCreative,
} from '../../components/composition/creative';
import { alignments, snapNumber, type NumberSpec } from '../../components/ranking/creative';
import { contrastingText } from '../../components/ranking/rowLayout';
import {
  alignmentLabels, ColorControl, ColorOverrideControl, NumberControl, RankingLayoutControls, RankingStyleControls,
  Segmented, Toggle, type UpdateRanking,
} from './CreativeControls';
import './CompositionControls.css';

interface CompositionControlProps {
  creative: CompositionCreative;
  selected: ComponentId;
  select: (id: ComponentId) => void;
  setCreative: Dispatch<SetStateAction<CompositionCreative>>;
}

type SettingsGroup = 'tokens' | 'stack' | 'brand' | 'editorial' | 'time' | 'source';
type UpdateSettings = <G extends SettingsGroup, K extends keyof CompositionCreative[G]>(
  group: G, key: K, value: CompositionCreative[G][K],
) => void;
type StackComponent = CompositionCreative['stack']['components'][ComponentId];

const fontOptions = Object.keys(fontFamilies) as (keyof typeof fontFamilies)[];
const fontLabels: Record<keyof typeof fontFamilies, string> = { system: 'System', serif: 'Serif', mono: 'Mono' };
const treatmentOptions = ['text', 'icon', 'both'] as const;

function mixedColor(background: string, foreground: string, fraction: number) {
  return '#' + [1, 3, 5].map(index => {
    const base = parseInt(background.slice(index, index + 2), 16);
    const tint = parseInt(foreground.slice(index, index + 2), 16);
    return Math.round(base + (tint - base) * fraction).toString(16).padStart(2, '0');
  }).join('');
}

function inheritedTextColor(name: string, token: string, background: string) {
  const value = contrastingText(token, background);
  return {
    value,
    description: <>{name} <code>{value}</code>{value !== token && <> (token <code>{token}</code>)</>}</>,
  };
}

function updateSettings(setCreative: CompositionControlProps['setCreative']): UpdateSettings {
  return (group, key, value) => setCreative(current => ({
    ...current,
    [group]: { ...current[group], [key]: value },
  }));
}

function updateRanking(setCreative: CompositionControlProps['setCreative']): UpdateRanking {
  return (group, key, value) => setCreative(current => ({
    ...current,
    ranking: { ...current.ranking, [group]: { ...current.ranking[group], [key]: value } },
  }));
}

function updateStackComponent<K extends keyof StackComponent>(
  setCreative: CompositionControlProps['setCreative'], id: ComponentId, key: K, value: StackComponent[K],
) {
  if (id === 'source' && key === 'visible') return;
  setCreative(current => ({
    ...current,
    stack: {
      ...current.stack,
      components: {
        ...current.stack.components,
        [id]: { ...current.stack.components[id], [key]: value },
      },
    },
  }));
}

function numericFields<K extends string>(
  specs: Record<K, NumberSpec>, values: Record<NoInfer<K>, number>, defaults: Record<NoInfer<K>, number>,
  change: (key: NoInfer<K>, value: number) => void,
) {
  return (key: K, label: string, unit?: string) => (
    <NumberControl label={label} value={values[key]} resetValue={defaults[key]} spec={specs[key]}
      onChange={value => change(key, value)} unit={unit} />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const heading = useId();
  return (
    <section className="composition-inspector-section" aria-labelledby={heading}>
      <h3 id={heading}>{title}</h3>
      {children}
    </section>
  );
}

function ComponentOrder({ creative, selected, select, setCreative }: CompositionControlProps) {
  const { order, components } = creative.stack;
  const move = (id: ComponentId, delta: number) => {
    setCreative(current => {
      const currentOrder = current.stack.order;
      const index = currentOrder.indexOf(id);
      const next = index + delta;
      if (index < 0 || next < 0 || next >= currentOrder.length) return current;
      const reordered = [...currentOrder];
      [reordered[index], reordered[next]] = [reordered[next], reordered[index]];
      return { ...current, stack: { ...current.stack, order: reordered } };
    });
  };
  return (
    <ol className="composition-component-list" aria-label="Component order" role="list">
      {order.map((id, index) => {
        const label = componentLabels[id];
        const actionLabel = label.toLowerCase();
        const locked = id === 'source';
        return (
          <li className="composition-component-row" key={id} data-component-id={id} data-selected={id === selected}>
            <button type="button" className="composition-component-select" aria-pressed={id === selected}
              onClick={() => select(id)}>
              {label}
            </button>
            <input type="checkbox" className="composition-component-visibility"
              aria-label={locked ? `${label} (always visible)` : `Show ${actionLabel}`}
              title={locked ? 'Always visible' : `Show ${actionLabel}`}
              checked={locked || components[id].visible} disabled={locked}
              onChange={event => updateStackComponent(setCreative, id, 'visible', event.currentTarget.checked)} />
            <button type="button" className="composition-small-button composition-move"
              aria-label={`Move ${actionLabel} up`} title="Move up" disabled={index === 0} onClick={() => move(id, -1)}>
              <span aria-hidden="true">↑</span>
            </button>
            <button type="button" className="composition-small-button composition-move"
              aria-label={`Move ${actionLabel} down`} title="Move down" disabled={index === order.length - 1} onClick={() => move(id, 1)}>
              <span aria-hidden="true">↓</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function ComponentLayoutFields({ creative, selected, setCreative }: Omit<CompositionControlProps, 'select'>) {
  const update = updateSettings(setCreative);
  switch (selected) {
    case 'brand':
      return (
        <>
          <label className="composition-text-field">
            <span>Brand name</span>
            <input type="text" value={creative.brand.name} maxLength={48}
              onChange={event => update('brand', 'name', event.currentTarget.value)} />
          </label>
          <Segmented label="Brand treatment" options={treatmentOptions} labels={['Text', 'Icon', 'Both']}
            value={creative.brand.treatment} onChange={value => update('brand', 'treatment', value)} />
        </>
      );
    case 'editorial':
      return (
        <>
          <Toggle label="Show title" checked={creative.editorial.showTitle} onChange={value => update('editorial', 'showTitle', value)} />
          <Toggle label="Show subtitle" checked={creative.editorial.showSubtitle} onChange={value => update('editorial', 'showSubtitle', value)} />
        </>
      );
    case 'ranking':
      return <RankingLayoutControls creative={creative.ranking} update={updateRanking(setCreative)} />;
    case 'time':
      return (
        <>
          <Toggle label="Show progress bar" checked={creative.time.progress} onChange={value => update('time', 'progress', value)} />
          <Toggle label="Show endpoint year labels" checked={creative.time.yearLabels} onChange={value => update('time', 'yearLabels', value)} />
        </>
      );
    case 'source':
      return <Toggle label="Show separator" checked={creative.source.separator} onChange={value => update('source', 'separator', value)} />;
  }
}

export function CompositionLayoutControls(props: CompositionControlProps) {
  const { creative, selected, setCreative } = props;
  const update = updateSettings(setCreative);
  const { stack } = creative;
  const component = stack.components[selected];
  const { spacingBefore: gapSpec, ...stackSpecs } = compositionRanges.stack;
  const number = numericFields(stackSpecs, stack, defaultCompositionCreative.stack, (key, value) => update('stack', key, value));
  const resetGap = snapNumber(stack.spacing, gapSpec);
  return (
    <div className="composition-inspector">
      <Section title="Components">
        <ComponentOrder {...props} />
        <p className="composition-note">Source attribution is always visible.</p>
      </Section>
      <Section title="Composition layout">
        {number('horizontalPadding', 'Horizontal padding', 'px')}
        {number('verticalPadding', 'Vertical padding', 'px')}
        {number('spacing', 'Component spacing', 'px')}
      </Section>
      <Section title={`${componentLabels[selected]} layout`} key={selected}>
        {selected !== 'ranking' && (
          <Segmented label="Component alignment" options={alignments} labels={alignmentLabels}
            value={component.alignment} onChange={value => updateStackComponent(setCreative, selected, 'alignment', value)} />
        )}
        <Toggle label="Override spacing before" checked={component.spacingBefore !== null}
          onChange={value => updateStackComponent(setCreative, selected, 'spacingBefore', value ? resetGap : null)} />
        {component.spacingBefore === null
          ? <p className="composition-note">Using component spacing ({stack.spacing}px).</p>
          : <NumberControl label="Spacing before" value={component.spacingBefore} resetValue={resetGap} spec={gapSpec} unit="px"
              onChange={value => updateStackComponent(setCreative, selected, 'spacingBefore', value)} />}
        <ComponentLayoutFields creative={creative} selected={selected} setCreative={setCreative} />
      </Section>
    </div>
  );
}

function ComponentStyleFields({ creative, selected, setCreative }: Omit<CompositionControlProps, 'select'>) {
  const update = updateSettings(setCreative);
  const defaults = defaultCompositionCreative;
  const { tokens, brand, editorial, ranking, time, source } = creative;
  const primary = inheritedTextColor('Primary text', tokens.primaryTextColor, tokens.backgroundColor);
  const secondary = inheritedTextColor('Secondary text', tokens.secondaryTextColor, tokens.backgroundColor);
  switch (selected) {
    case 'brand': {
      const number = numericFields(compositionRanges.brand, brand, defaults.brand, (key, value) => update('brand', key, value));
      const visible = creative.stack.components.brand.visible;
      const hasIcon = brand.treatment !== 'text';
      const hasText = brand.treatment !== 'icon' && brand.name.length > 0;
      return (
        <>
          <Toggle label="Show brand identity" checked={visible}
            onChange={value => updateStackComponent(setCreative, 'brand', 'visible', value)} />
          {visible && (hasIcon || hasText) && (
            <>
              {hasIcon && number('iconSize', 'Brand icon size', 'px')}
              {hasText && number('fontSize', 'Brand font size', 'px')}
              {hasText && number('fontWeight', 'Brand font weight')}
              {hasIcon && hasText && number('spacing', 'Brand spacing', 'px')}
              <ColorOverrideControl label="Brand color" value={brand.color} inherited={primary.value}
                inheritedDescription={primary.description} onChange={value => update('brand', 'color', value)} />
            </>
          )}
          {visible && !hasIcon && !hasText && <p className="composition-note">Enter a brand name in Layout to style the text.</p>}
        </>
      );
    }
    case 'editorial': {
      const number = numericFields(compositionRanges.editorial, editorial, defaults.editorial,
        (key, value) => update('editorial', key, value));
      return (
        <>
          {number('fontSize', 'Editorial font size', 'px')}
          {number('fontWeight', 'Editorial font weight')}
          {number('lineHeight', 'Editorial line height', '%')}
          {number('letterSpacing', 'Editorial letter spacing', 'px')}
          {number('spacing', 'Editorial spacing', 'px')}
          <Segmented label="Text alignment" options={alignments} labels={alignmentLabels}
            value={editorial.textAlign} onChange={value => update('editorial', 'textAlign', value)} />
          <ColorOverrideControl label="Editorial color" value={editorial.color} inherited={secondary.value}
            inheritedDescription={secondary.description} onChange={value => update('editorial', 'color', value)} />
        </>
      );
    }
    case 'ranking': {
      const { style: inherited } = resolveRankingCreative({
        ...creative,
        ranking: {
          ...ranking,
          style: { ...ranking.style, primaryTextColor: null, secondaryTextColor: null, barColor: null, trackColor: null },
        },
      });
      return <RankingStyleControls creative={ranking} update={updateRanking(setCreative)} inherited={inherited} />;
    }
    case 'time': {
      const number = numericFields(compositionRanges.time, time, defaults.time, (key, value) => update('time', key, value));
      const inheritedTrack = toneTrack(tokens.backgroundColor, tokens.accentColor);
      return (
        <>
          {number('fontSize', 'Time font size', 'px')}
          {number('fontWeight', 'Time font weight')}
          <ColorOverrideControl label="Time text color" value={time.color} inherited={primary.value}
            inheritedDescription={<>Year: {primary.description}; status{time.yearLabels && ' and endpoints'}: {secondary.description}</>}
            onChange={value => update('time', 'color', value)} />
          {number('spacing', 'Time spacing', 'px')}
          {time.progress && (
            <>
              {number('barHeight', 'Progress bar thickness', 'px')}
              {number('barRadius', 'Progress bar radius', 'px')}
              <ColorOverrideControl label="Progress color" value={time.progressColor} inherited={tokens.accentColor}
                inheritedDescription={<>Accent <code>{tokens.accentColor}</code></>} onChange={value => update('time', 'progressColor', value)} />
              <ColorOverrideControl label="Progress track color" value={time.trackColor}
                inherited={inheritedTrack} inheritedDescription={<>Accent over background <code>{inheritedTrack}</code></>}
                onChange={value => update('time', 'trackColor', value)} />
            </>
          )}
        </>
      );
    }
    case 'source': {
      const number = numericFields(compositionRanges.source, source, defaults.source, (key, value) => update('source', key, value));
      const inheritedSeparator = mixedColor(tokens.backgroundColor, secondary.value, 0.4);
      return (
        <>
          {number('fontSize', 'Source font size', 'px')}
          {number('fontWeight', 'Source font weight')}
          {number('lineSpacing', 'Source line spacing', 'px')}
          <ColorOverrideControl label="Source text color" value={source.color} inherited={primary.value}
            inheritedDescription={<>First line: {primary.description}; credit: {secondary.description}</>}
            onChange={value => update('source', 'color', value)} />
          {source.separator && (
            <>
              {number('separatorThickness', 'Separator thickness', 'px')}
              <ColorOverrideControl label="Separator color" value={source.separatorColor}
                inherited={inheritedSeparator}
                inheritedDescription={<>40% secondary over background <code>{inheritedSeparator}</code></>}
                onChange={value => update('source', 'separatorColor', value)} />
            </>
          )}
        </>
      );
    }
  }
}

export function CompositionStyleControls({ creative, selected, select, setCreative }: CompositionControlProps) {
  const update = updateSettings(setCreative);
  const { tokens } = creative;
  return (
    <div className="composition-inspector">
      <Section title="Composition appearance">
        <Segmented label="Font family" options={fontOptions} labels={fontOptions.map(font => fontLabels[font])}
          value={tokens.fontFamily} onChange={value => update('tokens', 'fontFamily', value)} />
        <ColorControl label="Primary text color" value={tokens.primaryTextColor}
          onChange={value => update('tokens', 'primaryTextColor', value)} />
        <ColorControl label="Secondary text color" value={tokens.secondaryTextColor}
          onChange={value => update('tokens', 'secondaryTextColor', value)} />
        <ColorControl label="Accent color" value={tokens.accentColor} onChange={value => update('tokens', 'accentColor', value)} />
        <ColorControl label="Background color" value={tokens.backgroundColor} onChange={value => update('tokens', 'backgroundColor', value)} />
      </Section>
      <Section title="Component styles">
        <label className="composition-text-field">
          <span>Selected component</span>
          <select value={selected} onChange={event => {
            const id = componentIds.find(value => value === event.currentTarget.value);
            if (id) select(id);
          }}>
            {creative.stack.order.map(id => <option key={id} value={id}>{componentLabels[id]}</option>)}
          </select>
        </label>
        <ComponentStyleFields key={selected} creative={creative} selected={selected} setCreative={setCreative} />
      </Section>
    </div>
  );
}
