import type { CompositionCreative } from './creative';

export function Time({ settings, year, status, progress, startYear, endYear }: {
  settings: CompositionCreative['time'];
  year: number;
  status: string;
  progress: number;
  startYear: number;
  endYear: number;
}) {
  const { fontSize, fontWeight, color, yearLabels, barHeight, barRadius, progressColor, trackColor, spacing } = settings;
  return (
    <div className="composition-time" style={{ gap: spacing }}>
      <div className="composition-time-current">
        <span className="chart-year" data-year={year} {...layoutRole('time')} style={{ fontSize, fontWeight, color: color ?? undefined }}>
          {year}
        </span>
        <span className="chart-note" {...layoutRole('time')} style={{ color: color ?? undefined }}>{status}</span>
      </div>
      {settings.progress && (
        <div className="composition-time-track" aria-hidden="true" {...layoutRole('time')}
          style={{ height: barHeight, borderRadius: barRadius, background: trackColor ?? undefined }}>
          <div className="composition-time-progress"
            style={{ width: `${Math.min(1, Math.max(0, progress)) * 100}%`, background: progressColor ?? undefined }} />
        </div>
      )}
      {yearLabels && <div className="composition-time-endpoints" {...layoutRole('time')} style={{ color: color ?? undefined }}>
        <span>{startYear}</span><span>{endYear}</span>
      </div>}
    </div>
  );
}
import { layoutRole } from './layoutContract';
