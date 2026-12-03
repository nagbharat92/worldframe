import { useEffect, useState } from 'react';
import { loadPopulation, populationSource, type PopulationDataset } from '../../datasets/population';
import { populationEpisode as episode } from '../../episodes/population-history';
import { PopulationRanking } from '../../templates/population-ranking/PopulationRanking';
import { yearAt } from '../../timeline/timeline';
import { useTimeline } from '../../timeline/useTimeline';
import { Icon } from './Icons';

type DatasetState = { status: 'loading' } | { status: 'ready'; dataset: PopulationDataset }
  | { status: 'error'; message: string };

export function RankingLab() {
  const [inspectorOpen, setInspectorOpen] = useState(() => !window.matchMedia('(max-width: 760px)').matches);
  const [visibleCount, setVisibleCount] = useState<number>(episode.visibleCount.initial);
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<DatasetState>({ status: 'loading' });
  const timeline = useTimeline(episode.duration.initial);

  useEffect(() => {
    const controller = new AbortController();
    loadPopulation(controller.signal).then(dataset => {
      if (!controller.signal.aborted) setData({ status: 'ready', dataset });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setData({ status: 'error', message: error instanceof Error ? error.message : 'Unexpected data error.' });
      }
    });
    return () => controller.abort();
  }, [attempt]);

  const dataset = data.status === 'ready' ? data.dataset : null;
  const year = dataset ? yearAt(dataset.startYear, dataset.endYear, timeline.progress) : null;
  const coverage = dataset ? `${dataset.startYear}\u2013${dataset.endYear}` : null;
  function retry() {
    setData({ status: 'loading' });
    setAttempt(value => value + 1);
  }

  return (
    <div className="lab">
      <header className="lab-header">
        <div className="lab-title">
          <span className="product-name">Worldframe</span>
          <span className="title-divider" aria-hidden="true" />
          <h1>Ranking Lab</h1>
        </div>
        <button type="button" className="inspector-toggle" aria-controls="ranking-inspector"
          aria-expanded={inspectorOpen} onClick={() => setInspectorOpen(open => !open)}>
          <Icon name="panels" />
          <span>Inspector</span>
        </button>
      </header>
      <div className="workspace">
        <main className="stage" aria-label="Composition preview">
          <div className="stage-header">
            <span>{episode.title}</span>
            <span className="aspect">9:16</span>
          </div>
          <div className="preview-space">
            <div className="preview-frame">
              {dataset && <PopulationRanking dataset={dataset} progress={timeline.progress}
                visibleCount={visibleCount} title={episode.title} attribution={episode.attribution} />}
              {data.status === 'loading' && <p className="preview-message" role="status">Loading population data…</p>}
              {data.status === 'error' && (
                <div className="preview-message">
                  <p role="alert">Population data could not load. {data.message}</p>
                  <button type="button" onClick={retry}>Try again</button>
                </div>
              )}
            </div>
          </div>
          <section className="transport" aria-label="Playback controls">
            <button type="button" className="icon-button primary" aria-label={timeline.playing ? 'Pause' : 'Play'}
              title={timeline.playing ? 'Pause' : 'Play'} disabled={!dataset} onClick={timeline.playPause}>
              <Icon name={timeline.playing ? 'pause' : 'play'} />
            </button>
            <button type="button" className="icon-button" aria-label="Restart" title="Restart" disabled={!dataset}
              onClick={timeline.restart}><Icon name="restart" /></button>
            <div className="transport-scrub">
              <input aria-label="Timeline position" aria-valuetext={year === null ? undefined
                : `${year.toFixed(Number.isInteger(year) ? 0 : 1)} on the timeline`}
                type="range" min="0" max="1" step="0.0001" value={timeline.progress}
                disabled={!dataset} onChange={event => timeline.seek(event.currentTarget.valueAsNumber)} />
              {dataset && (
                <div className="transport-bounds" aria-hidden="true">
                  <span>{dataset.startYear}</span><span>{dataset.endYear}</span>
                </div>
              )}
            </div>
            <output className="transport-year" aria-label="Current year" aria-live="off">
              {year === null ? '····' : Math.floor(year)}
            </output>
          </section>
        </main>
        <aside id="ranking-inspector" className="inspector" hidden={!inspectorOpen} aria-label="Inspector">
          <h2>Inspector</h2>
          <section aria-labelledby="composition-heading">
            <h3 id="composition-heading">Composition</h3>
            <label className="control-label" htmlFor="visible-count">
              Visible countries and areas <output htmlFor="visible-count">{visibleCount}</output>
            </label>
            <input id="visible-count" type="range" min={episode.visibleCount.min} max={episode.visibleCount.max}
              value={visibleCount} onChange={event => setVisibleCount(event.currentTarget.valueAsNumber)} />
            <p className="control-hint">Shows the highest populations at this position.</p>
          </section>
          <section aria-labelledby="playback-heading">
            <h3 id="playback-heading">Playback</h3>
            <label className="control-label" htmlFor="duration">
              Duration <output htmlFor="duration">{timeline.duration} s</output>
            </label>
            <input id="duration" type="range" min={episode.duration.min} max={episode.duration.max}
              step={episode.duration.step} value={timeline.duration}
              aria-valuetext={`${timeline.duration} seconds`}
              onChange={event => timeline.setDuration(event.currentTarget.valueAsNumber)} />
            <p className="control-hint">Sets the length of the full timeline.</p>
          </section>
          <section aria-labelledby="dataset-heading">
            <h3 id="dataset-heading">Dataset</h3>
            <p className="source-title">{populationSource.title}</p>
            <p className="control-hint">United Nations, processed by Our World in Data</p>
            <dl className="data-facts">
              <div><dt>Coverage</dt><dd>{coverage ?? 'Unavailable'}</dd></div>
              <div><dt>Series</dt><dd>Historical estimates</dd></div>
              <div><dt>Units</dt><dd>People, 1 July</dd></div>
            </dl>
            <p className="control-hint">Playback interpolates between adjacent annual estimates. No projections are shown.</p>
            <a className="source-link" href={populationSource.url} target="_blank" rel="noreferrer">
              View source <Icon name="external" />
            </a>
          </section>
        </aside>
      </div>
    </div>
  );
}
