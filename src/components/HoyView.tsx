import { useState } from 'react';
import { Check, ChevronRight, ExternalLink, GripVertical, Pause, RefreshCw } from 'lucide-react';
import {
  type ActiveTab,
  ENCOURAGEMENTS,
  type LearningItem,
  type ReviewRating,
} from '../types';
import {
  formatLongDateEs,
  formatShortDateEs,
  getWeekActivity,
  pickDailyEncouragement,
  pickOldItemToRemember,
  selectTodayItems,
} from '../utils/spacedRepetition';
import { getEffectiveLearningMode, getProgressStage } from '../utils/progressStages';
import { buildSafeHref } from '../utils/mediaLibrary';

interface HoyViewProps {
  items: LearningItem[];
  itemOrder?: string[];
  activeDates: string[];
  activeLimit: number;
  today: string;
  onRateReview: (item: LearningItem, rating: ReviewRating) => void;
  onAdvanceProgress: (item: LearningItem) => void;
  onMarkComplete: (item: LearningItem) => void;
  onPauseItem: (itemId: string) => void;
  onOpenDetail: (item: LearningItem) => void;
  onRequestActivate: (item: LearningItem) => void;
  onAcknowledgeOldItem: (item: LearningItem) => void;
  onReorderItems: (draggedId: string, targetId: string) => void;
  onNavigate: (tab: ActiveTab) => void;
}

