import React, { useState } from 'react';
import { Check, ExternalLink, Pause, Play, Trash2, X } from 'lucide-react';
import {
  DEFAULT_AREAS,
  DIFFICULTY_LABELS,
  type DifficultyLevel,
  ITEM_TYPES,
  type ItemType,
  type LearningItem,
  REVIEW_INTERVALS,
} from '../types';
import {
  calculateBookProgress,
  formatShortDateEs,
  getWaitingDaysLeft,
} from '../utils/spacedRepetition';
import {
  getEffectiveLearningMode,
  getProgressStage,
  getStagesForMode,
  stageIndexToProgress,
} from '../utils/progressStages';
import { buildSafeHref } from '../utils/mediaLibrary';

interface ItemDetailModalProps {
  item: LearningItem;
  existingAreas: string[];
  suggestedSubcategories?: string[];
  today: string;
  onClose: () => void;
  onUpdate: (updated: LearningItem) => void;
  onDelete: (itemId: string) => void;
  onRequestActivate: (item: LearningItem) => void;
  onMarkComplete: (item: LearningItem) => void;
  onPause: (itemId: string) => void;
}

const RATING_LABEL = {
  bien: 'Me acordé bien',
  dude: 'Dudé',
  olvide: 'Lo olvidé',
} as const;

