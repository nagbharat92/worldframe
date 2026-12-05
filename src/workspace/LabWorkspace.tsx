import { useCallback, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PlatformLayer } from '../platform/PlatformLayer';
import type { PlatformProfile, PreviewMode } from '../platform/profile';
import { Icon } from './Icons';
import { InspectorTabs, type InspectorTab } from './InspectorTabs';
import { useCanvasNavigation } from './useCanvasNavigation';
import { artboardBounds, aspectRatio, fitCamera, MAX_ZOOM, MIN_ZOOM, zoomCamera,
  type Artboard, type Camera } from './viewport';

interface LabWorkspaceProps {
  title: string;
  artboards: readonly Artboard[];
  renderComposition: (artboard: Artboard) => ReactNode;
  playback?: ReactNode;
  selectedArtboardId?: string;
  onSelectArtboard?: (id: string) => void;
  viewKey?: string;
  renderArtboardNote?: (artboard: Artboard) => ReactNode;
  activeTabId?: string;
  onTabSelect?: (id: string) => void;
  inspectorIntro?: ReactNode;
  inspectorNotice?: ReactNode;
  inspectorFooter?: ReactNode;
  tabs: readonly InspectorTab[];
  platform?: PlatformProfile;
  mobilePlayback?: { playing: boolean; disabled: boolean; toggle: () => void };
}

function ArtboardPreview({ children, profile, mode, viewing }: {
  children: ReactNode; profile?: PlatformProfile; mode: PreviewMode; viewing: boolean;
}) {
  const publication = useRef<HTMLDivElement>(null);
  return <>
    <div className="publication-artwork" ref={publication}>{children}</div>
    {profile && <PlatformLayer publication={publication} profile={profile} mode={mode} viewing={viewing} />}
  </>;
}

function artboardDetails(board: Artboard) {
  return `${aspectRatio(board)} · ${board.width} × ${board.height}`;
}

