export interface ProgressStage {
  index: number;
  value: number;
  label: string;
}

export const PROGRESS_STAGES: readonly ProgressStage[] = [
  { index: 0, value: 0, label: 'Sintiendo' },
  { index: 1, value: 25, label: 'Deconstruyendo' },
  { index: 2, value: 50, label: 'Deconstruído' },
  { index: 3, value: 75, label: 'Entendido sin ver' },
  { index: 4, value: 100, label: 'Memorizado' },
] as const;

/**
 * Maps any numeric 0–100 progress value to the nearest of the 5 simple learning stages.
 */
export function getProgressStage(progress: number): ProgressStage {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(progress) ? progress : 0));
  if (clamped < 13) return PROGRESS_STAGES[0];
  if (clamped < 38) return PROGRESS_STAGES[1];
  if (clamped < 63) return PROGRESS_STAGES[2];
  if (clamped < 88) return PROGRESS_STAGES[3];
  return PROGRESS_STAGES[4];
}

/**
 * Returns the numeric value (0, 25, 50, 75, 100) for a given stage index (0–4).
 */
export function stageIndexToProgress(index: number): number {
  const clamped = Math.max(0, Math.min(PROGRESS_STAGES.length - 1, Math.round(index)));
  return PROGRESS_STAGES[clamped].value;
}

/**
 * Advances a numeric progress value to the next learning stage (capped at 100 / Memorizado).
 */
export function getNextProgressStage(progress: number): ProgressStage {
  const current = getProgressStage(progress);
  const nextIndex = Math.min(PROGRESS_STAGES.length - 1, current.index + 1);
  return PROGRESS_STAGES[nextIndex];
}
