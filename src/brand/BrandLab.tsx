import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { populationSource, type PopulationDataset } from '../datasets/population';
import { PopulationSourceDetails } from '../datasets/PopulationSourceDetails';
import { LabWorkspace } from '../workspace/LabWorkspace';
import type { Artboard } from '../workspace/viewport';
import { approveBrandAsset, brandKey, colorRoles, createBrandAsset, importBrandAsset, parseBrandAsset,
  reviseBrandAsset, type AssetKind, type BrandAsset } from './assets';
import { PaletteControls, TreatmentControls, TypographyControls } from './BrandControls';
import { BrandSpecimen } from './BrandSpecimen';
import { CollectionSpecimen } from './CollectionSpecimen';
import { specimenContrast, specimenDecorativeContrast } from './contrast';
import { formSeeds, paletteSeeds, treatmentSeeds, typeSeeds } from './seeds';
import { exportBrandAsset, initialBrandAssets, readBrandLibrary, saveBrandLibrary } from './storage';
import './fonts.css';
import './brand-lab.css';

type Mode = 'color' | 'typography' | 'collection';
type CollectionCover = { id: string; title: string; palette: string;
  variant: 'sticker' | 'plain' | 'shapes' | 'number' | 'minimal' };
const modes: { id: Mode; label: string }[] = [
  { id: 'color', label: 'Color' }, { id: 'typography', label: 'Typography' },
  { id: 'collection', label: 'Collection' },
];
const initialCollection: CollectionCover[] = [
  { id: 'cover-1', title: "The world's population", palette: 'lilac', variant: 'sticker' },
  { id: 'cover-2', title: 'Population histories', palette: 'ink-and-candy', variant: 'number' },
  { id: 'cover-3', title: 'The rise of cities', palette: 'butter', variant: 'shapes' },
  { id: 'cover-4', title: 'Living longer', palette: 'rose', variant: 'plain' },
  { id: 'cover-5', title: 'A changing world', palette: 'pistachio', variant: 'sticker' },
  { id: 'cover-6', title: 'Where we live', palette: 'periwinkle', variant: 'minimal' },
  { id: 'cover-7', title: 'In motion', palette: 'lagoon', variant: 'shapes' },
  { id: 'cover-8', title: 'People and places', palette: 'peach', variant: 'plain' },
  { id: 'cover-9', title: 'A closer look', palette: 'matcha', variant: 'minimal' },
];

function assetsOf<K extends AssetKind>(records: readonly BrandAsset[], kind: K) {
  return records.filter((asset): asset is Extract<BrandAsset, { kind: K }> => asset.kind === kind);
}

function currentAssets<T extends BrandAsset>(records: readonly T[]) {
  const families = new Map<string, T>();
  for (const asset of records) {
    const current = families.get(asset.id);
    if (!current || asset.state === 'draft' || (current.state === 'approved' && asset.version > current.version)) {
      families.set(asset.id, asset);
    }
  }
  return [...families.values()];
}

function readLibrarySafely() {
  try { return { ...readBrandLibrary(), error: null }; }
  catch { return { records: initialBrandAssets, raw: null, error: 'Could not load the saved brand library. It has not been overwritten.' }; }
}

function AssetPicker({ label, records, value, select }: {
  label: string; records: readonly BrandAsset[]; value: string; select: (key: string) => void;
}) {
  const id = useId();
  return <div className="brand-field"><label htmlFor={id}>{label}</label>
    <select id={id} value={value} onChange={event => select(event.currentTarget.value)}>
      {records.map(asset => <option key={brandKey(asset)} value={brandKey(asset)}>
        {asset.name}{asset.state === 'approved' ? ` (v${asset.version})` : ' (draft)'}
      </option>)}
    </select>
  </div>;
}

function VisualPicker({ label, records, selected, select }: {
  label: string; records: readonly (BrandAsset<'palette'> | BrandAsset<'typography'>)[];
  selected: string; select: (key: string) => void;
}) {
  return <div className="brand-visual-picker" role="group" aria-label={label}>
    {records.map(asset => <button key={brandKey(asset)} type="button" className="brand-visual-choice"
      aria-pressed={selected === brandKey(asset)} onClick={() => select(brandKey(asset))}>
      {asset.kind === 'palette'
        ? <span className="brand-visual-palette" aria-hidden="true" style={{
          backgroundColor: asset.value.background, color: asset.value.foreground,
        }}><i style={{ backgroundColor: asset.value.primaryAccent }} /></span>
        : <span className="brand-aa" aria-hidden="true" style={{
          fontFamily: asset.value.display.font === 'fraunces' ? 'Fraunces, serif' : 'Manrope, sans-serif',
          fontWeight: asset.value.display.weight,
        }}>Aa</span>}
      <span>{asset.name || 'Untitled'}</span>
    </button>)}
  </div>;
}

