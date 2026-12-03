import { useCallback, useEffect, useRef, useState,
  type Dispatch, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent, type PointerEvent, type RefObject,
  type SetStateAction } from 'react';
import { panCamera, zoomCamera, type Camera, type Point } from './viewport';

type Drag = Point & { pointerId: number };

export function useCanvasNavigation(
  canvas: RefObject<HTMLElement | null>,
  setCamera: Dispatch<SetStateAction<Camera | null>>,
  select: (id: string | null) => void,
) {
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [dragging, setDragging] = useState(false);
  const space = useRef(false);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  const pan = useCallback((dx: number, dy: number) => {
    setCamera(view => view && panCamera(view, dx, dy));
  }, [setCamera]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const surface = element;
    let gestureScale: number | null = null;
    const fromClient = (x: number, y: number) => {
      const rect = element.getBoundingClientRect();
      return { x: x - rect.left - rect.width / 2, y: y - rect.top - rect.height / 2 };
    };
    function zoom(factor: number, offset?: Point) {
      setCamera(view => view && zoomCamera(view, view.zoom * factor, offset));
    }

    function wheel(event: WheelEvent) {
      event.preventDefault();
      if (gestureScale !== null) return;
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? surface.clientHeight : 1;
      if (event.ctrlKey || event.metaKey) {
        zoom(Math.exp(-event.deltaY * unit * 0.0025), fromClient(event.clientX, event.clientY));
      } else {
        pan(-event.deltaX * unit, -event.deltaY * unit);
      }
    }

    // Safari can send native gesture events instead of a Ctrl+wheel pinch.
    function gesture(event: Event) {
      if (!('scale' in event) || typeof event.scale !== 'number' || event.scale <= 0) return;
      event.preventDefault();
      if (event.type === 'gesturestart') gestureScale = 1;
      if (event.type === 'gesturechange' && gestureScale !== null) {
        const offset = 'clientX' in event && typeof event.clientX === 'number'
          && 'clientY' in event && typeof event.clientY === 'number'
          ? fromClient(event.clientX, event.clientY) : undefined;
        zoom(event.scale / gestureScale, offset);
        gestureScale = event.scale;
      }
      if (event.type === 'gestureend') gestureScale = null;
    }

    function keyDown(event: KeyboardEvent) {
      if (event.code !== 'Space' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey
        || (event.target !== document.body && event.target !== element)) return;
      event.preventDefault();
      if (!space.current) {
        space.current = true;
        setSpaceHeld(true);
      }
    }

    function releaseSpace() {
      space.current = false;
      setSpaceHeld(false);
    }

    function keyUp(event: KeyboardEvent) {
      if (event.code === 'Space') releaseSpace();
    }

    function blur() {
      releaseSpace();
      if (drag.current && surface.hasPointerCapture(drag.current.pointerId)) {
        surface.releasePointerCapture(drag.current.pointerId);
      }
      drag.current = null;
      setDragging(false);
      gestureScale = null;
    }

    element.addEventListener('wheel', wheel, { passive: false });
    const gestureEvents = ['gesturestart', 'gesturechange', 'gestureend'];
    gestureEvents.forEach(name => element.addEventListener(name, gesture, { passive: false }));
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', blur);
    return () => {
      element.removeEventListener('wheel', wheel);
      gestureEvents.forEach(name => element.removeEventListener(name, gesture));
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
    };
  }, [canvas, pan, setCamera]);

  function endDrag(event: PointerEvent<HTMLElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  return {
    className: dragging ? ' is-dragging' : spaceHeld ? ' can-pan' : '',
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (!event.isPrimary || event.button !== 0) return;
      event.currentTarget.focus({ preventScroll: true });
      suppressClick.current = space.current;
      if (!space.current) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      setDragging(true);
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const current = drag.current;
      if (current?.pointerId !== event.pointerId) return;
      pan(event.clientX - current.x, event.clientY - current.y);
      drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onLostPointerCapture: endDrag,
    onClick(event: MouseEvent<HTMLElement>) {
      if (suppressClick.current) return;
      if (event.target instanceof Element) {
        select(event.target.closest<HTMLElement>('[data-artboard-id]')?.dataset.artboardId ?? null);
      }
    },
    onKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
      const arrows: Record<string, Point> = {
        ArrowLeft: { x: 48, y: 0 }, ArrowRight: { x: -48, y: 0 },
        ArrowUp: { x: 0, y: 48 }, ArrowDown: { x: 0, y: -48 },
      };
      const delta = arrows[event.key];
      if (!delta || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      pan(delta.x, delta.y);
    },
  };
}
