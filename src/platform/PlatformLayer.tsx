import { useId, useLayoutEffect, useState, type ReactNode, type RefObject } from 'react';
import { findCollisions } from './collisions';
import { measureProtectedFootprints } from './measure';
import type { PlatformProfile, PreviewMode, RegionId } from './profile';
import './platform-preview.css';

interface PlatformLayerProps {
  publication: RefObject<HTMLDivElement | null>;
  profile: PlatformProfile;
  mode: PreviewMode;
  viewing: boolean;
}

export function PlatformLayer({ publication, profile, mode, viewing }: PlatformLayerProps) {
  const enabled = mode !== 'clean' && !viewing;
  const [hits, setHits] = useState<ReturnType<typeof findCollisions>>([]);
  useLayoutEffect(() => {
    const root = publication.current;
    if (!root || !enabled) return;
    let frame: number | null = null;
    let previous = '';
    const measure = () => {
      frame = null;
      const round = (value: number) => Math.round(value * 100000) / 100000;
      const next = findCollisions(measureProtectedFootprints(root), profile.regions).map(({ bounds, ...hit }) => ({
        ...hit, bounds: { x: round(bounds.x), y: round(bounds.y), width: round(bounds.width), height: round(bounds.height) },
      }));
      const signature = JSON.stringify(next);
      if (signature !== previous) {
        previous = signature;
        setHits(next);
      }
    };
    const schedule = () => { frame ??= requestAnimationFrame(measure); };
    measure();
    const mutations = new MutationObserver(schedule);
    mutations.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    const resize = new ResizeObserver(schedule);
    resize.observe(root);
    document.fonts?.addEventListener('loadingdone', schedule);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      document.fonts?.removeEventListener('loadingdone', schedule);
    };
  }, [publication, profile, enabled]);

  if (mode === 'clean') return null;
  return <div className="platform-layer" data-profile={`${profile.id}@${profile.version}`} data-mode={mode}
    data-content-collisions={enabled ? hits.filter(hit => hit.presence === 'content').length : undefined} aria-hidden="true">
    {mode === 'safe-zones' && <svg viewBox="0 0 1 1" preserveAspectRatio="none">
      {profile.regions.map(({ id, x, y, width, height }) =>
        <rect key={id} data-region={id} className="platform-region" {...{ x, y, width, height }} />)}
    </svg>}
    {mode === 'interface' && <ReelsInterface profile={profile} />}
    {enabled && hits.length > 0 && <svg viewBox="0 0 1 1" preserveAspectRatio="none">
      {hits.map(({ role, bounds, presence, regions }, index) => <rect key={index} {...bounds}
        className="platform-collision" data-collision={role} data-presence={presence} data-regions={regions.join(' ')} />)}
    </svg>}
  </div>;
}

const icons = {
  heart: 'M12 20 4.6 12.8C-.2 8.1 7 1.7 12 7c5-5.3 12.2 1.1 7.4 5.8Z',
  comment: 'M20.5 11.5a8.5 8.5 0 0 1-12 7.8L4 20.5l1.1-4.2a8.5 8.5 0 1 1 15.4-4.8Z',
  share: 'M3 4h18l-6 16-4-7-8-9Zm8 9L21 4',
  bookmark: 'M6 4h12v16l-6-4-6 4Z',
  more: 'M5 12h.1m6.9 0h.1m6.9 0h.1',
  music: 'M10 17V6l9-2v11M10 17c0 3-6 4-6 1s6-4 6-1Zm9-2c0 3-6 4-6 1s6-4 6-1Z',
  home: 'm3 10 9-7 9 7v10h-6v-6H9v6H3Z',
  search: 'M15 15l5 5m-3-10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  create: 'M3 3h18v18H3Zm9 4v10m-5-5h10',
  reel: 'M3 3h18v18H3Zm0 5h18m-12 3v7l6-3.5Z',
  profile: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM4.5 18a8 8 0 0 1 15 0M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  camera: 'M3 7h5l2-3h4l2 3h5v13H3Zm13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
} as const;