export function ItemDetailModal({
  item,
  existingAreas,
  suggestedSubcategories = [],
  today,
  onClose,
  onUpdate,
  onDelete,
  onRequestActivate,
  onMarkComplete,
  onPause,
}: ItemDetailModalProps) {
  const [draft, setDraft] = useState<LearningItem>({ ...item });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const baseAreas = existingAreas.length > 0 ? existingAreas : DEFAULT_AREAS;
  const allAreas = Array.from(new Set([...baseAreas, item.area].filter(Boolean)));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const nextProgress =
      draft.type === 'libro' && draft.totalPages && draft.totalPages > 0
        ? calculateBookProgress(draft.currentPage, draft.totalPages)
        : draft.progress;
    onUpdate({
      ...draft,
      title: draft.title.trim() || item.title,
      subcategory: (draft.subcategory || '').trim() || undefined,
      link: (draft.link || '').trim() || undefined,
      progress: Math.max(0, Math.min(100, nextProgress)),
    });
    onClose();
  };

  const statusText = {
    sala_espera: 'Sala de espera',
    activo: 'Activo',
    pausado: 'Pausado en estantería',
    terminado: 'Aprendido (en repaso)',
    dominado: 'Dominado',
  }[item.status];

  const waitingDaysLeft =
    item.status === 'sala_espera' ? getWaitingDaysLeft(item, today) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-settle max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#E4E7EC] bg-white p-6 text-[#181B22] shadow-2xl sm:rounded-3xl dark:border-[#252A35] dark:bg-[#161920] dark:text-[#F1F3F5]">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">
              {statusText} · Creado el {formatShortDateEs(item.createdAt)}
            </p>
            <h2 id="detail-title" className="mt-1 font-display text-2xl font-medium leading-snug tracking-tight">
              {item.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#5A6270] transition-colors hover:bg-black/5 dark:text-[#9CA3AF] dark:hover:bg-white/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Quick state actions */}
        <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-[#E4E7EC] pb-5 dark:border-[#252A35]">
          {item.status === 'activo' && (
            <>
              <button
                type="button"
                onClick={() => {
                  onMarkComplete(draft);
                  onClose();
                }}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
              >
                <Check className="h-4 w-4" />
                Marcar terminado
              </button>
              <button
                type="button"
                onClick={() => {
                  onPause(item.id);
                  onClose();
                }}
                className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                <Pause className="h-4 w-4" />
                Pausar sin culpa
              </button>
            </>
          )}
          {(item.status === 'pausado' ||
            (item.status === 'sala_espera' && waitingDaysLeft === 0)) && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestActivate(item);
              }}
              className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
            >
              <Play className="h-4 w-4" />
              Activar con compromiso
            </button>
          )}
          {item.status === 'sala_espera' && waitingDaysLeft > 0 && (
            <p className="text-sm text-[#9E661D] dark:text-[#DFAB66]">
              Reposando en sala de espera:{' '}
              <span className="font-mono tabular-nums">
                {waitingDaysLeft === 1 ? 'falta 1 día' : `faltan ${waitingDaysLeft} días`}
              </span>{' '}
              antes de poder activarlo.
            </p>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="det-title" className="mb-1 block text-sm font-medium">
              Título
            </label>
            <input
              id="det-title"
              type="text"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-base outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="det-area" className="mb-1 block text-sm font-medium">
                Área
              </label>
              <select
                id="det-area"
                value={draft.area}
                onChange={(e) => setDraft({ ...draft, area: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              >
                {allAreas.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="det-type" className="mb-1 block text-sm font-medium">
                Tipo
              </label>
              <select
                id="det-type"
                value={draft.type}
                onChange={(e) => setDraft({ ...draft, type: e.target.value as ItemType })}
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              >
                {ITEM_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="det-diff" className="mb-1 block text-sm font-medium">
                Dificultad
              </label>
              <select
                id="det-diff"
                value={draft.difficulty}
                onChange={(e) =>
                  setDraft({ ...draft, difficulty: Number(e.target.value) as DifficultyLevel })
                }
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              >
                {([1, 2, 3, 4, 5] as DifficultyLevel[]).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl} · {DIFFICULTY_LABELS[lvl]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="det-subcat" className="mb-1 block text-sm font-medium">
              Subcategoría <span className="font-normal text-[#5A6270] dark:text-[#9CA3AF]">(opcional)</span>
            </label>
            <input
              id="det-subcat"
              type="text"
              list="subcat-suggestions"
              value={draft.subcategory || ''}
              onChange={(e) => setDraft({ ...draft, subcategory: e.target.value })}
              placeholder="Ej. Poemas, Clases, Contemporáneo, Novela..."
              className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
            {suggestedSubcategories.length > 0 && (
              <datalist id="subcat-suggestions">
                {suggestedSubcategories.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            )}
          </div>

          {draft.type === 'libro' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="det-curpage" className="mb-1 block text-sm font-medium">
                  Página actual
                </label>
                <input
                  id="det-curpage"
                  type="number"
                  min={0}
                  value={draft.currentPage ?? ''}
                  onChange={(e) => {
                    const currentPage = e.target.value === '' ? undefined : Number(e.target.value);
                    setDraft({
                      ...draft,
                      currentPage,
                      progress: calculateBookProgress(currentPage, draft.totalPages),
                    });
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 font-mono text-base tabular-nums outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                />
              </div>
              <div>
                <label htmlFor="det-totpage" className="mb-1 block text-sm font-medium">
                  Páginas totales
                </label>
                <input
                  id="det-totpage"
                  type="number"
                  min={0}
                  value={draft.totalPages ?? ''}
                  onChange={(e) => {
                    const totalPages = e.target.value === '' ? undefined : Number(e.target.value);
                    setDraft({
                      ...draft,
                      totalPages,
                      progress: calculateBookProgress(draft.currentPage, totalPages),
                    });
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 font-mono text-base tabular-nums outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
                />
              </div>
            </div>
          ) : (
            (() => {
              const mode = getEffectiveLearningMode(draft);
              const stages = getStagesForMode(mode);
              const currentStage = getProgressStage(draft.progress, mode);
              return (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="det-progress" className="text-sm font-medium">
                      Estado de aprendizaje
                    </label>
                    <div
                      role="group"
                      aria-label="Tipo de escala de aprendizaje"
                      className="inline-flex rounded-lg border border-[#D4D9E1] bg-[#ECEEF1] p-0.5 dark:border-[#2D3340] dark:bg-[#0F1115]"
                    >
                      <button
                        type="button"
                        aria-pressed={mode === 'cognitivo'}
                        onClick={() => setDraft({ ...draft, learningMode: 'cognitivo' })}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          mode === 'cognitivo'
                            ? 'bg-white text-[#181B22] shadow-xs dark:bg-[#232833] dark:text-[#4FB3A2]'
                            : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
                        }`}
                      >
                        Cognitivo
                      </button>
                      <button
                        type="button"
                        aria-pressed={mode === 'corporal'}
                        onClick={() => setDraft({ ...draft, learningMode: 'corporal' })}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          mode === 'corporal'
                            ? 'bg-white text-[#181B22] shadow-xs dark:bg-[#232833] dark:text-[#4FB3A2]'
                            : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
                        }`}
                      >
                        Corporal
                      </button>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">
                      {currentStage.description}
                    </span>
                    <span className="shrink-0 text-sm font-medium text-[#1F7A6C] dark:text-[#4FB3A2]">
                      {currentStage.label}
                    </span>
                  </div>

                  <input
                    id="det-progress"
                    type="range"
                    min={0}
                    max={stages.length - 1}
                    step={1}
                    value={currentStage.index}
                    aria-valuetext={currentStage.label}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        progress: stageIndexToProgress(Number(e.target.value)),
                      })
                    }
                    className="w-full cursor-pointer accent-[#1F7A6C] dark:accent-[#4FB3A2]"
                  />
                  <div className="grid grid-cols-5 gap-1 pt-0.5">
                    {stages.map((stage) => {
                      const isSelected = stage.index === currentStage.index;
                      return (
                        <button
                          key={stage.value}
                          type="button"
                          onClick={() => setDraft({ ...draft, progress: stage.value })}
                          aria-pressed={isSelected}
                          className={`rounded-lg px-1 py-1.5 text-center text-[10px] leading-tight transition-colors sm:text-[11px] ${
                            isSelected
                              ? 'bg-[#1F7A6C]/12 font-semibold text-[#1F7A6C] dark:bg-[#4FB3A2]/15 dark:text-[#4FB3A2]'
                              : 'text-[#5A6270] hover:bg-black/5 hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white'
                          }`}
                        >
                          {stage.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()
          )}

          <div>
            <label htmlFor="det-next" className="mb-1 block text-sm font-medium">
              Próximo paso mínimo (5 min)
            </label>
            <input
              id="det-next"
              type="text"
              value={draft.nextStep}
              onChange={(e) => setDraft({ ...draft, nextStep: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-base outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="det-why" className="mb-1 block text-sm font-medium">
                ¿Por qué lo quiero?
              </label>
              <input
                id="det-why"
                type="text"
                value={draft.why}
                onChange={(e) => setDraft({ ...draft, why: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
            </div>
            <div>
              <label htmlFor="det-target" className="mb-1 block text-sm font-medium">
                Fecha objetivo
              </label>
              <input
                id="det-target"
                type="date"
                value={draft.targetDate || ''}
                onChange={(e) => setDraft({ ...draft, targetDate: e.target.value || undefined })}
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 font-mono text-sm tabular-nums outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="det-done" className="mb-1 block text-sm font-medium">
              Definición de terminado
            </label>
            <input
              id="det-done"
              type="text"
              value={draft.doneDefinition}
              onChange={(e) => setDraft({ ...draft, doneDefinition: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="det-link" className="text-sm font-medium">
                Enlace{' '}
                <span className="font-normal text-[#5A6270] dark:text-[#9CA3AF]">(opcional)</span>
              </label>
              {(() => {
                const href = buildSafeHref(draft.link);
                return href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1F7A6C] hover:underline dark:text-[#4FB3A2]"
                  >
                    Abrir
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null;
              })()}
            </div>
            <input
              id="det-link"
              type="text"
              value={draft.link || ''}
              onChange={(e) => setDraft({ ...draft, link: e.target.value })}
              placeholder="https://... (video, clase, PDF, artículo)"
              className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
          </div>

          <div>
            <label htmlFor="det-notes" className="mb-1 block text-sm font-medium">
              Notas
            </label>
            <textarea
              id="det-notes"
              rows={3}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              className="w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] p-3.5 text-sm leading-relaxed outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
          </div>

          {(item.completedAt || item.reviewHistory.length > 0) && (
            <div className="rounded-2xl border border-[#E4E7EC] p-4 dark:border-[#252A35]">
              <p className="text-sm font-medium">Historial de repasos</p>
              <p className="mt-0.5 text-xs text-[#5A6270] dark:text-[#9CA3AF]">
                Terminado el {formatShortDateEs(item.completedAt)}
                {item.nextReviewDate
                  ? ` · Próximo repaso: ${formatShortDateEs(item.nextReviewDate)} (etapa ${REVIEW_INTERVALS[item.reviewStage] || 180}d)`
                  : item.status === 'dominado'
                    ? ' · Dominado'
                    : ''}
              </p>
              {item.reviewHistory.length > 0 ? (
                <ul className="mt-3 divide-y divide-[#E4E7EC] text-sm dark:divide-[#252A35]">
                  {[...item.reviewHistory].reverse().slice(0, 6).map((entry, idx) => (
                    <li key={`${entry.date}-${idx}`} className="flex items-center justify-between py-2">
                      <span className="font-mono text-xs tabular-nums text-[#5A6270] dark:text-[#9CA3AF]">
                        {formatShortDateEs(entry.date)}
                      </span>
                      <span>
                        {RATING_LABEL[entry.rating]} · +{entry.intervalDays}d
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-[#5A6270] dark:text-[#9CA3AF]">
                  Aún sin repasos registrados.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm text-[#B04444] transition-colors hover:bg-[#B04444]/10 dark:text-[#E08686] dark:hover:bg-[#E08686]/10"
              >
                <Trash2 className="h-4 w-4" />
                Soltar y eliminar
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDelete(item.id);
                    onClose();
                  }}
                  className="min-h-[44px] rounded-xl bg-[#B04444] px-3.5 text-sm font-medium text-white dark:bg-[#E08686] dark:text-[#181212]"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[44px] rounded-xl px-3 text-sm text-[#5A6270] dark:text-[#9CA3AF]"
                >
                  Cancelar
                </button>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] flex-1 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 sm:flex-none dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[48px] flex-1 rounded-xl bg-[#1F7A6C] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#196358] sm:flex-none dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
              >
                Guardar cambios
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
