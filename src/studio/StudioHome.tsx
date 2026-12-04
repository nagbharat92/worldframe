import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import type { PopulationDataset } from '../datasets/population';
import { Icon } from '../workspace/Icons';
import { FixturePreview } from './FixturePreview';
import { templateKey, templateNameLimit, type ApprovedTemplate, type DraftTemplate, type TemplateRecord } from './templates';
import './studio.css';

type Destination = 'templates' | 'episodes' | 'datasets';

interface TemplateActions {
  onOpen: (record: TemplateRecord) => void;
  onDuplicate: (record: TemplateRecord) => void;
  onRename: (record: DraftTemplate, name: string) => void;
  onDelete: (record: DraftTemplate) => void;
  onRevise: (record: ApprovedTemplate) => void;
  onExport: (record: TemplateRecord) => void;
}

interface StudioHomeProps extends TemplateActions {
  destination: Destination;
  records: readonly TemplateRecord[];
  dataset: PopulationDataset | null;
  datasetError: string | null;
  retryDataset: () => void;
  notice: string | null;
  onCreate: (name: string) => void;
  onImport: (file: File) => void;
}

type NameRequest = { type: 'create' } | { type: 'rename'; record: DraftTemplate };

const destinations = {
  templates: 'Templates',
  episodes: 'Episodes',
  datasets: 'Datasets',
} as const;
const engineNames = { ranking: 'Ranking' } as const;
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function templateFamilies(records: readonly TemplateRecord[]) {
  const families = new Map<string, { draft?: DraftTemplate; approved: ApprovedTemplate[] }>();
  for (const record of records) {
    let family = families.get(record.templateId);
    if (!family) families.set(record.templateId, family = { approved: [] });
    if (record.state === 'draft') family.draft = record;
    else family.approved.push(record);
  }
  return Array.from(families.values(), ({ draft, approved }) => {
    approved.sort((left, right) => right.version - left.version);
    return { record: draft ?? approved[0], approved };
  }).sort((left, right) => right.record.modifiedAt.localeCompare(left.record.modifiedAt)
    || left.record.name.localeCompare(right.record.name));
}

function StudioNav({ destination }: { destination: Destination }) {
  return (
    <aside className="studio-sidebar">
      <a className="studio-wordmark" href="#/templates" aria-label="Worldframe home">
        <img src={`${import.meta.env.BASE_URL}worldframe.svg`} alt="" width="20" height="20" />
        <span>Worldframe</span>
      </a>
      <nav className="studio-nav" aria-label="Studio">
        <div className="studio-nav-links">
          {(Object.keys(destinations) as Destination[]).map(item =>
            <a key={item} href={`#/${item}`} aria-current={destination === item ? 'page' : undefined}>
              {destinations[item]}
            </a>)}
        </div>
        <div className="studio-nav-labs">
          <div className="studio-nav-label">Creative Labs</div>
          <a href="#/labs/ranking">Ranking</a>
          <a href="#/labs/brand">Brand Lab</a>
        </div>
      </nav>
    </aside>
  );
}

function ModifiedDate({ value }: { value: string }) {
  const timestamp = new Date(value);
  return <time dateTime={value} title={dateTime.format(timestamp)}>{date.format(timestamp)}</time>;
}

function ActionsDisclosure({ record, onDuplicate, onRename, onDelete, onExport }: {
  record: TemplateRecord;
  onDuplicate: TemplateActions['onDuplicate'];
  onRename: (record: DraftTemplate) => void;
  onDelete: TemplateActions['onDelete'];
  onExport: TemplateActions['onExport'];
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const disclosure = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !disclosure.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function dismiss() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div className="studio-card-disclosure" ref={disclosure}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          event.preventDefault();
          dismiss();
        }
      }}>
      <button ref={trigger} className="panel-button studio-more" type="button"
        aria-label={`Template actions for ${record.name}`} aria-controls={id} aria-expanded={open}
        onClick={() => setOpen(previous => !previous)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" />
        </svg>
      </button>
      <div id={id} className="studio-card-menu" hidden={!open}>
        <button type="button" onClick={() => { dismiss(); onDuplicate(record); }}>Duplicate</button>
        {record.state === 'draft' &&
          <button type="button" onClick={() => { dismiss(); onRename(record); }}>Rename</button>}
        <button type="button" onClick={() => { dismiss(); onExport(record); }}>Export</button>
        {record.state === 'draft' &&
          <button type="button" onClick={() => { dismiss(); onDelete(record); }}>Delete</button>}
      </div>
    </div>
  );
}

