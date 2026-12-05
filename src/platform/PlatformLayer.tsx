import { useId, useLayoutEffect, useState, type ReactNode, type RefObject } from 'react';
import { findCollisions } from './collisions';
import { measureProtectedFootprints } from './measure';
import { inlineChromeInsets, type PlatformProfile, type PreviewMode, type RegionId } from './profile';
import './platform-preview.css';
import './destination-interface.css';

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
    data-context={mode === 'interface' && profile.presentation.variant === 'inline-video' ? 'inline' : undefined}
    data-content-collisions={enabled ? hits.filter(hit => hit.presence === 'content').length : undefined} aria-hidden="true">
    {mode === 'safe-zones' && <svg viewBox="0 0 1 1" preserveAspectRatio="none">
      {profile.regions.map(({ id, x, y, width, height }) =>
        <rect key={id} data-region={id} className="platform-region" {...{ x, y, width, height }} />)}
    </svg>}
    {mode === 'interface' && <DestinationInterface profile={profile} />}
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
  like: 'M8 10v11H3V10Zm0 0 5-7c2 0 2 3 1 6h5a2 2 0 0 1 2 2.5l-2 7.5a2 2 0 0 1-2 2H8',
  dislike: 'M8 14V3H3v11Zm0 0 5 7c2 0 2-3 1-6h5a2 2 0 0 0 2-2.5L19 5a2 2 0 0 0-2-2H8',
  remix: 'M12 2a10 10 0 1 1-7.1 2.9M5 2v4h4m1 2v8l6-4Z',
  quickShare: 'm13 4 8 7-8 7v-4C8 14 5 16 3 20c0-7 3-11 10-12Z',
  people: 'M14 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM5 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2Zm12-15a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v2',
  inbox: 'M3 4h18v13h-4l-5 4-5-4H3Zm5 7h8',
  subscriptions: 'M6 3h12M4 6h16M3 9h18v12H3Zm7 3v6l5-3Z',
  muted: 'M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5',
  repost: 'm3 8 3-3 3 3M6 5v12h9m6-1-3 3-3-3m3 3V7H9',
  views: 'M5 19v-5m5 5V7m5 12V4m5 15v-9',
  upload: 'M12 16V3m-4 4 4-4 4 4M5 12v9h14v-9',
} as const;

function Glyph({ icon, x, y, size = 23 }: { icon: keyof typeof icons; x: number; y: number; size?: number }) {
  return <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24" overflow="visible">
    <path d={icons[icon]} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round" />
  </svg>;
}

