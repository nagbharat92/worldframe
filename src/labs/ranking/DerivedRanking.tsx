import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { adaptiveLayout, type AdaptiveLayout } from '../../components/composition/adaptiveLayout';
import { prepareRankingMotion } from '../../components/ranking/rankingMotion';
import type { PlatformProfile } from '../../platform/profile';
import { validateRendered, validationTimes, type ValidationStatus } from '../../platform/validate';
import { PopulationRanking } from '../../templates/population-ranking/PopulationRanking';
import type { ComponentProps } from 'react';
import './derived-ranking.css';

type Master = Omit<ComponentProps<typeof PopulationRanking>, 'episodeSeconds' | 'adaptive' | 'onLayoutWarning'>;
const modes = ['authored', 'compact', 'readable'] as const;

export function DerivedRanking({ master, seconds, width, height, profile, report }: {
  master: Master; seconds: number; width: number; height: number; profile: PlatformProfile;
  report: (id: string, status: ValidationStatus) => void;
}) {
  const times = useMemo(() => {
    const { motion, ranking } = master.creative;
    const { changeTimes } = prepareRankingMotion(master.dataset, ranking.layout.visibleRows, motion.ranking,
      motion.timing.story, motion.timing.story + motion.timing.ending);
    return validationTimes(motion, master.dataset.endYear - master.dataset.startYear, changeTimes);
  }, [master.creative.motion, master.creative.ranking.layout.visibleRows, master.dataset]);
  const layouts = useMemo(() => modes.map(mode => adaptiveLayout(width, height, profile.regions, master.creative.stack, mode)),
    [width, height, profile, master.creative.stack]);
  const [density, choose] = useState<AdaptiveLayout['density']>('authored');
  const chosen = layouts.find(layout => layout.density === density) ?? layouts[0];
  return <>
    <PopulationRanking {...master} episodeSeconds={seconds} adaptive={chosen} />
    <LayoutProbe {...{ master, layouts, times, profile, report, choose }} />
  </>;
}

const LayoutProbe = memo(function LayoutProbe({ master, layouts, times, profile, report, choose }: {
  master: Master; layouts: AdaptiveLayout[]; times: number[]; profile: PlatformProfile;
  report: (id: string, status: ValidationStatus) => void;
  choose: (density: AdaptiveLayout['density']) => void;
}) {
  const [run, setRun] = useState({ layout: 0, index: -1, done: false });
  const root = useRef<HTMLDivElement>(null);
  const probeOrder = useMemo(() => {
    const middle = times.findIndex(time => time >= master.creative.motion.timing.intro + master.creative.motion.timing.story / 2);
    return [times[middle], ...times.filter((_, index) => index !== middle)];
  }, [times, master.creative.motion]);
  useEffect(() => {
    setRun({ layout: 0, index: -1, done: false });
    report(profile.id, { state: 'checking', checked: 0, total: times.length });
  }, [master, layouts, times, report, profile.id]);
  useEffect(() => {
    if (!root.current || run.done || run.index < 0) {
      if (run.index < 0) setRun({ layout: 0, index: 0, done: false });
      return;
    }
    let disposed = false;
    let frame = 0;
    document.fonts.ready.then(() => {
      if (disposed) return;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (!root.current) return;
          const issue = validateRendered(root.current, profile);
          if (issue && run.layout < layouts.length - 1) {
            setRun({ layout: run.layout + 1, index: 0, done: false });
          } else if (issue || run.index + 1 >= probeOrder.length) {
            choose(layouts[run.layout].density);
            report(profile.id, { state: issue ? 'needs-room' : 'valid', checked: run.index + 1, total: times.length, issue });
            setRun({ ...run, done: true });
          } else {
            setRun({ ...run, index: run.index + 1 });
          }
        });
      });
    });
    return () => { disposed = true; cancelAnimationFrame(frame); };
  }, [run, layouts, times, report, choose, profile, probeOrder]);
  if (run.done || run.index < 0) return null;
  const layout = layouts[run.layout];
  return createPortal(<div ref={root} className="ranking-layout-probe" aria-hidden="true" inert
    style={{ width: layout.width, height: layout.height }}>
    <PopulationRanking key={layout.density} {...master} episodeSeconds={probeOrder[run.index]} adaptive={layout} />
  </div>, document.body);
});