function VersionHistory({ approved, onOpen, onExport }: {
  approved: readonly ApprovedTemplate[];
  onOpen: TemplateActions['onOpen'];
  onExport: TemplateActions['onExport'];
}) {
  if (!approved.length) return null;
  return (
    <details className="studio-history">
      <summary>Version history <span className="studio-history-count">({approved.length})</span></summary>
      <ul className="studio-history-list">
        {approved.map(record =>
          <li key={templateKey(record)} data-template-version={record.version}>
            <span className="studio-history-version">v{record.version} · Approved</span>
            <ModifiedDate value={record.modifiedAt} />
            <div className="studio-history-actions">
              <button className="panel-button" type="button" aria-label={`Open version ${record.version}`}
                onClick={() => onOpen(record)}>Open</button>
              <button className="panel-button" type="button" aria-label={`Export version ${record.version}`}
                onClick={() => onExport(record)}>Export</button>
            </div>
          </li>)}
      </ul>
    </details>
  );
}

function TemplateCard({
  record, approved, dataset, datasetError, onOpen, onDuplicate, onRename, onDelete, onRevise, onExport,
}: Omit<TemplateActions, 'onRename'> & {
  record: TemplateRecord;
  approved: readonly ApprovedTemplate[];
  dataset: PopulationDataset | null;
  datasetError: string | null;
  onRename: (record: DraftTemplate) => void;
}) {
  const heading = useId();
  const version = record.state === 'approved' ? record.version : null;
  return (
    <article data-testid="template-card" data-template-id={record.templateId} data-template-state={record.state}
      data-template-version={version ?? undefined} className="studio-template-card" aria-labelledby={heading}>
      <div className="studio-card-preview">
        {dataset ? (
          <div className="studio-preview-frame" role="img" aria-label={`Portrait preview of ${record.name}`}
            data-testid="template-thumbnail" style={{ aspectRatio: `${record.output.width} / ${record.output.height}` }}>
            <FixturePreview creative={record.creative} dataset={dataset} />
          </div>
        ) : (
          <div className="studio-preview-placeholder">
            {datasetError ? 'Preview unavailable' : 'Loading preview…'}
          </div>
        )}
      </div>
      <div className="studio-card-content">
        <div className="studio-card-title">
          <h2 id={heading}>{record.name}</h2>
          <ActionsDisclosure record={record} onDuplicate={onDuplicate}
            onRename={onRename} onDelete={onDelete} onExport={onExport} />
        </div>
        <dl className="studio-card-meta">
          <div>
            <dt className="sr-only">Engine</dt>
            <dd>{engineNames[record.engine]}</dd>
          </div>
          <div>
            <dt className="sr-only">Status</dt>
            <dd><span className="studio-template-state" data-state={record.state}>
              {record.state === 'draft' ? 'Draft' : 'Approved'}
            </span></dd>
          </div>
          <div>
            <dt className="sr-only">Version</dt>
            <dd>{version === null ? 'Not versioned' : `v${version}`}</dd>
          </div>
          <div className="studio-modified">
            <dt>Last modified</dt>
            <dd><ModifiedDate value={record.modifiedAt} /></dd>
          </div>
        </dl>
        <div className="studio-card-actions">
          <button className="panel-button" type="button" onClick={() => onOpen(record)}>Open</button>
          {record.state === 'approved' && <button className="panel-button" type="button"
            onClick={() => onRevise(record)}>Create revision</button>}
        </div>
      </div>
      <VersionHistory approved={approved} onOpen={onOpen} onExport={onExport} />
    </article>
  );
}

