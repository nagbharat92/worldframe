import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRankingBrandPreview } from '../../brand/RankingBrandPreview';
import type { ComponentId, CompositionCreative } from '../../components/composition/creative';
import { PopulationSourceDetails } from '../../datasets/PopulationSourceDetails';
import { loadPopulation, populationSource, type PopulationDataset } from '../../datasets/population';
import { populationEpisode as episode } from '../../episodes/population-history';
import { motionWarnings, phaseLabels, sampleEpisode, totalDuration } from '../../motion/evaluate';
import { defaultMotion, motionRanges, type MotionSettings } from '../../motion/settings';
import { destinations, instagramReels, type PlatformProfile } from '../../platform/profile';
import type { ValidationStatus } from '../../platform/validate';
import type { TemplateRecord } from '../../studio/templates';
import { PopulationRanking } from '../../templates/population-ranking/PopulationRanking';
import { yearAt } from '../../timeline/timeline';
import { useTimeline } from '../../timeline/useTimeline';
import { Icon } from '../../workspace/Icons';
import { LabWorkspace } from '../../workspace/LabWorkspace';
import { ResettableSlider } from '../../workspace/ResettableSlider';
import { arrangeArtboards } from '../../workspace/viewport';
import { CompositionLayoutControls, CompositionStyleControls } from './CompositionControls';
import { EpisodePhaseStrip, MotionControls } from './MotionControls';
import { classicPreferences, defaultPreferences, editorialRankingCreative, episodeTextLimits, readPreferences,
  serializedClassicDefaults, serializedDefaults, writePreferences } from './preferences';
import { TemplateInspector } from './TemplateInspector';
import { DerivedRanking } from './DerivedRanking';

