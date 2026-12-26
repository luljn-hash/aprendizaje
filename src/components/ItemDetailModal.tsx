import React, { useMemo, useRef, useState } from 'react';
import { Check, ExternalLink, Pause, Play, Trash2, X } from 'lucide-react';
import {
  DEFAULT_AREAS,
  DIFFICULTY_LABELS,
  type DifficultyLevel,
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
import { type TypeOption } from '../utils/categories';
import { buildSafeHref } from '../utils/mediaLibrary';
import { InlineCreatableSelect } from './InlineCreatableSelect';

type CreateDestination = 'sala_espera' | 'pausado' | 'activo';

interface ItemDetailModalProps {
  mode?: 'edit' | 'create';
  item: LearningItem;
  existingAreas: string[];
  typeOptions: TypeOption[];
  suggestedSubcategories?: string[];
  getSuggestedSubcategories?: (area: string) => string[];
  hasAutoCategory?: boolean;
  activeCount?: number;
  activeLimit?: number;
  today: string;
  onClose: () => void;
  onCreateArea: (rawName: string) => string;
  onCreateType: (rawLabel: string) => ItemType;
  onUpdate?: (updated: LearningItem) => void;
  onCreate?: (item: LearningItem, destination: CreateDestination) => void;
  onDelete?: (itemId: string) => void;
  onRequestActivate?: (item: LearningItem) => void;
  onMarkComplete?: (item: LearningItem) => void;
  onPause?: (itemId: string) => void;
}

const RATING_LABEL = {
  bien: 'Me acordé bien',
  dude: 'Dudé',
  olvide: 'Lo olvidé',
} as const;

export function ItemDetailModal({
  mode = 'edit',
  item,
  existingAreas,
  typeOptions,
  suggestedSubcategories = [],
  getSuggestedSubcategories,
  hasAutoCategory = false,
  activeCount = 0,
  activeLimit = 5,
  today,
  onClose,
  onCreateArea,
  onCreateType,
  onUpdate,
  onCreate,
  onDelete,
  onRequestActivate,
  onMarkComplete,
  onPause,
}: ItemDetailModalProps) {
  const isCreate = mode === 'create';
  const [draft, setDraft] = useState<LearningItem>({ ...item });
  const [destination, setDestination] = useState<CreateDestination>(
    item.status === 'activo' || item.status === 'pausado' ? item.status : 'sala_espera',
  );
  const [titleError, setTitleError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const allAreas = useMemo(() => {
    const base = existingAreas.length > 0 ? existingAreas : DEFAULT_AREAS;
    return Array.from(new Set([...base, item.area, draft.area].filter(Boolean)));
  }, [existingAreas, item.area, draft.area]);

  const areaOptions = useMemo(
    () => allAreas.map((a) => ({ value: a, label: a })),
    [allAreas],
  );

  const resolvedTypeOptions = useMemo(() => {
    if (typeOptions.some((t) => t.value === draft.type)) return typeOptions;
    const fallbackLabel = draft.type.replace(/[_-]+/g, ' ').trim();
    return [
      ...typeOptions,
      {
        value: draft.type,
        label: fallbackLabel
          ? fallbackLabel.charAt(0).toUpperCase() + fallbackLabel.slice(1)
          : 'Otro',
        isCustom: true,
      },
    ];
  }, [typeOptions, draft.type]);

  const activeSuggestions = useMemo(
    () =>
      getSuggestedSubcategories
        ? getSuggestedSubcategories(draft.area)
        : suggestedSubcategories,
    [getSuggestedSubcategories, draft.area, suggestedSubcategories],
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = draft.title.trim();
    if (isCreate && !cleanedTitle) {
      setTitleError('Escribe un título breve para guardarlo.');
      titleInputRef.current?.focus();
      return;
    }

    const nextProgress =
      draft.type === 'libro' && draft.totalPages && draft.totalPages > 0
        ? calculateBookProgress(draft.currentPage, draft.totalPages)
        : draft.progress;

    const prepared: LearningItem = {
      ...draft,
      title: cleanedTitle || item.title,
      subcategory: (draft.subcategory || '').trim() || undefined,
      link: (draft.link || '').trim() || undefined,
      progress: Math.max(0, Math.min(100, nextProgress)),
    };

    if (isCreate) {
      onCreate?.(prepared, destination);
    } else {
      onUpdate?.(prepared);
      onClose();
    }
  };

  const statusText = {
    sala_espera: 'Sala de espera',
    activo: 'Activo',
    pausado: 'Pausado en estantería',
    terminado: 'Aprendido (en repaso)',
    dominado: 'Dominado',
  }[item.status];

  const waitingDaysLeft =
    !isCreate && item.status === 'sala_espera' ? getWaitingDaysLeft(item, today) : 0;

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
              {isCreate ? (
                <>
                  Nuevo elemento
                  {hasAutoCategory ? (
                    <>
                      {' · '}
                      Categoría abierta:{' '}
                      <span className="font-medium text-[#1F7A6C] dark:text-[#4FB3A2]">
                        {draft.area}
                        {(draft.subcategory || '').trim()
                          ? ` · ${(draft.subcategory || '').trim()}`
                          : ''}
                      </span>
                    </>
                  ) : null}
                </>
              ) : (
                <>
                  {statusText} · Creado el {formatShortDateEs(item.createdAt)}
                </>
              )}
            </p>
            <h2
              id="detail-title"
              className="mt-1 font-display text-2xl font-medium leading-snug tracking-tight"
            >
              {isCreate ? draft.title.trim() || 'Nuevo elemento' : item.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isCreate ? 'Cerrar nuevo elemento' : 'Cerrar detalle'}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#5A6270] transition-colors hover:bg-black/5 dark:text-[#9CA3AF] dark:hover:bg-white/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Create destination selector OR Edit quick state actions */}
        <div className="mb-6 border-b border-[#E4E7EC] pb-5 dark:border-[#252A35]">
          {isCreate ? (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2 text-sm">
                <button
                  type="button"
                  onClick={() => setDestination('activo')}
                  aria-pressed={destination === 'activo'}
                  className={`min-h-[42px] rounded-xl border px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    destination === 'activo'
                      ? 'border-[#1F7A6C] bg-[#1F7A6C]/10 text-[#1F7A6C] dark:border-[#4FB3A2] dark:bg-[#4FB3A2]/15 dark:text-[#4FB3A2]'
                      : 'border-[#E4E7EC] text-[#5A6270] hover:bg-black/5 dark:border-[#252A35] dark:text-[#9CA3AF] dark:hover:bg-white/5'
                  }`}
                >
                  Activo
                </button>
                <button
                  type="button"
                  onClick={() => setDestination('sala_espera')}
                  aria-pressed={destination === 'sala_espera'}
                  className={`min-h-[42px] rounded-xl border px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    destination === 'sala_espera'
                      ? 'border-[#1F7A6C] bg-[#1F7A6C]/10 text-[#1F7A6C] dark:border-[#4FB3A2] dark:bg-[#4FB3A2]/15 dark:text-[#4FB3A2]'
                      : 'border-[#E4E7EC] text-[#5A6270] hover:bg-black/5 dark:border-[#252A35] dark:text-[#9CA3AF] dark:hover:bg-white/5'
                  }`}
                >
                  Espera (7d)
                </button>
                <button
                  type="button"
                  onClick={() => setDestination('pausado')}
                  aria-pressed={destination === 'pausado'}
                  className={`min-h-[42px] rounded-xl border px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                    destination === 'pausado'
                      ? 'border-[#1F7A6C] bg-[#1F7A6C]/10 text-[#1F7A6C] dark:border-[#4FB3A2] dark:bg-[#4FB3A2]/15 dark:text-[#4FB3A2]'
                      : 'border-[#E4E7EC] text-[#5A6270] hover:bg-black/5 dark:border-[#252A35] dark:text-[#9CA3AF] dark:hover:bg-white/5'
                  }`}
                >
                  Estantería
                </button>
              </div>
              <p className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">
                {destination === 'sala_espera'
                  ? 'Esperará 7 días antes de activarse.'
                  : destination === 'activo'
                    ? activeCount >= activeLimit
                      ? `Entrará directo a activos (llevas ${activeCount}/${activeLimit}).`
                      : 'Entrará directo a tus cosas activas.'
                    : 'Entrará pausado en tu estantería.'}
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {item.status === 'activo' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onMarkComplete?.(draft);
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
                      onPause?.(item.id);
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
                    onRequestActivate?.(item);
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
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="det-title" className="mb-1 block text-sm font-medium">
              Título
            </label>
            <input
              ref={titleInputRef}
              id="det-title"
              type="text"
              autoFocus={isCreate}
              value={draft.title}
              onChange={(e) => {
                setDraft({ ...draft, title: e.target.value });
                if (titleError) setTitleError('');
              }}
              placeholder={isCreate ? 'Ej. Poema de Pessoa, libro nuevo...' : undefined}
              className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-base outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
            {titleError && (
              <p className="mt-1.5 text-sm text-[#B04444] dark:text-[#E08686]">{titleError}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InlineCreatableSelect
              id="det-area"
              label="Área"
              value={draft.area}
              options={areaOptions}
              addButtonText="Nueva"
              addOptionLabel="＋ Nueva área…"
              placeholder="Ej. Filosofía, Cocina..."
              onChange={(nextArea) => setDraft((prev) => ({ ...prev, area: nextArea }))}
              onCreate={onCreateArea}
            />
            <InlineCreatableSelect
              id="det-type"
              label="Tipo"
              value={draft.type}
              options={resolvedTypeOptions.map((t) => ({ value: t.value, label: t.label }))}
              addButtonText="Nuevo"
              addOptionLabel="＋ Nuevo tipo…"
              placeholder="Ej. Ensayo, Podcast..."
              onChange={(nextType) => setDraft((prev) => ({ ...prev, type: nextType }))}
              onCreate={onCreateType}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="det-subcat" className="mb-1 block text-sm font-medium">
                Subcategoría{' '}
                <span className="font-normal text-[#5A6270] dark:text-[#9CA3AF]">(opcional)</span>
              </label>
              <input
                id="det-subcat"
                type="text"
                list="subcat-suggestions"
                value={draft.subcategory || ''}
                onChange={(e) => setDraft({ ...draft, subcategory: e.target.value })}
                placeholder="Ej. Poemas, Clases..."
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
              {activeSuggestions.length > 0 && (
                <datalist id="subcat-suggestions">
                  {activeSuggestions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              )}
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
              const learnMode = getEffectiveLearningMode(draft);
              const stages = getStagesForMode(learnMode);
              const currentStage = getProgressStage(draft.progress, learnMode);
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
                        aria-pressed={learnMode === 'cognitivo'}
                        onClick={() => setDraft({ ...draft, learningMode: 'cognitivo' })}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          learnMode === 'cognitivo'
                            ? 'bg-white text-[#181B22] shadow-xs dark:bg-[#232833] dark:text-[#4FB3A2]'
                            : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
                        }`}
                      >
                        Cognitivo
                      </button>
                      <button
                        type="button"
                        aria-pressed={learnMode === 'corporal'}
                        onClick={() => setDraft({ ...draft, learningMode: 'corporal' })}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          learnMode === 'corporal'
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
                  <div className="flex flex-wrap justify-center gap-1 pt-0.5 sm:grid sm:grid-cols-5 sm:gap-1">
                    {stages.map((stage) => {
                      const isSelected = stage.index === currentStage.index;
                      return (
                        <button
                          key={stage.value}
                          type="button"
                          onClick={() => setDraft({ ...draft, progress: stage.value })}
                          aria-pressed={isSelected}
                          className={`rounded-lg px-2 py-1.5 text-center text-[11px] leading-tight transition-colors sm:px-1 ${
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
              placeholder={isCreate ? 'Alguna idea rápida, recordatorio o contexto...' : undefined}
              className="w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] p-3.5 text-sm leading-relaxed outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
          </div>

          {!isCreate && (item.completedAt || item.reviewHistory.length > 0) && (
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

          <div
            className={`flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center ${
              isCreate ? 'sm:justify-end' : 'sm:justify-between'
            }`}
          >
            {!isCreate &&
              (!confirmDelete ? (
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
                      onDelete?.(item.id);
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
              ))}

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
                {isCreate ? 'Guardar' : 'Guardar cambios'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