export function HoyView({
  items,
  itemOrder = [],
  activeDates,
  activeLimit,
  today,
  onRateReview,
  onAdvanceProgress,
  onMarkComplete,
  onPauseItem,
  onOpenDetail,
  onRequestActivate,
  onAcknowledgeOldItem,
  onReorderItems,
  onNavigate,
}: HoyViewProps) {
  const [oldSkipOffset, setOldSkipOffset] = useState(0);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const { displayedReviews, displayedActive, totalActive, hiddenCount } =
    selectTodayItems(items, today, 3, itemOrder);
  const { days, activeCount } = getWeekActivity(activeDates, today);
  const encouragement = pickDailyEncouragement(today, ENCOURAGEMENTS);
  const hasAnythingToday = displayedReviews.length > 0 || displayedActive.length > 0;
  const oldRecall = pickOldItemToRemember(items, today, oldSkipOffset);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-7 pb-8">
      {/* Quiet calm header & daily encouragement */}
      <section className="space-y-3">
        <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
          {formatLongDateEs(today)} ·{' '}
          <span className="font-mono tabular-nums">
            {totalActive}/{activeLimit}
          </span>{' '}
          activos
        </p>
        <h1 className="font-display max-w-2xl text-[clamp(1.75rem,3.4vw,2.45rem)] leading-[1.15] font-medium tracking-tight text-balance">
          {encouragement}
        </h1>

        {/* Active days this week — zero punishment, no broken streaks */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2">
          <div className="flex items-center gap-2" aria-label={`Días activos esta semana: ${activeCount} de 7`}>
            {days.map((day) => (
              <div key={day.date} className="flex flex-col items-center gap-1.5">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full font-mono text-xs tabular-nums transition-colors ${
                    day.active
                      ? 'bg-[#1F7A6C] font-medium text-white dark:bg-[#4FB3A2] dark:text-[#0C1214]'
                      : day.isToday
                        ? 'border border-[#1F7A6C] text-[#181B22] dark:border-[#4FB3A2] dark:text-[#F1F3F5]'
                        : 'border border-[#D4D9E1] text-[#6B7280] dark:border-[#262C38] dark:text-[#7E8796]'
                  }`}
                >
                  {day.label}
                </span>
              </div>
            ))}
          </div>
          <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
            <span className="font-mono font-medium tabular-nums text-[#181B22] dark:text-[#F1F3F5]">
              {activeCount}
            </span>{' '}
            {activeCount === 1 ? 'día activo' : 'días activos'} esta semana
          </p>
        </div>
      </section>

      {/* Max 3 items for Hoy */}
      <section aria-label="Lo de hoy" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-[#E4E7EC] pb-3 dark:border-[#252A35]">
          <h2 className="text-lg font-semibold tracking-tight">Hoy (máximo 3 cosas)</h2>
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('inventario')}
              className="flex min-h-[36px] items-center gap-1 text-sm text-[#5A6270] transition-colors hover:text-[#181B22] whitespace-nowrap shrink-0 dark:text-[#9CA3AF] dark:hover:text-white"
            >
              Y {hiddenCount} más sin prisa
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {!hasAnythingToday ? (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center dark:border-[#252A35] dark:bg-[#161920]">
            <p className="font-display text-2xl font-medium">Todo en calma por hoy</p>
            <p className="mx-auto mt-2 max-w-md text-base text-[#5A6270] dark:text-[#9CA3AF]">
              No tienes repasos pendientes ni proyectos activos ahora mismo. Puedes descansar o elegir algo desde tus rutas.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('rutas')}
              className="mt-5 min-h-[48px] rounded-xl bg-[#1F7A6C] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#196358] dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
            >
              Ver rutas progresivas
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {displayedReviews.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-[#E4E7EC] bg-white p-4 sm:p-5 dark:border-[#252A35] dark:bg-[#161920]"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#9E661D] dark:text-[#DFAB66]">
                        Repaso pendiente · {item.area}
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        className="mt-1 text-left font-display text-xl sm:text-2xl font-medium leading-snug tracking-tight transition-colors hover:text-[#1F7A6C] dark:hover:text-[#4FB3A2]"
                      >
                        Repasa: {item.title}
                      </button>
                      {item.doneDefinition && (
                        <p className="mt-1 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                          Meta: {item.doneDefinition}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 pt-0.5 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => onRateReview(item, 'bien')}
                      className="min-h-[44px] rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
                    >
                      Me acordé bien
                    </button>
                    <button
                      type="button"
                      onClick={() => onRateReview(item, 'dude')}
                      className="min-h-[44px] rounded-xl border border-[#D9B684] px-4 text-sm font-medium text-[#8C5714] transition-colors hover:bg-[#DFAB66]/10 dark:border-[#5D492C] dark:text-[#DFAB66] dark:hover:bg-[#DFAB66]/10"
                    >
                      Dudé
                    </button>
                    <button
                      type="button"
                      onClick={() => onRateReview(item, 'olvide')}
                      className="min-h-[44px] rounded-xl border border-[#E3B4B4] px-4 text-sm font-medium text-[#A13D3D] transition-colors hover:bg-[#E08686]/10 dark:border-[#5C363A] dark:text-[#E08686] dark:hover:bg-[#E08686]/10"
                    >
                      Lo olvidé
                    </button>
                  </div>
                </div>
              </article>
            ))}

            {displayedActive.map((item) => {
              const touchedToday = item.lastActivityDate === today;
              const isBook = Boolean(item.type === 'libro' && item.totalPages);
              const mode = getEffectiveLearningMode(item);
              const progressLabel = isBook
                ? `pág. ${item.currentPage || 0}/${item.totalPages} (${item.progress}%)`
                : getProgressStage(item.progress, mode).label;
              const isDragging = draggedId === item.id;
              const isDragOver = dragOverId === item.id && draggedId !== item.id;
              const canDrag = displayedActive.length > 1;

              return (
                <article
                  key={item.id}
                  draggable={canDrag}
                  onDragStart={(e) => {
                    setDraggedId(item.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', item.id);
                  }}
                  onDragOver={(e) => {
                    if (!draggedId || draggedId === item.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverId !== item.id) setDragOverId(item.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverId === item.id) setDragOverId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const sourceId = draggedId || e.dataTransfer.getData('text/plain');
                    if (sourceId && sourceId !== item.id) {
                      onReorderItems(sourceId, item.id);
                    }
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  className={`rounded-2xl border bg-white p-4 transition-all sm:p-5 dark:bg-[#161920] ${
                    isDragging
                      ? 'opacity-45 border-[#1F7A6C]/50 dark:border-[#4FB3A2]/50'
                      : isDragOver
                        ? 'border-[#1F7A6C] ring-2 ring-[#1F7A6C]/30 dark:border-[#4FB3A2] dark:ring-[#4FB3A2]/30'
                        : 'border-[#E4E7EC] dark:border-[#252A35]'
                  }`}
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                          {item.area} ·{' '}
                          <span className={isBook ? 'font-mono tabular-nums' : 'font-medium text-[#1F7A6C] dark:text-[#4FB3A2]'}>
                            {progressLabel}
                          </span>
                          {item.targetDate ? ` · Objetivo ${formatShortDateEs(item.targetDate)}` : ''}
                          {touchedToday ? ' · Avanzaste hoy' : ''}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item)}
                          className="mt-1 text-left font-display text-xl sm:text-2xl font-medium leading-snug tracking-tight transition-colors hover:text-[#1F7A6C] dark:hover:text-[#4FB3A2]"
                        >
                          {item.title}
                        </button>
                        {item.nextStep && (
                          <p className="mt-1.5 text-sm sm:text-base text-[#3C4350] dark:text-[#C8CFD8]">
                            Siguiente paso: {item.nextStep}
                          </p>
                        )}
                      </div>
                      {canDrag && (
                        <span
                          aria-hidden="true"
                          title="Arrastrar para ordenar prioridad"
                          className="mt-0.5 flex h-8 w-6 shrink-0 cursor-grab items-center justify-center rounded-lg text-[#8E96A4] transition-colors hover:bg-black/5 active:cursor-grabbing dark:text-[#6B7280] dark:hover:bg-white/5"
                        >
                          <GripVertical className="h-4 w-4" />
                        </span>
                      )}
                    </div>

                    {/* Calm hairline progress bar */}
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ECEEF1] dark:bg-[#232833]">
                      <div
                        className="h-full rounded-full bg-[#1F7A6C] transition-all duration-300 dark:bg-[#4FB3A2]"
                        style={{ width: `${Math.max(2, item.progress)}%` }}
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onAdvanceProgress(item)}
                        className="min-h-[44px] rounded-xl bg-[#1F7A6C] px-3.5 sm:px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] whitespace-nowrap shrink-0 dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
                      >
                        {item.type === 'libro' && item.totalPages ? '+10 páginas' : 'Avancé 5 min'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onMarkComplete(item)}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4D9E1] px-3 sm:px-4 text-sm font-medium transition-colors hover:bg-black/5 whitespace-nowrap shrink-0 dark:border-[#2D3340] dark:hover:bg-white/5"
                      >
                        <Check className="h-4 w-4" />
                        Terminado
                      </button>
                      {(() => {
                        const href = buildSafeHref(item.link);
                        return href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Abrir enlace de ${item.title}`}
                            title="Abrir enlace"
                            className="flex min-h-[44px] min-w-[40px] items-center justify-center rounded-xl text-[#1F7A6C] transition-colors hover:bg-[#1F7A6C]/10 whitespace-nowrap shrink-0 dark:text-[#4FB3A2] dark:hover:bg-[#4FB3A2]/10"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        ) : null;
                      })()}
                      <button
                        type="button"
                        onClick={() => onPauseItem(item.id)}
                        aria-label={`Pausar ${item.title}`}
                        className="ml-auto flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 sm:px-3 text-sm text-[#5A6270] transition-colors hover:bg-black/5 hover:text-[#181B22] whitespace-nowrap shrink-0 dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white"
                      >
                        <Pause className="h-4 w-4" />
                        <span className="hidden sm:inline">Pausar</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Calm age-weighted reminder from past items */}
      {oldRecall && (
        <section aria-label="Recordar algo del pasado" className="space-y-3 pt-2">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#E4E7EC] pb-2.5 dark:border-[#252A35]">
            <h2 className="text-sm font-medium text-[#5A6270] dark:text-[#9CA3AF]">
              Del baúl · según su antigüedad
            </h2>
            {oldRecall.totalCandidates > 1 && (
              <button
                type="button"
                onClick={() => setOldSkipOffset((n) => n + 1)}
                className="flex min-h-[32px] items-center gap-1.5 text-xs font-medium text-[#5A6270] transition-colors hover:text-[#181B22] whitespace-nowrap shrink-0 dark:text-[#9CA3AF] dark:hover:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Recordar otro
              </button>
            )}
          </div>

          <article className="rounded-2xl border border-[#E4E7EC] bg-white/80 p-4 sm:p-5 dark:border-[#252A35] dark:bg-[#13161C]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">
                  {oldRecall.ageDays === 0
                    ? 'Visto hoy'
                    : oldRecall.ageDays === 1
                      ? 'Hace 1 día'
                      : `Hace ${oldRecall.ageDays} días`}{' '}
                  · {oldRecall.item.area} ·{' '}
                  {oldRecall.item.status === 'pausado'
                    ? 'En estantería'
                    : oldRecall.item.status === 'dominado'
                      ? 'Dominado'
                      : 'Aprendido'}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenDetail(oldRecall.item)}
                  className="mt-1 text-left font-display text-lg sm:text-xl font-medium leading-snug tracking-tight transition-colors hover:text-[#1F7A6C] dark:hover:text-[#4FB3A2]"
                >
                  {oldRecall.item.title}
                </button>
                {oldRecall.item.nextStep && (
                  <p className="mt-1 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                    {oldRecall.item.nextStep}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onAcknowledgeOldItem(oldRecall.item);
                    setOldSkipOffset(0);
                  }}
                  className="min-h-[40px] rounded-xl border border-[#D4D9E1] px-3.5 text-sm font-medium text-[#181B22] transition-colors hover:bg-black/5 whitespace-nowrap dark:border-[#2D3340] dark:text-[#F1F3F5] dark:hover:bg-white/5"
                >
                  Lo recordé
                </button>
                {oldRecall.item.status === 'pausado' ? (
                  <button
                    type="button"
                    onClick={() => onRequestActivate(oldRecall.item)}
                    className="min-h-[40px] rounded-xl bg-[#1F7A6C]/10 px-3.5 text-sm font-medium text-[#1F7A6C] transition-colors hover:bg-[#1F7A6C]/20 whitespace-nowrap dark:bg-[#4FB3A2]/15 dark:text-[#4FB3A2] dark:hover:bg-[#4FB3A2]/25"
                  >
                    Activar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenDetail(oldRecall.item)}
                    className="min-h-[40px] rounded-xl bg-[#1F7A6C]/10 px-3.5 text-sm font-medium text-[#1F7A6C] transition-colors hover:bg-[#1F7A6C]/20 whitespace-nowrap dark:bg-[#4FB3A2]/15 dark:text-[#4FB3A2] dark:hover:bg-[#4FB3A2]/25"
                  >
                    Ver
                  </button>
                )}
              </div>
            </div>
          </article>
        </section>
      )}
    </div>
  );
}
