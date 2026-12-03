import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CompositionCreative } from '../components/composition/creative';
import type { PopulationDataset } from '../datasets/population';
import { populationEpisode } from '../episodes/population-history';
import { motionWarnings, totalDuration } from '../motion/evaluate';
import { FixturePreview, representativeTime } from './FixturePreview';

function ApprovalSample({ creative, dataset, at, onCheck }: {
  creative: CompositionCreative; dataset: PopulationDataset; at: number; onCheck: (message: string | null) => void;
}) {
  const sample = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ warning: string | null }>();
  const report = useRef(onCheck);
  useLayoutEffect(() => { report.current = onCheck; }, [onCheck]);
  useEffect(() => {
    if (!layout) return;
    if (layout.warning) { report.current(layout.warning); return; }
    let active = true;
    let frame = 0;
    // Measure the rendered foreignObject labels after the browser has settled fonts and layout.
    void document.fonts.ready.then(() => {
      if (!active) return;
      frame = requestAnimationFrame(() => {
        const values = sample.current?.querySelectorAll('.chart-value');
        const clipped = values && Array.from(values).some(value => value.scrollWidth > value.clientWidth + 1);
        report.current(clipped ? 'A population value overflows its column. Make room for the full number.' : null);
      });
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [layout]);
  return <div ref={sample}>
    <FixturePreview creative={creative} dataset={dataset} at={at} onLayoutWarning={warning => setLayout({ warning })} />
  </div>;
}

export function ApprovalDialog({ name, creative, dataset, datasetError, retryDataset, onCancel, onApprove }: {
  name: string;
  creative: CompositionCreative;
  dataset: PopulationDataset | null;
  datasetError: string | null;
  retryDataset: () => void;
  onCancel: () => void;
  onApprove: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [results, setResults] = useState<Record<string, string | null>>({});
  useLayoutEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  const { stack, motion, ranking, source, brand, editorial } = creative;
  const visible = (id: keyof typeof stack.components) => stack.components[id].visible && (
    id === 'source' ? source.separator : id === 'brand' ? (brand.treatment !== 'text' || Boolean(brand.name))
      : id === 'editorial' ? Boolean((editorial.showTitle && populationEpisode.content.title) ||
        (editorial.showSubtitle && populationEpisode.content.subtitle)) : true);
  const count = ranking.layout.visibleRows;
  const start = dataset ? Math.min(count, dataset.entities.filter(entity => entity.values[0] !== null).length) : count;
  const end = dataset ? Math.min(count, dataset.entities.filter(entity => entity.values.at(-1) !== null).length) : count;
  const checkpoints = [
    { label: 'Opening', at: 0 },
    { label: 'Data story', at: representativeTime(creative) },
    { label: 'Final observation', at: motion.timing.intro + motion.timing.story },
    { label: 'Ending', at: totalDuration(motion.timing) },
  ].filter((sample, index, list) => list.findIndex(other => other.at === sample.at) === index);
  const errors = [
    ...(!stack.components.ranking.visible ? ['Show the ranking visualization.'] : []),
    ...(!stack.components.time.visible ? ['Show the time indicator so historical values remain dated.'] : []),
    ...(!stack.components.source.visible ? ['Keep dataset attribution visible.'] : []),
    ...motionWarnings(motion, visible, start, end),
    ...checkpoints.flatMap(({ label }) => results[label] ? [`${label}: ${results[label]}`] : []),
  ];
  const checked = Boolean(dataset) && checkpoints.every(({ label }) => Object.hasOwn(results, label));

  return (
    <dialog ref={dialog} className="studio-approval-dialog" aria-labelledby="approval-heading"
      onCancel={event => { event.preventDefault(); onCancel(); }}>
      <h2 id="approval-heading">Approve template</h2>
      <p>Approval saves an immutable version of <strong>{name}</strong>.</p>
      {datasetError && <p role="alert">Could not load the validation dataset. {datasetError}</p>}
      {datasetError && <button className="panel-button" type="button" onClick={retryDataset}>Retry dataset</button>}
      {!datasetError && !checked && <p role="status">Checking the composition against the population fixture…</p>}
      {errors.length > 0 && <section aria-label="Blocking errors">
        <h3>Resolve before approving</h3>
        <ul>{errors.map(error => <li key={error}>{error}</li>)}</ul>
      </section>}
      {checked && errors.length === 0 && <p role="status">The template passed checks on the population fixture.</p>}
      <p className="control-hint"><strong>Review note:</strong> Check the full animation yourself. Future datasets
        and episode copy need their own fit and readability checks.</p>
      <div className="studio-dialog-actions">
        <button className="panel-button" type="button" onClick={onCancel} autoFocus>Cancel</button>
        <button className="panel-button primary" type="button" disabled={!checked || errors.length > 0}
          onClick={onApprove}>Approve version</button>
      </div>
      {dataset && <div className="studio-validation-samples" aria-hidden="true">
        {checkpoints.map(({ label, at }) => <ApprovalSample key={label} creative={creative} dataset={dataset} at={at}
          onCheck={message => setResults(previous => Object.hasOwn(previous, label) && previous[label] === message
            ? previous : { ...previous, [label]: message })} />)}
      </div>}
    </dialog>
  );
}