function Glyph({ icon, x, y, size = 23 }: { icon: keyof typeof icons; x: number; y: number; size?: number }) {
  return <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24" overflow="visible">
    <path d={icons[icon]} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round" />
  </svg>;
}

function ReelsInterface({ profile }: { profile: PlatformProfile }) {
  const w = 360, h = 640;
  const scrim = useId();
  const place = (id: RegionId, draw: (width: number, height: number) => ReactNode) => {
    const region = profile.regions.find(item => item.id === id);
    return region && <g data-interface-region={id} transform={`translate(${w * region.x} ${h * region.y})`}>
      {draw(w * region.width, h * region.height)}
    </g>;
  };
  return <svg className="reels-interface" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
    <defs>
      <linearGradient id={`${scrim}-top`} x2="0" y2="1">
        <stop stopColor="var(--reels-scrim)" stopOpacity=".55" />
        <stop offset="100%" stopColor="var(--reels-scrim)" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${scrim}-bottom`} x2="0" y2="1">
        <stop stopColor="var(--reels-scrim)" stopOpacity="0" />
        <stop offset="100%" stopColor="var(--reels-scrim)" stopOpacity=".78" />
      </linearGradient>
    </defs>
    <rect width={w} height={65} fill={`url(#${scrim}-top)`} />
    <rect y={430} width={w} height={210} fill={`url(#${scrim}-bottom)`} />
    {place('top', (width, height) => <>
      <text x={14} y={height / 2 + 6} fontSize={19} fontWeight={700}>Reels</text>
      <Glyph icon="camera" x={width - 38} y={height / 2 - 11} />
    </>)}
    {place('account', (_width, height) => <>
      <Glyph icon="profile" x={4} y={height / 2 - 12} size={24} />
      <text x={36} y={height / 2 + 4} fontSize={12} fontWeight={650}>sample.studio</text>
      <rect x={123} y={height / 2 - 10} width={49} height={20} rx={5} fill="none" stroke="currentColor" opacity=".72" />
      <text x={147.5} y={height / 2 + 3.5} textAnchor="middle" fontSize={10} fontWeight={650}>Follow</text>
    </>)}
    {place('caption', (_width, height) =>
      <text x={4} y={height / 2 + 4} fontSize={12}>How the world’s population changed… <tspan opacity=".72">more</tspan></text>)}
    {place('audio', (_width, height) => <>
      <Glyph icon="music" x={3} y={height / 2 - 8} size={15} />
      <text x={22} y={height / 2 + 4} fontSize={11}>sample.studio · Original audio</text>
    </>)}
    {place('engagement', (width, height) => {
      const actions = [['heart', '1,284'], ['comment', '32'], ['share', '18'], ['bookmark', ''], ['more', '']] as const;
      return actions.map(([icon, count], index) => {
        const y = height - 36 - (actions.length - index) * 46;
        return <g key={icon}>
          <Glyph icon={icon} x={width / 2 - 12} y={y} size={24} />
          {count && <text x={width / 2} y={y + 36} textAnchor="middle" fontSize={10}>{count}</text>}
        </g>;
      }).concat(<g key="audio-tile">
        <rect x={width / 2 - 11} y={height - 31} width={22} height={22} rx={4} fill="none" stroke="currentColor" />
        <Glyph icon="music" x={width / 2 - 7} y={height - 27} size={14} />
      </g>);
    })}
    {place('navigation', (width, height) => <>
      <rect width={width} height={height} fill="var(--reels-scrim)" />
      {(['home', 'search', 'create', 'reel', 'profile'] as const).map((icon, index) =>
        <Glyph key={icon} icon={icon} x={width * (index + 0.5) / 5 - 10} y={height / 2 - 10} size={20} />)}
    </>)}
  </svg>;
}