function useSelection<T extends BrandAsset>(records: T[], fallback: NoInfer<T>) {
  const [key, select] = useState(brandKey(fallback));
  const asset = records.find(item => brandKey(item) === key) ?? currentAssets(records)[0] ?? fallback;
  return [asset, select] as const;
}

function MobileSpecimen({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return <dialog ref={dialog} className="brand-mobile-dialog" aria-labelledby={id}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div><h2 id={id}>Mobile-size preview</h2><button className="panel-button" onClick={onClose}>Close</button></div>
    <div className="brand-mobile-specimen">{children}</div>
  </dialog>;
}

export function BrandLab({ dataset, datasetError, retryDataset, onDirtyChange }: {
  dataset: PopulationDataset | null;
  datasetError: string | null;
  retryDataset: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [store, setStore] = useState(readLibrarySafely);
  const [pending, setPending] = useState<Record<string, BrandAsset>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('color');
  const [title, setTitle] = useState("The world's\npopulation");
  const [subtitle, setSubtitle] = useState('');
  const [rowCount, setRowCount] = useState(5);
  const [swatches, setSwatches] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [insideBars, setInsideBars] = useState(false);
  const [sourceOnArt, setSourceOnArt] = useState<'tag' | 'none' | 'full'>('tag');
  const [covers, setCovers] = useState(initialCollection);
  const [coverId, setCoverId] = useState(initialCollection[0].id);
  const upload = useRef<HTMLInputElement>(null);
  const sourceOnArtId = useId();
  const records = useMemo(() => store.records.map(asset => pending[brandKey(asset)] ?? asset), [store.records, pending]);
  const palettes = assetsOf(records, 'palette');
  const typefaces = assetsOf(records, 'typography');
  const treatments = assetsOf(records, 'treatment');
  const forms = assetsOf(records, 'form');
  const [palette, selectPalette] = useSelection(palettes, paletteSeeds[0]);
  const [typography, selectType] = useSelection(typefaces, typeSeeds[0]);
  const [treatment, selectTreatment] = useSelection(treatments, treatmentSeeds[0]);
  const [form, selectForm] = useSelection(forms, formSeeds[0]);
  const dirty = Object.keys(pending).length > 0;
  useLayoutEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  function persist(next: BrandAsset[], success: string) {
    try {
      if (store.error) throw new Error(store.error);
      setStore({ records: next, raw: saveBrandLibrary(next, store.raw), error: null });
      setNotice(success);
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not save the asset.');
      return false;
    }
  }

  function edit(asset: BrandAsset, updated: BrandAsset) {
    if (asset.state === 'approved') return;
    setPending(previous => ({ ...previous, [brandKey(asset)]: updated }));
    setNotice(null);
  }

  function finish(asset: BrandAsset, approve: boolean) {
    if (asset.state !== 'draft') return;
    if (approve && !window.confirm(`Approve “${asset.name}” as an immutable version?`)) return;
    try {
      const validated = parseBrandAsset(asset);
      if (validated.state !== 'draft') return;
      const saved = store.records.map(record => brandKey(record) === brandKey(asset) ? validated : record);
      const next = approve ? approveBrandAsset(saved, validated) : saved;
      if (!persist(next, approve ? 'Approved version saved locally.' : 'Draft saved locally.')) return;
      setPending(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => key !== brandKey(asset))));
      if (approve) {
        const approved = currentAssets(next.filter(record => record.id === asset.id))[0];
        if (approved) selectAsset(approved);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not validate this asset.');
    }
  }

  function selectAsset(asset: BrandAsset) {
    const key = brandKey(asset);
    switch (asset.kind) {
      case 'palette': selectPalette(key); break;
      case 'typography': selectType(key); break;
      case 'treatment': selectTreatment(key); break;
      case 'form': selectForm(key); break;
    }
  }

  function create(asset: BrandAsset, copy: boolean) {
    const seed = initialBrandAssets.find(record => record.kind === asset.kind) ?? asset;
    const input = window.prompt(copy ? 'Name the duplicate' : 'Name the new draft', copy ? `${asset.name} copy` : '');
    if (input === null || !input.trim()) return;
    try {
      const source = copy ? asset : seed;
      const draft = createBrandAsset(source.kind, input, source.value);
      if (persist([...store.records, draft], 'Draft created.')) selectAsset(draft);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not create the draft.');
    }
  }

  function revise(asset: BrandAsset) {
    if (asset.state !== 'approved') return;
    try {
      const existing = store.records.find(record => record.id === asset.id && record.state === 'draft');
      if (existing) { selectAsset(existing); return; }
      const next = reviseBrandAsset(store.records, asset);
      if (persist(next, 'Revision draft created.')) {
        const draft = next.find(record => record.id === asset.id && record.state === 'draft');
        if (draft) selectAsset(draft);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not create the revision.');
    }
  }

  function reset(asset: BrandAsset) {
    const baseline = initialBrandAssets.find(record => record.id === asset.id && record.kind === asset.kind)
      ?? store.records.find(record => brandKey(record) === brandKey(asset));
    if (baseline) edit(asset, { ...asset, value: baseline.value } as BrandAsset);
  }

  async function importFile(file: File) {
    try {
      if (file.size > 256 * 1024) throw new Error('Brand asset JSON must be 256 KB or smaller.');
      let raw: unknown;
      try { raw = JSON.parse(await file.text()); } catch { throw new Error('Could not read the file as brand asset JSON.'); }
      const asset = parseBrandAsset(raw);
      const next = importBrandAsset(store.records, raw);
      if (!persist(next, 'Brand asset imported.')) return;
      selectAsset(asset);
      const destination: Record<AssetKind, Mode> = { palette: 'color', typography: 'typography', form: 'collection', treatment: 'typography' };
      setMode(destination[asset.kind]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not import the asset.');
    }
  }

  function lifecycle(asset: BrandAsset, label = asset.name) {
    const versions = records.filter(record => record.kind === asset.kind && record.id === asset.id);
    return <section className="brand-lifecycle" aria-label={`${asset.kind} asset`}>
      <div className="brand-lifecycle-row">
        <div><strong>{label || 'Untitled'}</strong>
          <p className="control-hint">{asset.state === 'approved' ? `Approved · v${asset.version}` :
            pending[brandKey(asset)] ? 'Draft · Unsaved changes' : 'Draft'}</p>
        </div>
        {asset.state === 'draft' && <button type="button" className="panel-button" onClick={() => finish(asset, false)}>Save draft</button>}
        <details className="brand-overflow">
          <summary aria-label={`${asset.kind} actions`} title={`${asset.kind} actions`}>···</summary>
          <div className="brand-asset-actions">
            <button type="button" onClick={() => create(asset, false)}>New</button>
            <button type="button" onClick={() => create(asset, true)}>Duplicate</button>
            {asset.state === 'draft' && <>
              <button type="button" onClick={() => {
                const name = window.prompt('Rename draft', asset.name)?.trim();
                if (name) edit(asset, { ...asset, name: name.slice(0, 80) });
              }}>Rename</button>
              <button type="button" onClick={() => reset(asset)}>Reset {asset.kind}</button>
            </>}
            <button type="button" onClick={() => upload.current?.click()}>Import JSON</button>
            <button type="button" onClick={() => {
              try { exportBrandAsset(parseBrandAsset(asset)); }
              catch (error) { setNotice(error instanceof Error ? error.message : 'Could not export the asset.'); }
            }}>Export JSON</button>
            {asset.state === 'draft'
              ? <button type="button" onClick={() => finish(asset, true)}>Approve</button>
              : <button type="button" onClick={() => revise(asset)}>Create draft revision</button>}
            {versions.length > 1 && <AssetPicker label="Version" records={versions} value={brandKey(asset)}
              select={key => { const selected = versions.find(record => brandKey(record) === key); if (selected) selectAsset(selected); }} />}
          </div>
        </details>
      </div>
    </section>;
  }

  function assetForCover(cover: CollectionCover) {
    return palettes.find(item => brandKey(item) === cover.palette) ??
      palettes.find(item => item.id === cover.palette.split('/')[0]) ?? palette;
  }

  const cover = covers.find(item => item.id === coverId) ?? covers[0];
  const coverIndex = covers.indexOf(cover);
  const colorCards = currentAssets(palettes).map(item => item.id === palette.id ? palette : item);
  const typeCards = currentAssets(typefaces).map(item => item.id === typography.id ? typography : item);
  const cards = mode === 'color' ? colorCards.map(item => ({ id: brandKey(item), name: item.name, palette: item, typography }))
    : mode === 'typography' ? typeCards.map(item => ({ id: brandKey(item), name: item.name, palette, typography: item }))
      : covers.map(item => ({ id: item.id, name: item.title, palette: assetForCover(item), typography }));
  const columns = mode === 'collection' ? 3 : mode === 'color' ? 6 : 3;
  const artboards: Artboard[] = cards.map((card, index) => ({
    id: card.id, name: card.name || 'Untitled', width: 1080, height: mode === 'collection' ? 1350 : 1920,
    compositionId: 'brand-specimen',
    position: { x: index % columns * 1230, y: Math.floor(index / columns) * (mode === 'collection' ? 1520 : 2140) },
  }));
  const selectedArtboardId = mode === 'color' ? brandKey(palette) : mode === 'typography' ? brandKey(typography)
    : cover.id;
  const contrast = specimenContrast(palette.value, typography.value, treatment.value, insideBars, Boolean(subtitle),
    sourceOnArt !== 'none' || populationSource.requiresOnArtAttribution);
  const decorative = specimenDecorativeContrast(palette.value, treatment.value);
  function specimen(card: typeof cards[number], mobileView = false) {
    const index = covers.findIndex(item => item.id === card.id);
    if (mode === 'collection' && !mobileView && index >= 0) {
      return <CollectionSpecimen palette={card.palette.value} typography={card.typography.value} treatment={treatment.value}
        title={card.name} variant={covers[index].variant} index={initialCollection.findIndex(item => item.id === card.id)} />;
    }
    if (!dataset) return <div className="preview-message" role="status">{datasetError ? 'Preview unavailable' : 'Loading specimens…'}</div>;
    return <BrandSpecimen palette={card.palette.value} typography={card.typography.value} treatment={treatment.value}
      form={form.value} dataset={dataset} title={title} subtitle={subtitle} rowCount={rowCount}
      insideBars={mode === 'color' && insideBars} sourceOnArt={sourceOnArt} />;
  }
  function moveCover(delta: number) {
    setCovers(previous => {
      const next = [...previous];
      [next[coverIndex], next[coverIndex + delta]] = [next[coverIndex + delta], next[coverIndex]];
      return next;
    });
  }

  const tabs = modes.map(({ id, label }) => ({ id, label, content: (
    <div className="brand-tab-content">
      {id === 'color' && <>
        <VisualPicker label="Palettes" records={colorCards} selected={brandKey(palette)} select={selectPalette} />
        {lifecycle(palette)}
        <PaletteControls value={palette.value} onChange={value => edit(palette, { ...palette, value })}
          contrast={contrast} showSwatches={swatches} onSwatches={setSwatches} mobile={mobile} onMobile={setMobile}
          disabled={palette.state === 'approved'} />
        <details className="property-group brand-specimen-options">
          <summary>Specimen options</summary>
          <div>
            <label className="brand-field">Specimen headline <textarea rows={2} maxLength={100} value={title}
              onChange={event => setTitle(event.currentTarget.value)} /></label>
            <label className="brand-field">Specimen supporting text <input maxLength={120} value={subtitle}
              onChange={event => setSubtitle(event.currentTarget.value)} /></label>
            <label className="brand-field">Ranking rows
              <select value={rowCount} onChange={event => setRowCount(Number(event.currentTarget.value))}>
                {[3, 4, 5, 6, 8, 10, 12].map(count => <option key={count}>{count}</option>)}
              </select>
            </label>
            <label className="brand-inline-option"><input type="checkbox" checked={insideBars}
              onChange={event => setInsideBars(event.currentTarget.checked)} /> Compare labels inside bars</label>
            <div className="brand-field"><label htmlFor={sourceOnArtId}>On-art attribution</label>
              <select id={sourceOnArtId} value={sourceOnArt} onChange={event => {
                const next = event.currentTarget.value;
                if (next === 'tag' || next === 'none' || next === 'full') setSourceOnArt(next);
              }}>
                <option value="tag">Sources in caption</option>
                <option value="none">None</option>
                <option value="full">Full source credit</option>
              </select>
            </div>
            <details><summary>Source details</summary><PopulationSourceDetails /></details>
          </div>
        </details>
        <details className="property-group">
          <summary>Decorative contrast</summary>
          <div>
            <p className="control-hint">Reference ratios only. These are not text pass/fail checks.</p>
            <dl className="data-facts">
              {decorative.map(({ label, ratio }) => <div key={label}><dt>{label}</dt><dd>{ratio.toFixed(2)}:1</dd></div>)}
            </dl>
          </div>
        </details>
      </>}
      {id === 'typography' && <>
        <VisualPicker label="Typography systems" records={typeCards} selected={brandKey(typography)} select={selectType} />
        {lifecycle(typography)}
        <fieldset className="brand-properties" disabled={typography.state === 'approved'}>
          <TypographyControls value={typography.value} onChange={value => edit(typography, { ...typography, value })} />
        </fieldset>
        {lifecycle(treatment, 'Text treatment')}
        <fieldset className="brand-properties" disabled={treatment.state === 'approved'}>
          <TreatmentControls value={treatment.value} onChange={value => edit(treatment, { ...treatment, value })} />
        </fieldset>
        <details className="property-group"><summary>Saved treatments</summary><div>
          <AssetPicker label="Text treatment" records={treatments} value={brandKey(treatment)} select={selectTreatment} />
        </div></details>
      </>}
      {id === 'collection' && <>
        <p className="control-hint">Publication cover studies. Not a platform crop preview.</p>
        <AssetPicker label="Collection typography" records={typefaces} value={brandKey(typography)} select={selectType} />
        <label className="brand-field">Cover
          <select value={cover.id} onChange={event => setCoverId(event.currentTarget.value)}>
            {covers.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}
          </select>
        </label>
        <AssetPicker label="Cover palette" records={palettes} value={brandKey(assetForCover(cover))}
          select={key => setCovers(previous => previous.map(item => item.id === cover.id ? { ...item, palette: key } : item))} />
        <div className="brand-buttons">
          <button className="panel-button" type="button" disabled={coverIndex === 0} onClick={() => moveCover(-1)}>Move earlier</button>
          <button className="panel-button" type="button" disabled={coverIndex === covers.length - 1} onClick={() => moveCover(1)}>Move later</button>
        </div>
        <details className="property-group"><summary>Saved geometry assets</summary><div>
          <AssetPicker label="Legacy form asset" records={forms} value={brandKey(form)} select={selectForm} />
          {lifecycle(form, 'Legacy geometry')}
        </div></details>
      </>}
    </div>
  ) }));

  return <>
    <LabWorkspace title="Brand Lab" artboards={artboards} viewKey={mode} selectedArtboardId={selectedArtboardId}
      onSelectArtboard={key => {
        if (mode === 'color') selectPalette(key);
        else if (mode === 'typography') selectType(key);
        else if (mode === 'collection') setCoverId(key);
      }}
      tabs={tabs} activeTabId={mode} onTabSelect={id => {
        const next = modes.find(item => item.id === id);
        if (next) setMode(next.id);
      }}
      inspectorIntro={<div className="brand-inspector-intro">
        <a className="ranking-template-return" href="#/templates">Back to templates</a>
        <h2>Brand Lab</h2>
        <input ref={upload} type="file" accept=".json,application/json" aria-label="Brand asset JSON file" hidden
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void importFile(file);
          }} />
        {(notice || store.error) && <p className="control-hint" role="status">{notice ?? store.error}</p>}
        {datasetError && <p className="control-hint" role="alert">{datasetError} <button type="button" className="panel-button"
          onClick={retryDataset}>Retry dataset</button></p>}
      </div>}
      renderComposition={board => specimen(cards.find(card => card.id === board.id)!)}
      renderArtboardNote={board => swatches && mode === 'color' && <div className="brand-board-swatches" aria-hidden="true">
        {colorRoles.map(role => <i key={role} style={{ backgroundColor: cards.find(card => card.id === board.id)!.palette.value[role] }} />)}
      </div>} />
    {mobile && <MobileSpecimen onClose={() => setMobile(false)}>{specimen({
      id: 'mobile', name: 'Mobile comparison', palette, typography,
    }, true)}</MobileSpecimen>}
  </>;
}
