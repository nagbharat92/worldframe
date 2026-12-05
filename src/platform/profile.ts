export interface NormalizedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type RegionId = 'top' | 'navigation' | 'account' | 'caption' | 'audio' | 'engagement';
export interface ReservedRegion extends NormalizedRect {
  id: RegionId;
  evidence: 'estimate' | 'measured';
}

export interface PlatformProfile {
  id: string;
  version: number;
  label: string;
  presentation: {
    surface: 'organic-reels-viewer';
    aspectRatio: '9:16';
    variant: 'collapsed-caption';
  };
  regions: readonly ReservedRegion[];
}

export const instagramReels = {
  id: 'instagram-reels',
  version: 1,
  label: 'Instagram Reels',
  presentation: { surface: 'organic-reels-viewer', aspectRatio: '9:16', variant: 'collapsed-caption' },
  regions: [
    { id: 'top', x: 0, y: 0, width: 1, height: 0.084, evidence: 'estimate' },
    { id: 'navigation', x: 0, y: 0.929, width: 1, height: 0.071, evidence: 'estimate' },
    { id: 'account', x: 0.025, y: 0.778, width: 0.74, height: 0.049, evidence: 'estimate' },
    { id: 'caption', x: 0.025, y: 0.827, width: 0.78, height: 0.058, evidence: 'estimate' },
    { id: 'audio', x: 0.025, y: 0.885, width: 0.66, height: 0.044, evidence: 'estimate' },
    { id: 'engagement', x: 0.84, y: 0.485, width: 0.16, height: 0.444, evidence: 'estimate' },
  ],
} as const satisfies PlatformProfile;

export type PreviewMode = 'clean' | 'safe-zones' | 'interface';
