export interface NormalizedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type RegionId = 'top' | 'navigation' | 'account' | 'caption' | 'audio' | 'engagement' | 'video-controls';
export interface ReservedRegion extends NormalizedRect {
  id: RegionId;
  evidence: 'estimate' | 'measured';
}

export type PlatformId = 'instagram-reels' | 'youtube-shorts' | 'tiktok' | 'instagram-feed' | 'x';

export interface PlatformProfile {
  id: PlatformId;
  version: number;
  label: string;
  presentation: {
    surface: 'organic-reels-viewer' | 'organic-shorts-viewer' | 'organic-tiktok-viewer'
      | 'organic-instagram-feed' | 'organic-x-timeline';
    aspectRatio: '9:16' | '4:5' | '1:1';
    variant: 'collapsed-caption' | 'inline-video';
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

export const youtubeShorts = {
  id: 'youtube-shorts',
  version: 1,
  label: 'YouTube Shorts',
  presentation: { surface: 'organic-shorts-viewer', aspectRatio: '9:16', variant: 'collapsed-caption' },
  regions: [
    { id: 'top', x: 0, y: 0, width: 1, height: 0.08, evidence: 'estimate' },
    { id: 'navigation', x: 0, y: 0.925, width: 1, height: 0.075, evidence: 'estimate' },
    { id: 'account', x: 0.025, y: 0.767, width: 0.77, height: 0.052, evidence: 'estimate' },
    { id: 'caption', x: 0.025, y: 0.819, width: 0.77, height: 0.045, evidence: 'estimate' },
    { id: 'audio', x: 0.025, y: 0.864, width: 0.71, height: 0.061, evidence: 'estimate' },
    { id: 'engagement', x: 0.82, y: 0.421, width: 0.18, height: 0.504, evidence: 'estimate' },
  ],
} as const satisfies PlatformProfile;

export const tiktok = {
  id: 'tiktok',
  version: 1,
  label: 'TikTok',
  presentation: { surface: 'organic-tiktok-viewer', aspectRatio: '9:16', variant: 'collapsed-caption' },
  regions: [
    { id: 'top', x: 0, y: 0, width: 1, height: 0.092, evidence: 'estimate' },
    { id: 'navigation', x: 0, y: 0.935, width: 1, height: 0.065, evidence: 'estimate' },
    { id: 'account', x: 0.025, y: 0.764, width: 0.77, height: 0.042, evidence: 'estimate' },
    { id: 'caption', x: 0.025, y: 0.806, width: 0.77, height: 0.076, evidence: 'estimate' },
    { id: 'audio', x: 0.025, y: 0.882, width: 0.73, height: 0.053, evidence: 'estimate' },
    { id: 'engagement', x: 0.82, y: 0.434, width: 0.18, height: 0.501, evidence: 'estimate' },
  ],
} as const satisfies PlatformProfile;

// Account, caption, and actions in these timelines sit outside the media.
export const instagramFeed = {
  id: 'instagram-feed',
  version: 1,
  label: 'Instagram Feed',
  presentation: { surface: 'organic-instagram-feed', aspectRatio: '4:5', variant: 'inline-video' },
  regions: [
    { id: 'video-controls', x: 0.875, y: 0.9, width: 0.105, height: 0.083, evidence: 'estimate' },
  ],
} as const satisfies PlatformProfile;

export const xTimeline = {
  id: 'x',
  version: 1,
  label: 'X',
  presentation: { surface: 'organic-x-timeline', aspectRatio: '1:1', variant: 'inline-video' },
  regions: [
    { id: 'video-controls', x: 0.88, y: 0.88, width: 0.10, height: 0.10, evidence: 'estimate' },
  ],
} as const satisfies PlatformProfile;

export const destinations = [
  { profile: instagramReels, width: 1080, height: 1920 },
  { profile: youtubeShorts, width: 1080, height: 1920 },
  { profile: tiktok, width: 1080, height: 1920 },
  { profile: instagramFeed, width: 1080, height: 1350 },
  { profile: xTimeline, width: 1080, height: 1080 },
] as const satisfies readonly { profile: PlatformProfile; width: number; height: number }[];

// Fractions of media width; callers can reserve room around an inline preview without changing media dimensions.
export function inlineChromeInsets(profile: PlatformProfile) {
  switch (profile.id) {
    case 'instagram-feed': return { above: 44 / 360, below: 58 / 360 };
    case 'x': return { above: 58 / 360, below: 38 / 360 };
    default: return { above: 0, below: 0 };
  }
}

export type PreviewMode = 'clean' | 'safe-zones' | 'interface';
