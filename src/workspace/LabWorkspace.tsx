import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icons';
import { useCanvasNavigation } from './useCanvasNavigation';
import { artboardBounds, aspectRatio, fitCamera, MAX_ZOOM, MIN_ZOOM, zoomCamera,
  type Artboard, type Camera } from './viewport';

interface LabWorkspaceProps {
  title: string;
  artboards: readonly Artboard[];
  renderComposition: (artboard: Artboard) => ReactNode;
  children: ReactNode;
}

function artboardDetails(board: Artboard) {
  return `${aspectRatio(board)} · ${board.width} × ${board.height}`;
}

export function LabWorkspace({ title, artboards, renderComposition, children }: LabWorkspaceProps) {
  const inspectorId = useId();
  const gestureHelpId = useId();
  const [inspectorOpen, setInspectorOpen] = useState(() => !window.matchMedia('(max-width: 760px)').matches);
  const [selectedId, select] = useState<string | null>(artboards[0]?.id ?? null);
  const selected = artboards.find(board => board.id === selectedId);
  const canvas = useRef<HTMLElement>(null);
  const home = useRef<Camera>(null);
  const [camera, setCamera] = useState<Camera | null>(null);
  const { className, ...navigation } = useCanvasNavigation(canvas, setCamera, select);

  useLayoutEffect(() => {
    const node = canvas.current;
    if (!node || home.current || artboards.length === 0) return;
    const initial = fitCamera(node.getBoundingClientRect(), artboardBounds(artboards));
    home.current = initial;
    setCamera(initial);
  }, [artboards]);

  function fit(boards: readonly Artboard[]) {
    if (canvas.current) setCamera(fitCamera(canvas.current.getBoundingClientRect(), artboardBounds(boards)));
  }

  function zoomBy(factor: number) {
    setCamera(view => view && zoomCamera(view, view.zoom * factor));
  }

  const zoom = camera?.zoom ?? 1;
  const x = -(camera?.center.x ?? 0) * zoom;
  const y = -(camera?.center.y ?? 0) * zoom;
  return (
    <div className="lab">
      <header className="lab-header">
        <div className="lab-title">
          <span className="product-name">Worldframe</span>
          <span className="title-divider" aria-hidden="true" />
          <h1>{title}</h1>
        </div>
        <button type="button" className="inspector-toggle" aria-controls={inspectorId}
          aria-expanded={inspectorOpen} onClick={() => setInspectorOpen(open => !open)}>
          <Icon name="panels" />
          <span>Inspector</span>
        </button>
      </header>
      <div className="workspace">
        <main className={`stage${className}`} aria-label="Composition canvas" aria-describedby={gestureHelpId}
          ref={canvas} tabIndex={0} {...navigation}>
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
              </div>
            ))}
          </div>
        </main>
        <aside id={inspectorId} className="inspector" hidden={!inspectorOpen} aria-label="Inspector">
          <h2>Inspector</h2>
          <section aria-labelledby={`${inspectorId}-artboards`}>
            <h3 id={`${inspectorId}-artboards`}>Artboards</h3>
            <div className="artboard-list">
              {artboards.map(board => (
                <button type="button" className="panel-button artboard-option" key={board.id}
                  aria-pressed={board.id === selectedId} onClick={() => select(board.id)}>
                  <span>{board.name}</span><span>{artboardDetails(board)}</span>
                </button>
              ))}
            </div>
          </section>
          <section aria-labelledby={`${inspectorId}-viewport`}>
            <h3 id={`${inspectorId}-viewport`}>Viewport</h3>
            <div className="zoom-row">
              <button type="button" className="panel-button icon-button" aria-label="Zoom out"
                disabled={!camera || zoom <= MIN_ZOOM} onClick={() => zoomBy(1 / 1.25)}>
                <Icon name="minus" />
              </button>
              <output className="zoom-value" aria-label="Current zoom">{Math.round(zoom * 100)}%</output>
              <button type="button" className="panel-button icon-button" aria-label="Zoom in"
                disabled={!camera || zoom >= MAX_ZOOM} onClick={() => zoomBy(1.25)}>
                <Icon name="plus" />
              </button>
            </div>
            <div className="panel-actions">
              <button type="button" className="panel-button" disabled={!camera || !selected}
                onClick={() => selected && fit([selected])}>Fit selected</button>
              <button type="button" className="panel-button" disabled={!camera || artboards.length === 0}
                onClick={() => fit(artboards)}>Fit all</button>
              <button type="button" className="panel-button" disabled={!camera}
                onClick={() => setCamera(home.current)}>Reset viewport</button>
            </div>
            <p className="control-hint" id={gestureHelpId}>Scroll or hold Space and drag to pan. Pinch or use Ctrl/⌘ + scroll to zoom.</p>
          </section>
          {children}
        </aside>
      </div>
    </div>
  );
}