export function LabWorkspace({
  title, artboards, renderComposition, playback, inspectorIntro, inspectorNotice, inspectorFooter, tabs,
  selectedArtboardId, onSelectArtboard, viewKey, renderArtboardNote, activeTabId, onTabSelect,
  platform, mobilePlayback,
}: LabWorkspaceProps) {
  const inspectorId = useId();
  const gestureHelpId = useId();
  const [inspectorOpen, setInspectorOpen] = useState(() => !window.matchMedia('(max-width: 760px)').matches);
  const [localSelection, setLocalSelection] = useState<string | null>(artboards[0]?.id ?? null);
  const selectedId = selectedArtboardId ?? localSelection;
  const select = useCallback((id: string | null) => {
    if (onSelectArtboard) { if (id) onSelectArtboard(id); }
    else setLocalSelection(id);
  }, [onSelectArtboard]);
  const selected = artboards.find(board => board.id === selectedId);
  const canvas = useRef<HTMLElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const home = useRef<Camera>(null);
  const previousView = useRef(viewKey);
  const [camera, setCamera] = useState<Camera | null>(null);
  const [mode, setMode] = useState<PreviewMode>('clean');
  const [mobile, setMobile] = useState(false);
  const [mobileMode, setMobileMode] = useState<Exclude<PreviewMode, 'safe-zones'>>('clean');
  const [mobileZoom, setMobileZoom] = useState(0);
  const previewButton = useRef<HTMLButtonElement>(null);
  const returnButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const { className, ...navigation } = useCanvasNavigation(canvas, setCamera, select, !mobile);

  useLayoutEffect(() => {
    if (!mobile) {
      if (restoreFocus.current) previewButton.current?.focus();
      restoreFocus.current = false;
      return;
    }
    restoreFocus.current = true;
    returnButton.current?.focus();
  }, [mobile]);

  useLayoutEffect(() => {
    const stage = canvas.current;
    const tools = toolbar.current;
    if (!mobile || !stage || !tools || !selected) return;
    const measure = () => setMobileZoom(Math.max(0, Math.min(
      390 / selected.width, (stage.clientWidth - 24) / selected.width,
      (stage.clientHeight - tools.offsetHeight - 36) / selected.height,
    )));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(tools);
    return () => observer.disconnect();
  }, [mobile, selected]);

  useLayoutEffect(() => {
    const node = canvas.current;
    const tools = toolbar.current;
    if (!node || !tools || (home.current && previousView.current === viewKey) || artboards.length === 0) return;
    const initial = frameArtboards(node, tools, artboards);
    previousView.current = viewKey;
    home.current = initial;
    setCamera(initial);
  }, [artboards, viewKey]);

  function fit(boards: readonly Artboard[]) {
    if (canvas.current && toolbar.current) setCamera(frameArtboards(canvas.current, toolbar.current, boards));
  }

  function zoomBy(factor: number) {
    setCamera(view => view && zoomCamera(view, view.zoom * factor));
  }

  const zoom = mobile ? mobileZoom : camera?.zoom ?? 1;
  const x = -(camera?.center.x ?? 0) * zoom;
  const y = -(camera?.center.y ?? 0) * zoom;
  const inspectorAction = inspectorOpen ? 'Hide inspector' : 'Show inspector';
  return (
    <div className={`workspace${mobile ? ' workspace-mobile-preview' : ''}`}
      onKeyDown={event => { if (mobile && event.key === 'Escape' && !event.defaultPrevented) setMobile(false); }}>
      <div className="canvas-dock">
        <p id={gestureHelpId} className="sr-only">
          Pan with the arrow keys, scroll, or Space and drag. Pinch or use Ctrl/⌘ + scroll to zoom.
        </p>
        <main className={`stage${mobile ? ' stage-mobile-preview' : className}`}
          aria-label={mobile ? 'Mobile viewing preview' : `${title} composition canvas`}
          aria-describedby={mobile ? undefined : gestureHelpId}
          ref={canvas} tabIndex={mobile ? undefined : 0} {...(mobile ? {} : navigation)}>
          {!mobile && <span className="canvas-focus" aria-hidden="true">Arrow keys to pan</span>}
          <div className="canvas-plane" style={mobile ? undefined : { transform: `translate(${x}px, ${y}px)` }}
            hidden={mobile ? !mobileZoom : !camera}>
            {artboards.map(board => (
              <div className="artboard" key={board.id} data-artboard-id={board.id}
                hidden={mobile && board.id !== selectedId}
                data-selected={board.id === selectedId}
                style={{ left: mobile ? 0 : board.position.x * zoom, top: mobile ? 0 : board.position.y * zoom,
                  width: board.width * zoom, height: board.height * zoom }}>
                {!mobile && <div className="artboard-label">
                  <span>{board.name}</span>
                  <span>{artboardDetails(board)}</span>
                </div>}
                <div className="artboard-content" style={{ width: board.width, height: board.height,
                  transform: `scale(${zoom})` }}>
                  {platform ? <ArtboardPreview profile={aspectRatio(board) === platform.presentation.aspectRatio ? platform : undefined}
                    mode={mobile ? mobileMode : mode} viewing={mobile}>{renderComposition(board)}</ArtboardPreview>
                    : renderComposition(board)}
                </div>
                {!mobile && renderArtboardNote?.(board)}
              </div>
            ))}
          </div>
        </main>
        <div className="viewport-tools" role="group" aria-label="Viewport controls" ref={toolbar}>
          {mobile ? <>
            <button type="button" className="viewport-return" ref={returnButton} onClick={() => setMobile(false)}>
              <Icon name="back" /> <span>Workspace</span>
            </button>
            <span className="tool-divider" aria-hidden="true" />
            {mobilePlayback && <button type="button" aria-label={mobilePlayback.playing ? 'Pause' : 'Play'}
              title={mobilePlayback.playing ? 'Pause' : 'Play'} disabled={mobilePlayback.disabled} onClick={mobilePlayback.toggle}>
              <Icon name={mobilePlayback.playing ? 'pause' : 'play'} />
            </button>}
          </> : <>
          <button type="button" aria-label="Zoom out" title="Zoom out"
            disabled={!camera || zoom <= MIN_ZOOM} onClick={() => zoomBy(1 / 1.25)}>
            <Icon name="minus" />
          </button>
          <output className="zoom-value" aria-label="Current zoom" aria-live="off"
            title="Pinch or Ctrl/⌘ + scroll over the canvas to zoom.">{Math.round(zoom * 100)}%</output>
          <button type="button" aria-label="Zoom in" title="Zoom in"
            disabled={!camera || zoom >= MAX_ZOOM} onClick={() => zoomBy(1.25)}>
            <Icon name="plus" />
          </button>
          <span className="tool-divider" aria-hidden="true" />
          <button type="button" aria-label="Fit selected artboard" title="Fit selected artboard"
            disabled={!camera || !selected} onClick={() => selected && fit([selected])}>
            <Icon name="fitSelection" />
          </button>
          <button type="button" aria-label="Fit all artboards" title="Fit all artboards"
            disabled={!camera || artboards.length === 0} onClick={() => fit(artboards)}>
            <Icon name="fitAll" />
          </button>
          <button type="button" aria-label="Reset viewport" title="Reset viewport"
            disabled={!camera} onClick={() => setCamera(home.current)}>
            <Icon name="home" />
          </button>
          </>}
          {platform && <>
            <span className="tool-divider" aria-hidden="true" />
            <select className="viewport-mode" aria-label="Artboard preview"
              title={`${platform.label} preview · Estimated interface regions`}
              disabled={mobile && (!selected || aspectRatio(selected) !== platform.presentation.aspectRatio)}
              value={mobile ? mobileMode : mode} onChange={event => {
                const next = event.target.value as PreviewMode;
                if (!mobile) setMode(next);
                else if (next !== 'safe-zones') setMobileMode(next);
              }}>
              <option value="clean">Clean artwork</option>
              {!mobile && <option value="safe-zones">Safe zones</option>}
              <option value="interface">Platform interface</option>
            </select>
            {!mobile && <button type="button" aria-label="Mobile preview" title="Mobile preview"
              ref={previewButton} disabled={!selected} onClick={() => {
                setMobileMode(mode === 'interface' && selected && aspectRatio(selected) === platform.presentation.aspectRatio
                  ? 'interface' : 'clean');
                setMobile(true);
              }}>
              <Icon name="phone" />
            </button>}
          </>}
          {!mobile && <><span className="tool-divider" aria-hidden="true" />
          <button type="button" aria-label={inspectorAction} title={inspectorAction} aria-controls={inspectorId}
            aria-expanded={inspectorOpen} onClick={() => setInspectorOpen(open => !open)}>
            <Icon name="panels" />
          </button></>}
        </div>
      </div>
      <aside id={inspectorId} className={`inspector${playback ? '' : ' inspector-without-playback'}`} hidden={!inspectorOpen || mobile} aria-label="Inspector">
        {playback}
        <InspectorTabs key={tabs.map(tab => tab.id).join('/')} tabs={tabs} notice={inspectorNotice} footer={inspectorFooter}
          activeId={activeTabId} onSelect={onTabSelect}>
          {inspectorIntro}
          <details className="inspector-artboards">
            <summary><span>Artboards</span><span className="group-meta">{selected?.name ?? `${artboards.length}`}</span></summary>
            <div className="artboard-list">
              {artboards.map(board => (
                <button type="button" className="panel-button artboard-option" key={board.id}
                  aria-pressed={board.id === selectedId} onClick={() => select(board.id)}>
                  <span>{board.name}</span><span>{artboardDetails(board)}</span>
                </button>
              ))}
            </div>
          </details>
        </InspectorTabs>
      </aside>
    </div>
  );
}

function frameArtboards(canvas: HTMLElement, toolbar: HTMLElement, boards: readonly Artboard[]) {
  const area = canvas.getBoundingClientRect();
  return fitCamera(area, artboardBounds(boards), Math.max(0, area.bottom - toolbar.getBoundingClientRect().top));
}
