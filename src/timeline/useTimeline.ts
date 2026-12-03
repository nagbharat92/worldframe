import { useEffect, useRef, useState } from 'react';
import { clampProgress, progressAt } from './timeline';

interface TimelineState {
  anchor: number;
  startedAt: number | null;
  durationMs: number;
  loop: boolean;
}

function read(state: TimelineState, now: number) {
  return state.startedAt === null
    ? state.anchor : progressAt(state.anchor, now - state.startedAt, state.durationMs, state.loop);
}

export function useTimeline(initialDuration: number) {
  const clock = useRef<TimelineState>({ anchor: 0, startedAt: null, durationMs: initialDuration * 1000, loop: false });
  const [view, setView] = useState({ progress: 0, playing: false, duration: initialDuration, loop: false });

  function apply(next: TimelineState) {
    clock.current = next;
    setView({ progress: next.anchor, playing: next.startedAt !== null, duration: next.durationMs / 1000, loop: next.loop });
  }

  useEffect(() => {
    if (!view.playing) return;
    let request: number;
    function tick(now: number) {
      const state = clock.current;
      if (state.startedAt === null) return;
      const progress = read(state, now);
      if (progress === 1) {
        apply({ ...state, anchor: 1, startedAt: null });
      } else {
        setView({ progress, playing: true, duration: state.durationMs / 1000, loop: state.loop });
        request = requestAnimationFrame(tick);
      }
    }
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [view.playing]);

  return {
    ...view,
    playPause() {
      const state = clock.current;
      const now = performance.now();
      const progress = read(state, now);
      if (state.startedAt !== null) apply({ ...state, anchor: progress, startedAt: null });
      else apply({ ...state, anchor: progress === 1 ? 0 : progress, startedAt: now });
    },
    restart() {
      const state = clock.current;
      apply({ ...state, anchor: 0, startedAt: state.startedAt === null ? null : performance.now() });
    },
    seek(progress: number) {
      apply({ ...clock.current, anchor: clampProgress(progress), startedAt: null });
    },
    setDuration(seconds: number) {
      const state = clock.current;
      const now = performance.now();
      const anchor = read(state, now);
      apply({
        ...state, anchor, durationMs: seconds * 1000,
        startedAt: state.startedAt === null || anchor === 1 ? null : now,
      });
    },
    setLoop(loop: boolean) {
      const state = clock.current;
      const now = performance.now();
      const anchor = read(state, now);
      apply({ ...state, loop, anchor, startedAt: state.startedAt === null || anchor === 1 ? null : now });
    },
  };
}