export interface RankingLabProps {
  template?: TemplateRecord;
  studioNotice?: string | null;
  /** Return true after persisting, then supply the updated record as `template`. */
  onSave?: (creative: CompositionCreative) => boolean;
  onApprove?: (creative: CompositionCreative) => void;
  onRevise?: () => void;
  onExport?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

type DatasetState = { status: 'loading' } | { status: 'ready'; dataset: PopulationDataset }
  | { status: 'error'; message: string };

const masterBoard = { id: 'population-portrait', name: 'Portrait', width: 1080, height: 1920, compositionId: episode.template };

function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function creativeSnapshot(creative: CompositionCreative) {
  return JSON.stringify(creative, (_key, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
      : value);
}

export function RankingLab({
  template, studioNotice, onSave, onApprove, onRevise, onExport, onDirtyChange,
}: RankingLabProps) {
  const [stored] = useState(() => template
    ? { values: { ...classicPreferences, creative: template.creative }, warning: null }
    : readPreferences());
  const [workingCreative, setCreative] = useState<CompositionCreative>(stored.values.creative);
  const { artwork } = stored.values;
  const [selected, select] = useState<ComponentId>('ranking');
  const [previewContent, setEpisodeContent] = useState(stored.values.episodeContent);
  const [storageWarning, setStorageWarning] = useState(stored.warning);
  const [saveFailed, setSaveFailed] = useState(false);
  const [layoutWarning, setLayoutWarning] = useState<string | null>(null);
  const legacyFixture = new URLSearchParams(window.location.search).get('view') === 'master';
  const [enabled, setEnabled] = useState<string[]>(() => template || legacyFixture ? [] : ['instagram-reels', 'youtube-shorts']);
  const [showMaster, setShowMaster] = useState(Boolean(template) || legacyFixture);
  const [validation, setValidation] = useState<Record<string, ValidationStatus>>({});
  const [openFit, setOpenFit] = useState<string | null>(null);
  const profiles = useMemo(() => new Map<string, PlatformProfile>(destinations.map(item => [item.profile.id, item.profile])), []);
  const profileForArtboard = useCallback((board: { id: string }) =>
    board.id === masterBoard.id ? instagramReels : profiles.get(board.id), [profiles]);
  const artboards = useMemo(() => arrangeArtboards([
    ...(showMaster ? [masterBoard] : []),
    ...destinations.filter(item => enabled.includes(item.profile.id)).map(({ profile, width, height }) => ({
      id: profile.id, name: profile.label, width, height, compositionId: episode.template,
    })),
  ]), [enabled, showMaster]);
  const report = useCallback((id: string, status: ValidationStatus) => {
    setValidation(current => ({ ...current, [id]: status }));
  }, []);
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<DatasetState>({ status: 'loading' });
  const approved = template?.state === 'approved';
  const brandPreview = useRankingBrandPreview(!legacyFixture && !template && artwork === 'editorial' && stored.warning === null);
  const creative = approved ? template.creative : workingCreative;
  const episodeContent = approved ? episode.content : previewContent;
  const editorialArtwork = !template && artwork === 'editorial';
  const branded = Boolean(brandPreview.palette || brandPreview.typography || brandPreview.treatment);
  const { motion } = creative;
  const timeline = useTimeline(totalDuration(stored.values.creative.motion.timing), stored.values.loop);
  const { loop } = timeline;
  const serialized = useMemo(() => template ? null : JSON.stringify({ creative, episodeContent, loop, artwork }),
    [template, creative, episodeContent, loop, artwork]);
  const lastSaved = useRef(serialized);
  const savedCreative = template?.creative;
  const savedSnapshot = useMemo(() => savedCreative && creativeSnapshot(savedCreative), [savedCreative]);
  const workingSnapshot = useMemo(() => savedCreative && creativeSnapshot(workingCreative), [savedCreative, workingCreative]);
  const dirty = Boolean(savedCreative) && !approved && savedSnapshot !== workingSnapshot;

  useLayoutEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  const duration = totalDuration(motion.timing);
  useLayoutEffect(() => {
    if (approved && duration !== timeline.duration) timeline.setPlaybackSettings(duration, loop, true);
  }, [approved, duration, loop, timeline]);

  useEffect(() => {
    if (serialized === null || serialized === lastSaved.current) return;
    try {
      writePreferences(serialized);
      lastSaved.current = serialized;
      setStorageWarning(null);
    } catch {
      setStorageWarning('Changes could not be saved in this browser.');
    }
  }, [serialized]);

  function resetSettings() {
    if (!window.confirm('Reset composition, episode text, motion, and loop settings to their defaults?')) return;
    const defaults = editorialArtwork ? defaultPreferences : classicPreferences;
    setCreative(defaults.creative);
    setEpisodeContent(defaults.episodeContent);
    timeline.setPlaybackSettings(totalDuration(defaults.creative.motion.timing), defaults.loop, true);
  }

  function updateMotion(next: MotionSettings) {
    setCreative(current => ({ ...current, motion: next }));
    timeline.setPlaybackSettings(totalDuration(next.timing), loop, true);
  }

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
  const sample = sampleEpisode(motion.timing, timeline.progress * timeline.duration);
  const year = dataset ? yearAt(dataset.startYear, dataset.endYear, sample.dataProgress) : null;
  const warnings = useMemo(() => {
    const visible = (id: ComponentId) => creative.stack.components[id].visible && (
      id === 'source' ? creative.source.separator
        : id === 'brand' ? creative.brand.treatment !== 'text' || Boolean(creative.brand.name)
          : id === 'editorial' ? Boolean((creative.editorial.showTitle && episodeContent.title)
            || (creative.editorial.showSubtitle && episodeContent.subtitle)) : true);
    const count = creative.ranking.layout.visibleRows;
    const start = dataset ? Math.min(count, dataset.entities.filter(entity => entity.values[0] !== null).length) : count;
    const end = dataset ? Math.min(count, dataset.entities.filter(entity => entity.values.at(-1) !== null).length) : count;
    return motionWarnings(motion, visible, start, end);
  }, [creative, dataset, episodeContent, motion]);
  const coverage = dataset ? `${dataset.startYear}\u2013${dataset.endYear}` : null;
  function retry() {
    setData({ status: 'loading' });
    setAttempt(value => value + 1);
  }

  const master = useMemo(() => dataset && ({
    dataset, creative, title: episodeContent.title, subtitle: episodeContent.subtitle, attribution: populationSource.attribution,
    brandPalette: brandPreview.palette, brandTypography: brandPreview.typography, brandTreatment: brandPreview.treatment,
    brandPreviewBaseline: editorialArtwork ? editorialRankingCreative : undefined,
    specimenCover: editorialArtwork || (!template && branded),
    sourceOnArt: !editorialArtwork || creative.source.separator ? 'full' as const : 'tag' as const,
  }), [dataset, creative, episodeContent, brandPreview.palette, brandPreview.typography, brandPreview.treatment,
    editorialArtwork, template, branded]);

  const playback = (
      <section className="playback" aria-labelledby="playback-heading">
        <div className="ranking-playback-heading">
          <h2 id="playback-heading">Playback</h2>
          <a className="ranking-template-return" href="#/templates">Back to templates</a>
        </div>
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
        <ResettableSlider id="playhead" aria-valuetext={`${sample.seconds.toFixed(2)} seconds, ${phaseLabels[sample.phase]}${year === null ? '' : `, historical year ${Math.floor(year)}`}`}
          min={0} max={1} step={0.0001} value={timeline.progress} resetValue={0}
          disabled={!dataset} onValueChange={timeline.seek} />
        <EpisodePhaseStrip timing={motion.timing} compact />
        <div className="timeline-bounds">
          <span>{dataset?.startYear}</span>
          <span className="episode-phase" data-episode-phase={sample.phase}>{phaseLabels[sample.phase]}</span>
          <span>{dataset?.endYear}</span>
        </div>
        {!approved && <div className="playback-settings">
          <label className="control-label" htmlFor="duration">
            Data story duration <output htmlFor="duration">{motion.timing.story} s</output>
          </label>
          <ResettableSlider id="duration" {...motionRanges.timing.story}
            value={motion.timing.story} resetValue={defaultMotion.timing.story}
            aria-valuetext={`${motion.timing.story} seconds`}
            onValueChange={story => updateMotion({ ...motion, timing: { ...motion.timing, story } })} />
        </div>}
      </section>
  );
  const datasetControls = (
    <>
      {!approved && <section className="episode-fields" aria-labelledby="episode-heading">
        <h2 id="episode-heading">Episode</h2>
        {template && <p className="control-hint">
          Preview text is not saved with this template. Approval uses the default episode text.
        </p>}
        <label>
          <span>Episode title</span>
          <textarea rows={2} maxLength={episodeTextLimits.title} value={episodeContent.title}
            onChange={event => setEpisodeContent({ ...episodeContent, title: event.currentTarget.value })} />
        </label>
        <label>
          <span>Episode subtitle</span>
          <textarea rows={3} maxLength={episodeTextLimits.subtitle} value={episodeContent.subtitle}
            onChange={event => setEpisodeContent({ ...episodeContent, subtitle: event.currentTarget.value })} />
        </label>
      </section>}
      <section aria-labelledby="dataset-heading">
        <h2 id="dataset-heading">Dataset</h2>
        <PopulationSourceDetails />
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
        <p className="control-hint">Playback either holds each annual estimate or interpolates between adjacent estimates.
          No projections are shown.</p>
        <p className="control-hint">Flags are present-day identity markers, not historical flags.</p>
        <a className="source-link" href={`${import.meta.env.BASE_URL}flags/LICENSE`} target="_blank" rel="noreferrer">
          Flag asset license <Icon name="external" />
        </a>
      </section>
    </>
  );
  const inspectorControls = { creative, setCreative, selected, select };
  return (
    <LabWorkspace title="Ranking Lab" artboards={artboards} playback={playback}
      profileForArtboard={profileForArtboard}
      mobilePlayback={{ playing: timeline.playing, disabled: !dataset, toggle: timeline.playPause }}
      artboardControls={<div className="destination-controls">
        <label><input type="checkbox" checked={showMaster} disabled={showMaster && !enabled.length}
          onChange={event => setShowMaster(event.currentTarget.checked)} /> Show master</label>
        <fieldset><legend>Destinations</legend>
          {destinations.map(({ profile }) => <label key={profile.id}>
            <input type="checkbox" checked={enabled.includes(profile.id)}
              disabled={!showMaster && enabled.length === 1 && enabled.includes(profile.id)}
              onChange={event => {
                const checked = event.currentTarget.checked;
                setEnabled(current => checked ? [...current, profile.id] : current.filter(id => id !== profile.id));
                setValidation(current => { const next = { ...current }; delete next[profile.id]; return next; });
              }} /> {profile.label}
          </label>)}
        </fieldset>
        {artboards.filter(board => validation[board.id]?.state === 'needs-room').map(board => (
          <div key={board.id} className="destination-fit">
            <button className="panel-button" type="button" aria-expanded={openFit === board.id}
              onClick={() => setOpenFit(id => id === board.id ? null : board.id)}>{board.name}: Check fit</button>
            {openFit === board.id && <p className="control-hint">{validation[board.id]?.issue}</p>}
          </div>
        ))}
      </div>}
      renderArtboardStatus={board => {
        if (board.id === masterBoard.id) return null;
        const status = validation[board.id];
        const state = data.status === 'error' ? 'unavailable' : status?.state ?? 'checking';
        const reason = status ? `${status.issue ?? 'Rendered samples'} · ${status.checked}/${status.total} sampled frames`
          : 'Waiting for artwork';
        return <span className="artboard-status" data-validation={state}
          title={reason} aria-label={reason}>{state === 'valid' ? 'Samples pass' : state === 'needs-room' ? 'Check fit'
              : state === 'unavailable' ? 'Unavailable' : 'Checking…'}</span>;
      }}
      inspectorIntro={<><TemplateInspector template={template} dirty={dirty} saveFailed={dirty && saveFailed} notice={studioNotice}
        onSave={onSave && (() => setSaveFailed(!onSave(creative)))}
        onApprove={onApprove && (() => onApprove(creative))} onRevise={onRevise} onExport={onExport} />
        {brandPreview.controls}</>}
      inspectorNotice={showMaster && layoutWarning && <p className="layout-warning" role="status">{layoutWarning}</p>}
      inspectorFooter={!template && <div className="inspector-settings-footer">
        {storageWarning && <p className="control-hint" role="status">{storageWarning}</p>}
        <button type="button" className="panel-button" disabled={serialized ===
          (editorialArtwork ? serializedDefaults : serializedClassicDefaults)}
          onClick={resetSettings}>Reset to defaults</button>
      </div>}
      tabs={approved ? [{ id: 'data', label: 'Data', content: datasetControls }] : [
        { id: 'layout', label: 'Layout', content: <>
          <CompositionLayoutControls {...inspectorControls} />
          {editorialArtwork && selected === 'source' && <p className="control-hint">
            {populationSource.requiresOnArtAttribution ? 'This source requires full credit on the artwork.'
              : 'Turn on Show separator to display the full source credit on the artwork instead of “Sources in caption”.'}
          </p>}
        </> },
        { id: 'style', label: 'Style', content: <CompositionStyleControls {...inspectorControls} /> },
        { id: 'motion', label: 'Motion', content: <>
          {warnings.length > 0 && <ul className="layout-warning motion-warnings" aria-label="Motion timing warnings">
            {warnings.map(warning => <li key={warning}>{warning}</li>)}
          </ul>}
          <MotionControls motion={motion} onChange={updateMotion} onReset={() => updateMotion(defaultMotion)} />
        </> },
        { id: 'data', label: 'Data', content: datasetControls },
      ]}
      renderComposition={board => {
        if (!master) return <div className="preview-message" role={data.status === 'loading' ? 'status' : 'alert'}>
          {data.status === 'loading' ? 'Loading population data…' : 'Population data could not load.'}
        </div>;
        if (board.id === masterBoard.id) return <PopulationRanking {...master} episodeSeconds={sample.seconds}
          onLayoutWarning={setLayoutWarning} />;
        const profile = profiles.get(board.id);
        return profile && <DerivedRanking master={master} seconds={sample.seconds} width={board.width} height={board.height}
          profile={profile} report={report} />;
      }} />
  );
}
