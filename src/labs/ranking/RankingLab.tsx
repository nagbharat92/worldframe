import { useEffect, useState } from 'react';
import { loadPopulation, populationSource, type PopulationDataset } from '../../datasets/population';
import { populationEpisode as episode } from '../../episodes/population-history';
import { PopulationRanking } from '../../templates/population-ranking/PopulationRanking';
import { yearAt } from '../../timeline/timeline';
import { useTimeline } from '../../timeline/useTimeline';
import { Icon } from '../../workspace/Icons';
import { LabWorkspace } from '../../workspace/LabWorkspace';
import { arrangeArtboards } from '../../workspace/viewport';

type DatasetState = { status: 'loading' } | { status: 'ready'; dataset: PopulationDataset }
  | { status: 'error'; message: string };

const artboards = arrangeArtboards([
  { id: 'population-portrait', name: 'Portrait', width: 1080, height: 1920, compositionId: episode.template },
]);

function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function RankingLab() {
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

  const composition = dataset
    ? <PopulationRanking dataset={dataset} progress={timeline.progress}
        visibleCount={visibleCount} title={episode.title} attribution={episode.attribution} />
    : <div className="preview-message" role={data.status === 'loading' ? 'status' : 'alert'}>
        {data.status === 'loading' ? 'Loading population data…' : 'Population data could not load.'}
      </div>;

  const playback = (
      <section className="playback" aria-labelledby="playback-heading">
        <h2 id="playback-heading">Playback</h2>
        <div className="playback-row">
          <button type="button" className="panel-button primary" disabled={!dataset} onClick={timeline.playPause}>
            <Icon name={timeline.playing ? 'pause' : 'play'} /> {timeline.playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" className="panel-button playback-icon" aria-label="Restart" title="Restart"
            disabled={!dataset} onClick={timeline.restart}>
            <Icon name="restart" />
          </button>
          <button type="button" className="panel-button playback-icon" aria-label="Loop playback" title="Loop playback"
            aria-pressed={timeline.loop} onClick={() => timeline.setLoop(!timeline.loop)}>
            <Icon name="loop" />
          </button>
        </div>
        <div className="playback-readout">
          <output className="playback-year" htmlFor="playhead" aria-label="Current year" aria-live="off">
            {year === null ? '····' : Math.floor(year)}
          </output>
          <output className="playback-time" htmlFor="playhead duration" aria-label="Elapsed / total playback time"
            aria-live="off">
            {formatTime(timeline.progress * timeline.duration)} <span>/</span> {formatTime(timeline.duration)}
          </output>
        </div>
        <label className="sr-only" htmlFor="playhead">Timeline position</label>
        <input id="playhead" aria-valuetext={year === null ? undefined
          : `${year.toFixed(Number.isInteger(year) ? 0 : 1)} on the timeline`}
          type="range" min="0" max="1" step="0.0001" value={timeline.progress}
          disabled={!dataset} onChange={event => timeline.seek(event.currentTarget.valueAsNumber)} />
        {dataset && (
          <div className="timeline-bounds">
            <span>{dataset.startYear}</span><span>{dataset.endYear}</span>
          </div>
        )}
        <div className="playback-settings">
          <label className="control-label" htmlFor="duration">
            Duration <output htmlFor="duration">{timeline.duration} s</output>
          </label>
          <input id="duration" type="range" min={episode.duration.min} max={episode.duration.max}
            step={episode.duration.step} value={timeline.duration}
            aria-valuetext={`${timeline.duration} seconds`}
            onChange={event => timeline.setDuration(event.currentTarget.valueAsNumber)} />
        </div>
      </section>
  );
  const compositionControls = (
      <section aria-labelledby="composition-heading">
        <h2 id="composition-heading">Composition</h2>
        <label className="control-label" htmlFor="visible-count">
          Visible countries and areas <output htmlFor="visible-count">{visibleCount}</output>
        </label>
        <input id="visible-count" type="range" min={episode.visibleCount.min} max={episode.visibleCount.max}
          value={visibleCount} onChange={event => setVisibleCount(event.currentTarget.valueAsNumber)} />
      </section>
  );
  const datasetControls = (
      <section aria-labelledby="dataset-heading">
        <h2 id="dataset-heading">Dataset</h2>
        <p className="source-title">{populationSource.title}</p>
        <p className="control-hint">United Nations, processed by Our World in Data</p>
        {data.status === 'error' && (
          <div className="dataset-error">
            <p className="control-hint">Population data could not load. {data.message}</p>
            <button type="button" className="panel-button" onClick={retry}>Try again</button>
          </div>
        )}
        <dl className="data-facts">
          <div><dt>Coverage</dt><dd>{data.status === 'loading' ? 'Loading…' : coverage ?? 'Unavailable'}</dd></div>
          <div><dt>Series</dt><dd>Historical estimates</dd></div>
          <div><dt>Units</dt><dd>People, 1 July</dd></div>
        </dl>
        <p className="control-hint">Playback interpolates between adjacent annual estimates. No projections are shown.</p>
        <a className="source-link" href={populationSource.url} target="_blank" rel="noreferrer">
          View source <Icon name="external" />
        </a>
      </section>
  );
  return (
    <LabWorkspace title="Ranking Lab" artboards={artboards} playback={playback} compositionControls={compositionControls}
      datasetControls={datasetControls}
      renderComposition={board => board.compositionId === episode.template ? composition : null} />
  );
}
