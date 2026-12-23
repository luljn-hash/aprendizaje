import { type LearningItem, type LearningMode } from '../types';

export interface ProgressStage {
  index: number;
  value: number;
  label: string;
  description: string;
}

export const COGNITIVE_STAGES: readonly ProgressStage[] = [
  {
    index: 0,
    value: 0,
    label: 'Sintiendo',
    description: 'Primer contacto y familiaridad general.',
  },
  {
    index: 1,
    value: 25,
    label: 'Deconstruyendo',
    description: 'Separando partes, frases o ideas clave.',
  },
  {
    index: 2,
    value: 50,
    label: 'Deconstruído',
    description: 'Ya entiendes cómo encaja cada parte.',
  },
  {
    index: 3,
    value: 75,
    label: 'Entendido sin ver',
    description: 'Lo explicas o recuerdas sin mirar la guía.',
  },
  {
    index: 4,
    value: 100,
    label: 'Memorizado',
    description: 'Firme y disponible en tu memoria.',
  },
] as const;

export const CORPORAL_STAGES: readonly ProgressStage[] = [
  {
    index: 0,
    value: 0,
    label: 'Explorando',
    description: 'Sintiendo el movimiento o gesto por primera vez.',
  },
  {
    index: 1,
    value: 25,
    label: 'Consciente',
    description: 'Sale bien cuando pones atención completa.',
  },
  {
    index: 2,
    value: 50,
    label: 'Fluido',
    description: 'Empieza a soltarse sin rigidez ni esfuerzo.',
  },
  {
    index: 3,
    value: 75,
    label: 'Memoria corporal',
    description: 'El cuerpo lo recuerda solo, sin pensarlo.',
  },
  {
    index: 4,
    value: 100,
    label: 'Integrado a la vida',
    description: 'Vive de forma natural en tu día a día.',
  },
] as const;

/** Keep default export alias for backwards compatibility */
export const PROGRESS_STAGES = COGNITIVE_STAGES;

/**
 * Resolves the active learning mode for an item.
 * Dance and body items gently default to 'corporal' unless the user explicitly switches.
 */
export function getEffectiveLearningMode(
  item: Pick<LearningItem, 'learningMode' | 'type'>,
): LearningMode {
  if (item.learningMode === 'cognitivo' || item.learningMode === 'corporal') {
    return item.learningMode;
  }
  return item.type === 'danza' || item.type === 'cuerpo' ? 'corporal' : 'cognitivo';
}

export function getStagesForMode(mode: LearningMode): readonly ProgressStage[] {
  return mode === 'corporal' ? CORPORAL_STAGES : COGNITIVE_STAGES;
}

/**
 * Maps any numeric 0–100 progress value to the nearest of the 5 stages for the given mode.
 */
export function getProgressStage(
  progress: number,
  mode: LearningMode = 'cognitivo',
): ProgressStage {
  const stages = getStagesForMode(mode);
  const clamped = Math.max(0, Math.min(100, Number.isFinite(progress) ? progress : 0));
  if (clamped < 13) return stages[0];
  if (clamped < 38) return stages[1];
  if (clamped < 63) return stages[2];
  if (clamped < 88) return stages[3];
  return stages[4];
}

/**
 * Returns the numeric value (0, 25, 50, 75, 100) for a given stage index (0–4).
 */
export function stageIndexToProgress(index: number): number {
  const clamped = Math.max(0, Math.min(COGNITIVE_STAGES.length - 1, Math.round(index)));
  return COGNITIVE_STAGES[clamped].value;
}

/**
 * Advances a numeric progress value to the next learning stage (capped at 100).
 */
export function getNextProgressStage(
  progress: number,
  mode: LearningMode = 'cognitivo',
): ProgressStage {
  const stages = getStagesForMode(mode);
  const current = getProgressStage(progress, mode);
  const nextIndex = Math.min(stages.length - 1, current.index + 1);
  return stages[nextIndex];
}
