import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PopulationDataset } from '../datasets/population';
import { LabWorkspace } from '../workspace/LabWorkspace';
import type { Artboard } from '../workspace/viewport';
import { approveBrandAsset, brandKey, colorRoles, createBrandAsset, importBrandAsset, parseBrandAsset,
  reviseBrandAsset, type AssetKind, type BrandAsset } from './assets';
import { FormControls, PaletteControls, TreatmentControls, TypographyControls } from './BrandControls';
import { BrandSpecimen } from './BrandSpecimen';
import { specimenContrast, specimenDecorativeContrast } from './contrast';
import { formSeeds, paletteSeeds, treatmentSeeds, typeSeeds } from './seeds';
import { exportBrandAsset, initialBrandAssets, readBrandLibrary, saveBrandLibrary } from './storage';
import './fonts.css';
import './brand-lab.css';

type Mode = 'color' | 'typography' | 'form' | 'collection';
type CollectionCover = { id: string; title: string; palette: string };
const modes: { id: Mode; label: string }[] = [
  { id: 'color', label: 'Color' }, { id: 'typography', label: 'Typography' },
  { id: 'form', label: 'Form' }, { id: 'collection', label: 'Collection' },
];
const initialCollection: CollectionCover[] = [
  { id: 'cover-1', title: 'The world in numbers', palette: brandKey(paletteSeeds[0]) },
  { id: 'cover-2', title: 'How populations change', palette: brandKey(paletteSeeds[1]) },
  { id: 'cover-3', title: 'A century in motion', palette: brandKey(paletteSeeds[2]) },
  { id: 'cover-4', title: 'Where people live', palette: brandKey(paletteSeeds[4]) },
  { id: 'cover-5', title: 'The shape of growth', palette: brandKey(paletteSeeds[6]) },
  { id: 'cover-6', title: 'Beyond the numbers', palette: brandKey(paletteSeeds[11]) },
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
  return <label className="brand-field">{label}
    <select value={value} onChange={event => select(event.currentTarget.value)}>
      {records.map(asset => <option key={brandKey(asset)} value={brandKey(asset)}>
        {asset.name}{asset.state === 'approved' ? ` (v${asset.version})` : ' (draft)'}
      </option>)}
    </select>
  </label>;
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
  const [title, setTitle] = useState('The world in\nnumbers');
  const [subtitle, setSubtitle] = useState('Population estimates across countries and areas.');
  const [swatches, setSwatches] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [insideBars, setInsideBars] = useState(false);
  const [covers, setCovers] = useState(initialCollection);
  const [coverId, setCoverId] = useState(initialCollection[0].id);
  const upload = useRef<HTMLInputElement>(null);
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
      const destination: Record<AssetKind, Mode> = { palette: 'color', typography: 'typography', form: 'form', treatment: 'typography' };
      setMode(destination[asset.kind]);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not import the asset.');
    }
  }

  function lifecycle(asset: BrandAsset) {
    return <section className="brand-lifecycle" aria-label={`${asset.kind} asset`}>
      <p className="control-hint">{asset.state === 'approved' ? `Approved · v${asset.version}` :
        pending[brandKey(asset)] ? 'Draft · Unsaved changes' : 'Draft'}</p>
      {asset.state === 'draft' && <label className="brand-field">Asset name
        <input value={asset.name} maxLength={80}
          onChange={event => edit(asset, { ...asset, name: event.currentTarget.value })} />
      </label>}
      <div className="brand-buttons">
        {asset.state === 'draft' ? <>
          <button type="button" className="panel-button" onClick={() => finish(asset, false)}>Save draft</button>
          <button type="button" className="panel-button" onClick={() => finish(asset, true)}>Approve</button>
          <button type="button" className="panel-button" onClick={() => reset(asset)}>Reset {asset.kind}</button>
        </> : <button type="button" className="panel-button" onClick={() => revise(asset)}>Create draft revision</button>}
        <button type="button" className="panel-button" onClick={() => create(asset, false)}>New</button>
        <button type="button" className="panel-button" onClick={() => create(asset, true)}>Duplicate</button>
        <button type="button" className="panel-button" onClick={() => {
          try { exportBrandAsset(parseBrandAsset(asset)); }
          catch (error) { setNotice(error instanceof Error ? error.message : 'Could not export the asset.'); }
        }}>Export JSON</button>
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
      : mode === 'form' ? [{ id: 'form-board', name: 'Form studies', palette, typography }]
        : covers.map(item => ({ id: item.id, name: item.title, palette: assetForCover(item), typography }));
  const columns = mode === 'collection' ? 3 : mode === 'color' ? 6 : 3;
  const artboards: Artboard[] = cards.map((card, index) => ({
    id: card.id, name: card.name || 'Untitled', width: 1080, height: 1920, compositionId: 'brand-specimen',
    position: { x: index % columns * 1230, y: Math.floor(index / columns) * 2140 },
  }));
  const selectedArtboardId = mode === 'color' ? brandKey(palette) : mode === 'typography' ? brandKey(typography)
    : mode === 'collection' ? cover.id : 'form-board';
  const contrast = specimenContrast(palette.value, typography.value, treatment.value, insideBars);
  const decorative = [...specimenDecorativeContrast(palette.value, treatment.value),
    ...specimenDecorativeContrast(palette.value, treatment.value, form.value)];
  function specimen(card: typeof cards[number], mobileView = false) {
    if (!dataset) return <div className="preview-message" role="status">{datasetError ? 'Preview unavailable' : 'Loading specimens…'}</div>;
    return <BrandSpecimen palette={card.palette.value} typography={card.typography.value} treatment={treatment.value}
      form={form.value} dataset={dataset} title={mode === 'collection' && !mobileView ? card.name : title} subtitle={subtitle}
      mode={mode === 'form' && !mobileView ? 'form' : 'cover'} insideBars={mode === 'color' && insideBars} />;
  }
  function moveCover(delta: number) {
    setCovers(previous => {
      const next = [...previous];
      [next[coverIndex], next[coverIndex + delta]] = [next[coverIndex + delta], next[coverIndex]];
      return next;
    });
  }

  const picker = <AssetPicker label="Palette" records={palettes} value={brandKey(palette)} select={selectPalette} />;
  const tabs = modes.map(({ id, label }) => ({ id, label, content: (
    <div className="brand-tab-content">
      {id === 'color' && <>
        {picker}
        <label className="brand-field">Specimen headline <textarea rows={2} maxLength={100} value={title}
          onChange={event => setTitle(event.currentTarget.value)} /></label>
        <label className="brand-field">Specimen supporting text <input maxLength={120} value={subtitle}
          onChange={event => setSubtitle(event.currentTarget.value)} /></label>
        <label className="brand-inline-option"><input type="checkbox" checked={insideBars}
          onChange={event => setInsideBars(event.currentTarget.checked)} /> Compare labels inside bars</label>
        {lifecycle(palette)}
        <PaletteControls value={palette.value} onChange={value => edit(palette, { ...palette, value })}
          contrast={contrast} showSwatches={swatches} onSwatches={setSwatches} mobile={mobile} onMobile={setMobile}
          disabled={palette.state === 'approved'} />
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
        <AssetPicker label="Typography system" records={typefaces} value={brandKey(typography)} select={selectType} />
        {lifecycle(typography)}
        <fieldset className="brand-properties" disabled={typography.state === 'approved'}>
          <TypographyControls value={typography.value} onChange={value => edit(typography, { ...typography, value })} />
        </fieldset>
        <AssetPicker label="Text treatment" records={treatments} value={brandKey(treatment)} select={selectTreatment} />
        {lifecycle(treatment)}
        <fieldset className="brand-properties" disabled={treatment.state === 'approved'}>
          <TreatmentControls value={treatment.value} onChange={value => edit(treatment, { ...treatment, value })} />
        </fieldset>
      </>}
      {id === 'form' && <>
        {picker}
        <AssetPicker label="Form asset" records={forms} value={brandKey(form)} select={selectForm} />
        {lifecycle(form)}
        <fieldset className="brand-properties" disabled={form.state === 'approved'}>
          <FormControls value={form.value} onChange={value => edit(form, { ...form, value })} />
        </fieldset>
      </>}
      {id === 'collection' && <>
        <p className="control-hint">Publication cover studies. Not a platform crop preview.</p>
        <AssetPicker label="Collection typography" records={typefaces} value={brandKey(typography)} select={selectType} />
        <AssetPicker label="Collection form" records={forms} value={brandKey(form)} select={selectForm} />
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
        <button type="button" className="panel-button" onClick={() => upload.current?.click()}>Import brand JSON</button>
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
