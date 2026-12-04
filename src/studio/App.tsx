import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { parseCompositionCreative, type CompositionCreative } from '../components/composition/creative';
import { loadPopulation, type PopulationDataset } from '../datasets/population';
import { RankingLab } from '../labs/ranking/RankingLab';
import { ApprovalDialog } from './ApprovalDialog';
import { StudioHome } from './StudioHome';
import { approveDraft, createDraft, deleteDraft, duplicateTemplate, emptyLibrary, importTemplate, parseTemplate,
  renameDraft, reviseTemplate, saveDraft, templateKey, type ApprovedTemplate, type DraftTemplate, type TemplateLibrary,
  type TemplateRecord } from './templates';
import { readLibrary, recoverLegacy, writeLibrary } from './storage';

type Destination = 'templates' | 'episodes' | 'datasets';
type Store = { library: TemplateLibrary; raw: string | null; blocked: boolean };
type Approval = { draft: DraftTemplate; creative: CompositionCreative };
const maxImportSize = 256 * 1024;
const home = '#/templates';
const lab = '#/labs/ranking';
const brandLab = '#/labs/brand';
const BrandLab = lazy(() => import('../brand/BrandLab').then(module => ({ default: module.BrandLab })));
const recordRoute = (record: TemplateRecord) => `#/templates/${templateKey(record)}`;
const currentRoute = () => window.location.hash || home;

function message(error: unknown) {
  return error instanceof Error ? error.message : 'The requested action could not be completed.';
}

