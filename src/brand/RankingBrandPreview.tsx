import { useId, useState } from 'react';
import { brandKey, type BrandAsset } from './assets';
import { initialBrandAssets, readBrandLibrary } from './storage';
import './fonts.css';
import './brand-lab.css';

export function useRankingBrandPreview() {
  const [library] = useState(() => {
    try { return { records: readBrandLibrary().records, warning: null }; }
    catch { return { records: initialBrandAssets, warning: 'Could not load saved brand assets. Only the starting studies are available.' }; }
  });
  const [paletteKey, selectPalette] = useState('');
  const [typeKey, selectTypography] = useState('');
  const instance = useId();
  const palettes = library.records.filter(asset => asset.kind === 'palette');
  const systems = library.records.filter(asset => asset.kind === 'typography');
  const palette = palettes.find(asset => brandKey(asset) === paletteKey);
  const typography = systems.find(asset => brandKey(asset) === typeKey);

  function options(label: string, value: string, select: (key: string) => void, assets: readonly BrandAsset[]) {
    const id = `${instance}-${label === 'Preview palette' ? 'palette' : 'type'}`;
    return <div className="brand-field"><label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={event => select(event.currentTarget.value)}>
        <option value="">Use composition settings</option>
        {assets.map(asset => <option key={brandKey(asset)} value={brandKey(asset)}>
          {asset.name}{asset.state === 'approved' ? ` (v${asset.version})` : ' (draft)'}
        </option>)}
      </select>
    </div>;
  }

  return {
    palette: palette?.value,
    typography: typography?.value,
    controls: <details className="inspector-artboards ranking-brand-preview">
      <summary>Brand preview</summary>
      <div className="brand-tab-content">
        <p className="control-hint">Preview only. Does not change saved or approved templates.</p>
        {options('Preview palette', paletteKey, selectPalette, palettes)}
        {options('Preview typography', typeKey, selectTypography, systems)}
        {library.warning && <p className="control-hint" role="status">{library.warning}</p>}
        <a className="ranking-template-return" href="#/labs/brand">Open Brand Lab</a>
      </div>
    </details>,
  };
}
