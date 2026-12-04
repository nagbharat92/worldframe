import { useCallback, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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
}

function artboardDetails(board: Artboard) {
  return `${aspectRatio(board)} · ${board.width} × ${board.height}`;
}

export function LabWorkspace({
  title, artboards, renderComposition, playback, inspectorIntro, inspectorNotice, inspectorFooter, tabs,
  selectedArtboardId, onSelectArtboard, viewKey, renderArtboardNote, activeTabId, onTabSelect,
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
  const { className, ...navigation } = useCanvasNavigation(canvas, setCamera, select);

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

  const zoom = camera?.zoom ?? 1;
  const x = -(camera?.center.x ?? 0) * zoom;
  const y = -(camera?.center.y ?? 0) * zoom;
  const inspectorAction = inspectorOpen ? 'Hide inspector' : 'Show inspector';
  return (
    <div className="workspace">
      <div className="canvas-dock">
        <p id={gestureHelpId} className="sr-only">
          Pan with the arrow keys, scroll, or Space and drag. Pinch or use Ctrl/⌘ + scroll to zoom.
        </p>
        <main className={`stage${className}`} aria-label={`${title} composition canvas`} aria-describedby={gestureHelpId}
          ref={canvas} tabIndex={0} {...navigation}>
          <span className="canvas-focus" aria-hidden="true">Arrow keys to pan</span>
          <div className="canvas-plane" style={{ transform: `translate(${x}px, ${y}px)` }} hidden={!camera}>
            {artboards.map(board => (
              <div className="artboard" key={board.id} data-artboard-id={board.id}
                data-selected={board.id === selectedId}
                style={{ left: board.position.x * zoom, top: board.position.y * zoom,
                  width: board.width * zoom, height: board.height * zoom }}>
                <div className="artboard-label">
                  <span>{board.name}</span>
                  <span>{artboardDetails(board)}</span>
                </div>
                <div className="artboard-content" style={{ width: board.width, height: board.height,
                  transform: `scale(${zoom})` }}>
                  {renderComposition(board)}
                </div>
                {renderArtboardNote?.(board)}
              </div>
            ))}
          </div>
        </main>
        <div className="viewport-tools" role="group" aria-label="Viewport controls" ref={toolbar}>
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
          <span className="tool-divider" aria-hidden="true" />
          <button type="button" aria-label={inspectorAction} title={inspectorAction} aria-controls={inspectorId}
            aria-expanded={inspectorOpen} onClick={() => setInspectorOpen(open => !open)}>
            <Icon name="panels" />
          </button>
        </div>
      </div>
      <aside id={inspectorId} className={`inspector${playback ? '' : ' inspector-without-playback'}`} hidden={!inspectorOpen} aria-label="Inspector">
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