function download(record: TemplateRecord) {
  const suffix = record.state === 'approved' ? `v${record.version}` : 'draft';
  const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2) + '\n'], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${record.templateId}-${suffix}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function App() {
  const [route, setRoute] = useState(currentRoute);
  const routeRef = useRef(route);
  const dirty = useRef(false);
  const [store, setStore] = useState<Store>({ library: emptyLibrary, raw: null, blocked: true });
  const activeStore = useRef(store);
  const [notice, setNotice] = useState<string | null>(null);
  const [approval, setApproval] = useState<Approval | null>(null);
  const [dataset, setDataset] = useState<PopulationDataset | null>(null);
  const [datasetError, setDatasetError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  function install(next: Store) {
    activeStore.current = next;
    setStore(next);
  }

  useEffect(() => {
    try {
      const { library, raw } = readLibrary();
      install({ library, raw, blocked: false });
      try {
        const recovered = recoverLegacy(library);
        if (recovered !== library) {
          install({ library: recovered, raw: writeLibrary(raw, recovered), blocked: false });
          setNotice('Recovered your previous Ranking Lab settings as a draft. The original settings remain in Ranking Lab.');
        }
      } catch (error) {
        setNotice(message(error));
      }
    } catch (error) {
      setNotice(`Could not read the local template library. Existing browser data was not changed. ${message(error)}`);
    }
  }, []);

  const recordPrefix = `${home}/`;
  const recordKey = route.startsWith(recordPrefix) ? route.slice(recordPrefix.length) : null;
  const record = recordKey === null ? undefined : store.library.records.find(item => templateKey(item) === recordKey);
  const inLab = route === lab || Boolean(record);
  const inBrandLab = route === brandLab;
  const needFixture = !inLab || approval !== null;

  useEffect(() => {
    document.title = inBrandLab ? 'Brand Lab | Worldframe' : inLab ? 'Ranking Lab | Worldframe' : 'Template Studio | Worldframe';
  }, [inLab, inBrandLab]);

  useEffect(() => {
    if (!needFixture || dataset) return;
    const controller = new AbortController();
    loadPopulation(controller.signal).then(result => {
      if (!controller.signal.aborted) setDataset(result);
    }).catch(error => {
      if (!controller.signal.aborted) setDatasetError(message(error));
    });
    return () => controller.abort();
  }, [attempt, dataset, needFixture]);

  const retryDataset = () => { setDatasetError(null); setAttempt(value => value + 1); };

  function acceptRoute(next: string) {
    routeRef.current = next;
    dirty.current = false;
    setRoute(next);
    setApproval(null);
    setNotice(null);
  }

  useEffect(() => {
    const guard = () => {
      const next = currentRoute();
      if (next === routeRef.current) return;
      if (dirty.current && !window.confirm('Leave without saving? Your unsaved creative changes will be lost.')) {
        window.history.replaceState(null, '', routeRef.current);
        return;
      }
      acceptRoute(next);
    };
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirty.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('hashchange', guard);
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('hashchange', guard);
      window.removeEventListener('beforeunload', warn);
    };
  }, []);

  function open(item: TemplateRecord) {
    const next = recordRoute(item);
    if (next === routeRef.current) return;
    window.history.pushState(null, '', next);
    acceptRoute(next);
  }

  function change(update: (library: TemplateLibrary) => TemplateLibrary, success: string) {
    try {
      const previous = activeStore.current;
      if (previous.blocked) throw new Error('The saved library could not be loaded. Reload before making changes.');
      const next = update(previous.library);
      if (next === previous.library) return next;
      install({ library: next, raw: writeLibrary(previous.raw, next), blocked: false });
      setNotice(success);
      return next;
    } catch (error) {
      setNotice(message(error));
      return null;
    }
  }

  function create(name: string) {
    try {
      const draft = createDraft(name);
      if (change(library => ({ ...library, records: [...library.records, draft] }), 'Draft created.')) open(draft);
    } catch (error) {
      setNotice(message(error));
    }
  }

  function revise(item: ApprovedTemplate) {
    const existing = activeStore.current.library.records.find(r => r.templateId === item.templateId && r.state === 'draft');
    if (existing) {
      if (window.confirm('This template already has a draft. Open it instead?')) open(existing);
      return;
    }
    const next = change(library => reviseTemplate(library, item), 'Revision draft created.');
    const draft = next?.records.find(r => r.templateId === item.templateId && r.state === 'draft');
    if (draft) open(draft);
  }

  async function importFile(file: File) {
    try {
      if (file.size > maxImportSize) throw new Error('Template JSON must be 256 KB or smaller.');
      let raw: unknown;
      try { raw = JSON.parse(await file.text()); }
      catch { throw new Error('Could not read the template file as JSON.'); }
      const imported = parseTemplate(raw);
      change(library => {
        const updated = importTemplate(library, imported);
        if (updated === library) setNotice('This exact template is already in your library.');
        return updated;
      }, imported.state === 'approved' ? 'Imported the approved version from file.' : 'Draft imported.');
    } catch (error) {
      setNotice(message(error));
    }
  }

  function beginApproval(draft: DraftTemplate, creative: CompositionCreative) {
    try {
      setApproval({ draft, creative: parseCompositionCreative(creative) });
      setNotice(null);
    } catch (error) {
      setNotice(`Cannot approve this configuration. ${message(error)}`);
    }
  }

  function finishApproval() {
    if (!approval) return;
    const { draft, creative } = approval;
    const next = change(library => approveDraft(saveDraft(library, draft.templateId, creative), draft.templateId),
      'Approved version saved locally.');
    setApproval(null);
    if (next) {
      const approved = next.records.filter((item): item is ApprovedTemplate =>
        item.templateId === draft.templateId && item.state === 'approved').sort((a, b) => b.version - a.version)[0];
      if (approved) {
        const result = recordRoute(approved);
        window.history.replaceState(null, '', result);
        acceptRoute(result);
        setNotice(`Version ${approved.version} approved and saved locally.`);
      }
    }
  }

  let destination: Destination = 'templates';
  if (route === '#/episodes') destination = 'episodes';
  if (route === '#/datasets') destination = 'datasets';
  const unavailable = recordKey !== null && !record ? 'This template is not available in this browser.' : null;
  return (
    <>
      {inBrandLab ? <Suspense fallback={<p role="status">Loading Brand Lab…</p>}>
        <BrandLab dataset={dataset} datasetError={datasetError} retryDataset={retryDataset}
          onDirtyChange={value => { dirty.current = value; }} />
      </Suspense> : inLab ? <RankingLab key={record ? templateKey(record) : lab} template={record} studioNotice={notice}
        onDirtyChange={value => { dirty.current = value; }}
        onSave={record?.state === 'draft' ? creative => {
          const saved = change(library => saveDraft(library, record.templateId, creative), 'Draft saved locally.');
          if (saved) dirty.current = false;
          return saved !== null;
        } : undefined}
        onApprove={record?.state === 'draft' ? creative => beginApproval(record, creative) : undefined}
        onRevise={record?.state === 'approved' ? () => revise(record) : undefined}
        onExport={record ? () => download(record) : undefined} /> :
        <StudioHome destination={destination} records={store.library.records} dataset={dataset}
          datasetError={datasetError} retryDataset={retryDataset} notice={notice ?? unavailable}
          onCreate={create} onOpen={open}
          onDuplicate={item => { change(library => duplicateTemplate(library, item), 'Duplicate saved as a new draft.'); }}
          onRename={(draft, name) => { change(library => renameDraft(library, draft.templateId, name), 'Draft renamed.'); }}
          onDelete={draft => {
            if (window.confirm(`Delete the draft “${draft.name}” from this browser? Approved versions will be kept.`)) {
              change(library => deleteDraft(library, draft.templateId), 'Draft deleted.');
            }
          }} onRevise={revise} onExport={download} onImport={importFile} />}
      {approval && <ApprovalDialog name={approval.draft.name} creative={approval.creative} dataset={dataset}
        datasetError={datasetError} retryDataset={retryDataset} onCancel={() => setApproval(null)} onApprove={finishApproval} />}
    </>
  );
}