function DestinationInterface({ profile }: { profile: PlatformProfile }) {
  switch (profile.id) {
    case 'instagram-reels': return <ReelsInterface profile={profile} />;
    case 'youtube-shorts':
    case 'tiktok': return <ShortVideoInterface profile={profile} />;
    case 'instagram-feed':
    case 'x': return <InlineVideoInterface profile={profile} />;
  }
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

function placeRegion(profile: PlatformProfile, frameHeight: number, id: RegionId,
  draw: (width: number, height: number) => ReactNode) {
  const region = profile.regions.find(item => item.id === id);
  if (!region) return null;
  const w = 360;
  return <g data-interface-region={id} transform={`translate(${w * region.x} ${frameHeight * region.y})`}>
    {draw(w * region.width, frameHeight * region.height)}
  </g>;
}

function ShortVideoInterface({ profile }: { profile: PlatformProfile }) {
  const shorts = profile.id === 'youtube-shorts';
  const scrim = useId();
  const h = 640;
  const actions = shorts
    ? [['like', '1.2K'], ['dislike', 'Dislike'], ['comment', '32'], ['quickShare', 'Share'], ['remix', 'Remix']] as const
    : [['profile', '+'], ['heart', '1.2K'], ['comment', '32'], ['bookmark', '95'], ['quickShare', '18']] as const;
  const navigation = shorts
    ? [['home', 'Home'], ['reel', 'Shorts'], ['create', ''], ['subscriptions', 'Subscriptions'], ['profile', 'You']] as const
    : [['home', 'Home'], ['people', 'Friends'], ['create', ''], ['inbox', 'Inbox'], ['profile', 'Profile']] as const;
  const place = (id: RegionId, draw: (width: number, height: number) => ReactNode) =>
    placeRegion(profile, h, id, draw);
  const top = (profile.regions.find(region => region.id === 'top')?.height ?? 0) * h;
  const lower = (profile.regions.find(region => region.id === 'account')?.y ?? 1) * h;
  return <svg className="destination-interface destination-short-video" viewBox={`0 0 360 ${h}`} preserveAspectRatio="none">
    <defs>
      <linearGradient id={`${scrim}-top`} x2="0%" y2="100%">
        <stop stopColor="#000" stopOpacity=".65" />
        <stop offset="100%" stopColor="#000" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${scrim}-bottom`} x2="0%" y2="100%">
        <stop stopColor="#000" stopOpacity="0" />
        <stop offset="100%" stopColor="#000" stopOpacity=".79" />
      </linearGradient>
    </defs>
    <rect width={360} height={top} fill={`url(#${scrim}-top)`} />
    <rect y={lower - 12} width={360} height={h - lower + 12} fill={`url(#${scrim}-bottom)`} />
    {place('top', (width, height) => <>
      {shorts ? <>
        <text x={14} y={height / 2 + 7} fontSize={21} fontWeight={750}>Shorts</text>
        <Glyph icon="search" x={width - 74} y={height / 2 - 10} size={20} />
        <Glyph icon="more" x={width - 36} y={height / 2 - 10} size={20} />
      </> : <>
        <text x={14} y={height / 2 + 4} fontSize={11} fontWeight={750}>LIVE</text>
        <text x={width / 2 - 15} y={height / 2 + 4} textAnchor="end" fontSize={14} opacity=".82">Following</text>
        <text x={width / 2 + 37} y={height / 2 + 4} textAnchor="middle" fontSize={14} fontWeight={750}>For You</text>
        <rect x={width / 2 + 25} y={height / 2 + 11} width={24} height={2} rx={1} />
        <Glyph icon="search" x={width - 35} y={height / 2 - 11} size={22} />
      </>}
    </>)}
    {place('account', (_width, height) => <>
      {shorts && <Glyph icon="profile" x={3} y={height / 2 - 11} size={22} />}
      <text x={shorts ? 31 : 3} y={height / 2 + 4} fontSize={12} fontWeight={750}>
        {shorts ? '@samplestudio' : 'sample.studio'}
      </text>
      {shorts && <>
        <rect x={127} y={height / 2 - 10} width={66} height={20} rx={10} fill="#fff" />
        <text x={160} y={height / 2 + 3.5} textAnchor="middle" fontSize={10} fontWeight={750} fill="#111"
          className="destination-pill-label">Subscribe</text>
      </>}
    </>)}
    {place('caption', (_width, height) => <>
      <text x={3} y={shorts ? height / 2 + 4 : height / 2 - 3} fontSize={12}>How the world’s population changed…</text>
      {!shorts && <text x={3} y={height / 2 + 13} fontSize={11} opacity=".8">#population <tspan fontWeight={700}>more</tspan></text>}
    </>)}
    {place('audio', (_width, height) => <>
      <Glyph icon="music" x={3} y={height / 2 - 8} size={15} />
      <text x={23} y={height / 2 + 4} fontSize={11}>{shorts ? 'Original sound' : 'original sound – sample.studio'}</text>
    </>)}
    {place('engagement', (width, height) => {
      const step = (height - 41) / actions.length;
      return <>
        {actions.map(([icon, label], index) => {
          const y = index * step + (step - 38) / 2;
          return <g key={icon}>
            <Glyph icon={icon} x={width / 2 - 12} y={y} size={24} />
            {label === '+' && <circle cx={width / 2} cy={y + 25} r={7} fill="#e62950" />}
            <text x={width / 2} y={y + (label === '+' ? 28.5 : 38)} textAnchor="middle" fontSize={10}>{label}</text>
          </g>;
        })}
        <rect x={width / 2 - 13} y={height - 33} width={26} height={26} rx={shorts ? 5 : 13}
          fill="#252525" stroke="currentColor" strokeOpacity=".65" />
        <Glyph icon="music" x={width / 2 - 7} y={height - 27} size={14} />
      </>;
    })}
    {place('navigation', (width, height) => <>
      <rect width={width} height={height} fill="#0a0a0a" />
      {shorts && <rect width={width * .26} height={2} fill="#ff2343" />}
      {navigation.map(([icon, label], index) => {
        const x = width * (index + .5) / navigation.length;
        return <g key={icon} opacity={shorts ? (index === 1 ? 1 : .84) : (index === 0 || !label ? 1 : .74)}>
          <Glyph icon={icon} x={x - 9} y={(height - 18) / 2 - (label ? 5 : 0)} size={18} />
          {label && <text x={x} y={height / 2 + 14} textAnchor="middle" fontSize={8.5}>{label}</text>}
        </g>;
      })}
    </>)}
  </svg>;
}

function InlineVideoInterface({ profile }: { profile: PlatformProfile }) {
  const instagram = profile.id === 'instagram-feed';
  const w = 360, h = instagram ? 450 : 360;
  const insets = inlineChromeInsets(profile);
  const above = insets.above * w, below = insets.below * w;
  return <svg className={`destination-interface destination-inline ${instagram ? 'destination-feed' : 'destination-x'}`}
    viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
    <g data-interface-context="post-header" transform={`translate(0 ${-above})`}>
      <rect width={w} height={above} className="destination-post-panel" />
      <circle cx={25} cy={instagram ? 22 : 19} r={13} fill={instagram ? '#5f3951' : '#364962'} />
      <Glyph icon="profile" x={17} y={instagram ? 14 : 11} size={16} />
      <text x={45} y={instagram ? 26 : 23} fontSize={12} fontWeight={750}>{instagram ? 'sample.studio' : 'Sample Studio'}</text>
      {!instagram && <text x={134} y={23} fontSize={11} className="destination-post-muted">@samplestudio · 2h</text>}
      {!instagram && <text x={45} y={44} fontSize={12}>How the world’s population changed over time.</text>}
      <Glyph icon="more" x={w - 32} y={instagram ? 13 : 10} size={18} />
    </g>
    {placeRegion(profile, h, 'video-controls', (width, height) => {
      const radius = Math.min(13, width / 2, height / 2);
      return <>
        <circle cx={width / 2} cy={height / 2} r={radius} fill="#111" fillOpacity=".77" />
        <Glyph icon="muted" x={width / 2 - radius * .6} y={height / 2 - radius * .6} size={radius * 1.2} />
      </>;
    })}
    <g data-interface-context="post-footer" transform={`translate(0 ${h})`}>
      <rect width={w} height={below} className="destination-post-panel" />
      {instagram ? <>
        <Glyph icon="heart" x={14} y={8} size={20} />
        <Glyph icon="comment" x={45} y={8} size={20} />
        <Glyph icon="share" x={76} y={8} size={20} />
        <Glyph icon="bookmark" x={w - 34} y={8} size={20} />
        <text x={14} y={46} fontSize={11}><tspan fontWeight={750}>sample.studio</tspan> How the world’s population changed…</text>
      </> : <g className="destination-post-muted">
        <Glyph icon="comment" x={16} y={11} size={15} /><text x={37} y={22} fontSize={10}>32</text>
        <Glyph icon="repost" x={77} y={11} size={15} /><text x={98} y={22} fontSize={10}>18</text>
        <Glyph icon="heart" x={140} y={11} size={15} /><text x={161} y={22} fontSize={10}>480</text>
        <Glyph icon="views" x={209} y={11} size={15} /><text x={230} y={22} fontSize={10}>8.5K</text>
        <Glyph icon="bookmark" x={287} y={11} size={15} />
        <Glyph icon="upload" x={325} y={11} size={15} />
      </g>}
    </g>
  </svg>;
}
