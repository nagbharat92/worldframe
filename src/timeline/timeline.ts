export const clampProgress = (progress: number) => Math.min(1, Math.max(0, progress));

export function progressAt(anchor: number, elapsedMs: number, durationMs: number) {
  return clampProgress(anchor + Math.max(0, elapsedMs) / durationMs);
}

export function yearAt(startYear: number, endYear: number, progress: number) {
  return startYear + (endYear - startYear) * clampProgress(progress);
}
