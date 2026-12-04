import { importBrandAsset, type BrandAsset } from './assets';
import { formSeeds, paletteSeeds, refreshUntouchedPalette, treatmentSeeds, typeSeeds } from './seeds';

const key = 'worldframe:brand-lab:assets:1';
export const initialBrandAssets: BrandAsset[] = [...paletteSeeds, ...typeSeeds, ...treatmentSeeds, ...formSeeds];

export function readBrandLibrary() {
  const raw = localStorage.getItem(key);
  if (raw === null) return { records: initialBrandAssets, raw };
  const entries: unknown = JSON.parse(raw);
  if (!Array.isArray(entries) || entries.length > 200) throw new Error('Invalid brand library.');
  const records = entries.reduce<BrandAsset[]>((records, entry) => importBrandAsset(records, entry), []);
  return { records: records.map(refreshUntouchedPalette), raw };
}

export function saveBrandLibrary(records: BrandAsset[], expected: string | null) {
  if (records.length > 200) throw new Error('This local library supports up to 200 asset records.');
  if (localStorage.getItem(key) !== expected) throw new Error('Brand assets changed in another tab. Reload before saving.');
  const raw = JSON.stringify(records);
  localStorage.setItem(key, raw);
  return raw;
}

export function exportBrandAsset(asset: BrandAsset) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(asset, null, 2) + '\n'], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${asset.id}-${asset.state === 'approved' ? `v${asset.version}` : 'draft'}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
