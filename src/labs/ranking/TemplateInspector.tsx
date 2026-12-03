import type { TemplateRecord } from '../../studio/templates';
import './TemplateInspector.css';

interface TemplateInspectorProps {
  template?: TemplateRecord;
  notice?: string | null;
  dirty: boolean;
  saveFailed: boolean;
  onSave?: () => void;
  onApprove?: () => void;
  onRevise?: () => void;
  onExport?: () => void;
}

export function TemplateInspector({
  template, notice, dirty, saveFailed, onSave, onApprove, onRevise, onExport,
}: TemplateInspectorProps) {
  const message = notice ?? (saveFailed ? 'Could not save this draft. Your changes are still open.' : null);
  if (!template) return message ? <p className="control-hint" role="status">{message}</p> : null;
  return (
    <section className="ranking-template-inspector" aria-label="Template">
      <h2>{template.name}</h2>
      <p className="control-hint">
        {template.state === 'approved' ? `Approved · Version ${template.version}` : 'Draft'}
      </p>
      {template.state === 'approved' ? (
        <div className="ranking-template-actions">
          {onRevise && <button type="button" className="panel-button primary" onClick={onRevise}>Create draft revision</button>}
          {onExport && <button type="button" className="panel-button" onClick={onExport}>Export version</button>}
        </div>
      ) : (
        <>
          <p className="control-hint" role="status">{dirty ? 'Unsaved changes' : 'Saved locally'}</p>
          {(onSave || onApprove) && (
            <div className="ranking-template-actions">
              {onSave && <button type="button" className="panel-button" disabled={!dirty} onClick={onSave}>Save draft</button>}
              {onApprove && <button type="button" className="panel-button primary" onClick={onApprove}>Approve</button>}
            </div>
          )}
        </>
      )}
      {message && <p className="control-hint" role={saveFailed ? 'alert' : 'status'}>{message}</p>}
    </section>
  );
}