function NameDialog({ request, onCancel, onSubmit }: {
  request: NameRequest;
  onCancel: () => void;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState(request.type === 'rename' ? request.record.name : '');
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const field = useId();
  useLayoutEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    dialog.current?.close();
    onSubmit(trimmed);
  }

  function cancel() {
    dialog.current?.close();
    onCancel();
  }

  return (
    <dialog className="studio-name-dialog" ref={dialog} aria-labelledby={heading} onCancel={event => {
      event.preventDefault();
      cancel();
    }}>
      <form onSubmit={submit}>
        <h2 id={heading}>{request.type === 'create' ? 'New template' : 'Rename draft'}</h2>
        <label htmlFor={field}>Template name</label>
        <input id={field} name="name" value={name} onChange={event => setName(event.currentTarget.value)}
          maxLength={templateNameLimit} required autoFocus onFocus={event => event.currentTarget.select()} />
        <div className="studio-name-actions">
          <button className="panel-button" type="button" onClick={cancel}>Cancel</button>
          <button className="panel-button primary" type="submit" disabled={!name.trim()}>
            {request.type === 'create' ? 'Create draft' : 'Save name'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function StudioHome({
  destination, records, dataset, datasetError, retryDataset, notice, onCreate, onImport, onRename, ...actions
}: StudioHomeProps) {
  const [nameRequest, setNameRequest] = useState<NameRequest | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const families = destination === 'templates' ? templateFamilies(records) : [];
  useEffect(() => {
    if (destination !== 'templates') setNameRequest(null);
  }, [destination]);

  return (
    <div className="studio-shell">
      <StudioNav destination={destination} />
      <main className="studio-main" aria-labelledby="studio-heading">
        <header className="studio-header">
          <div>
            <h1 id="studio-heading">{destinations[destination]}</h1>
            {destination === 'templates' && <p>Reusable layouts and motion settings for Worldframe episodes.</p>}
          </div>
          {destination === 'templates' && <div className="studio-header-actions">
            <input ref={importInput} type="file" accept=".json,application/json" aria-label="Template JSON file"
              hidden onChange={event => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) onImport(file);
              }} />
            <button type="button" className="panel-button" onClick={() => importInput.current?.click()}>Import</button>
            <button type="button" className="panel-button primary"
              onClick={() => setNameRequest({ type: 'create' })}>
              <Icon name="plus" /> New template
            </button>
          </div>}
        </header>
        {notice && <p className="studio-notice" role="status">{notice}</p>}
        {destination === 'templates' ? (
          <>
            {datasetError && families.length > 0 && <div className="studio-notice studio-dataset-error" role="alert">
              <p>Could not load template previews. {datasetError}</p>
              <button className="panel-button" type="button" onClick={retryDataset}>Retry dataset</button>
            </div>}
            {families.length > 0 ? (
              <div className="studio-library">
                {families.map(({ record, approved }) =>
                  <TemplateCard key={record.templateId} record={record} approved={approved} dataset={dataset}
                    datasetError={datasetError} {...actions}
                    onRename={draft => setNameRequest({ type: 'rename', record: draft })} />)}
              </div>
            ) : (
              <section className="studio-empty">
                <h2>No templates yet</h2>
                <p>Create a template or import a Worldframe template JSON file.</p>
              </section>
            )}
          </>
        ) : (
          <section className="studio-empty">
            <h2>Coming later</h2>
            <p>{destination === 'episodes'
              ? 'The episode library is not available in this version.'
              : 'The dataset library is not available in this version.'}</p>
          </section>
        )}
      </main>
      {destination === 'templates' && nameRequest &&
        <NameDialog request={nameRequest} onCancel={() => setNameRequest(null)} onSubmit={name => {
          setNameRequest(null);
          if (nameRequest.type === 'rename') onRename(nameRequest.record, name);
          else onCreate(name);
        }} />}
    </div>
  );
}
