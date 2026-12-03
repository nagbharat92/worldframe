export const clampProgress = (progress: number) => Math.min(1, Math.max(0, progress));

export function progressAt(anchor: number, elapsedMs: number, durationMs: number, loop = false) {
  const progress = anchor + Math.max(0, elapsedMs) / durationMs;
  return loop && progress >= 1 ? progress % 1 : clampProgress(progress);
}

export function yearAt(startYear: number, endYear: number, progress: number) {
  return startYear + (endYear - startYear) * clampProgress(progress);
}
