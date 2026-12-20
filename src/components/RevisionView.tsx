import { useEffect, useState } from 'react';
import { Check, Pause, Trash2 } from 'lucide-react';
import { type LearningItem } from '../types';
import {
  addDays,
  formatShortDateEs,
  getWaitingDaysLeft,
  getWeekActivity,
  isWaitingRoomReady,
} from '../utils/spacedRepetition';

interface RevisionViewProps {
  items: LearningItem[];
  activeDates: string[];
  lastWeeklyReviewDate?: string;
  today: string;
  onPauseItem: (itemId: string) => void;
  onRequestActivate: (item: LearningItem) => void;
  onDeleteItem: (itemId: string) => void;
  onCompleteReview: () => void;
}

export function RevisionView({
  items,
  activeDates,
  lastWeeklyReviewDate,
  today,
  onPauseItem,
  onRequestActivate,
  onDeleteItem,
  onCompleteReview,
}: RevisionViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, secondsLeft]);

  const weekAgo = addDays(today, -7);
  const { activeCount } = getWeekActivity(activeDates, today);
  const touchedThisWeek = items.filter(
    (i) =>
      (i.lastActivityDate && i.lastActivityDate >= weekAgo) ||
      (i.completedAt && i.completedAt >= weekAgo) ||
      i.reviewHistory.some((r) => r.date >= weekAgo),
  );
  const activeItems = items.filter((i) => i.status === 'activo');
  const waitingReady = items.filter((i) => isWaitingRoomReady(i, today));
  const waitingStill = items.filter(
    (i) => i.status === 'sala_espera' && !isWaitingRoomReady(i, today),
  );

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight">
            Revisión semanal de 5 minutos
          </h1>
          <p className="mt-1 text-base text-[#5A6270] dark:text-[#9CA3AF]">
            {lastWeeklyReviewDate
              ? `Última revisión: ${formatShortDateEs(lastWeeklyReviewDate)}. `
              : ''}
            Tres pasos cortos para despejar la mente.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setTimerRunning((v) => !v)}
          className="min-h-[44px] rounded-xl border border-[#D4D9E1] bg-white px-4 font-mono text-sm tabular-nums transition-colors hover:bg-black/5 whitespace-nowrap shrink-0 dark:border-[#2D3340] dark:bg-[#161920] dark:hover:bg-white/5"
        >
          {timerRunning ? `Pausar · ${mins}:${secs}` : `Iniciar 5 min · ${mins}:${secs}`}
        </button>
      </div>

      {/* Step selector */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#E4E7EC] bg-[#ECEEF1] p-1 dark:border-[#252A35] dark:bg-[#161920]">
        {(
          [
            [1, '1. Qué avancé'],
            [2, '2. Qué pausar'],
            [3, '3. Espera'],
          ] as [1 | 2 | 3, string][]
        ).map(([n, label]) => (
          <button
            key={n}
            type="button"
            onClick={() => setStep(n)}
            className={`min-h-[42px] rounded-lg px-2 text-sm font-medium whitespace-nowrap transition-colors ${
              step === n
                ? 'bg-white text-[#181B22] shadow-xs dark:bg-[#242934] dark:text-[#F1F3F5]'
                : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {step === 1 && (
        <section className="space-y-5 rounded-2xl border border-[#E4E7EC] bg-white p-6 dark:border-[#252A35] dark:bg-[#161920]">
          <div>
            <p className="font-display text-2xl font-medium">
              Estuviste presente {activeCount} {activeCount === 1 ? 'día' : 'días'} esta semana.
            </p>
            <p className="mt-1 text-base text-[#5A6270] dark:text-[#9CA3AF]">
              Todo avance pequeño cuenta. Esto es lo que tocaste en los últimos 7 días:
            </p>
          </div>

          {touchedThisWeek.length === 0 ? (
            <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
              Fue una semana tranquila. Está bien empezar de nuevo desde un solo paso de 5 minutos.
            </p>
          ) : (
            <ul className="divide-y divide-[#E4E7EC] dark:divide-[#252A35]">
              {touchedThisWeek.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium">{item.title}</p>
                    <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                      {item.area} · {item.status === 'dominado' ? 'Dominado' : `${item.progress}%`}
                    </p>
                  </div>
                  <Check className="h-5 w-5 shrink-0 text-[#1F7A6C] dark:text-[#4FB3A2]" />
                </li>
              ))}
            </ul>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[48px] rounded-xl bg-[#1F7A6C] px-6 text-sm font-semibold text-white dark:bg-[#4FB3A2] dark:text-[#0C1214]"
            >
              Siguiente: qué pausar
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5 rounded-2xl border border-[#E4E7EC] bg-white p-6 dark:border-[#252A35] dark:bg-[#161920]">
          <div>
            <p className="font-display text-2xl font-medium">¿Alguno necesita descansar?</p>
            <p className="mt-1 text-base text-[#5A6270] dark:text-[#9CA3AF]">
              Pausar algo no es rendirse: libera energía para lo que sí quieres mover esta semana.
            </p>
          </div>

          {activeItems.length === 0 ? (
            <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">No tienes proyectos activos ahora mismo.</p>
          ) : (
            <ul className="divide-y divide-[#E4E7EC] dark:divide-[#252A35]">
              {activeItems.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium">{item.title}</p>
                    <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                      {item.area} · {item.progress}%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPauseItem(item.id)}
                    className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
                  >
                    <Pause className="h-4 w-4" />
                    Pausar
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[48px] rounded-xl border border-[#D4D9E1] px-5 text-sm font-medium dark:border-[#2D3340]"
            >
              Atrás
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="min-h-[48px] rounded-xl bg-[#1F7A6C] px-6 text-sm font-semibold text-white dark:bg-[#4FB3A2] dark:text-[#0C1214]"
            >
              Siguiente: sala de espera
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="space-y-5 rounded-2xl border border-[#E4E7EC] bg-white p-6 dark:border-[#252A35] dark:bg-[#161920]">
          <div>
            <p className="font-display text-2xl font-medium">Decidir qué entra y qué se suelta</p>
            <p className="mt-1 text-base text-[#5A6270] dark:text-[#9CA3AF]">
              Ideas que ya cumplieron sus 7 días de espera.
            </p>
          </div>

          {waitingReady.length === 0 ? (
            <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
              Ninguna idea ha cumplido aún los 7 días.
              {waitingStill.length > 0 && ` (${waitingStill.length} siguen reposando en calma).`}
            </p>
          ) : (
            <ul className="divide-y divide-[#E4E7EC] dark:divide-[#252A35]">
              {waitingReady.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-base font-medium">{item.title}</p>
                    <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">{item.area}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRequestActivate(item)}
                      className="min-h-[44px] rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white dark:bg-[#4FB3A2] dark:text-[#0C1214]"
                    >
                      Activar
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4D9E1] px-3.5 text-sm text-[#5A6270] dark:border-[#2D3340] dark:text-[#9CA3AF]"
                    >
                      <Trash2 className="h-4 w-4" />
                      Soltar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {waitingStill.length > 0 && (
            <p className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">
              Reposando todavía:{' '}
              {waitingStill
                .map((i) => `${i.title} (${getWaitingDaysLeft(i, today)}d)`)
                .join(' · ')}
            </p>
          )}

          <div className="flex justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[48px] rounded-xl border border-[#D4D9E1] px-5 text-sm font-medium dark:border-[#2D3340]"
            >
              Atrás
            </button>
            <button
              type="button"
              onClick={onCompleteReview}
              className="min-h-[48px] rounded-xl bg-[#1F7A6C] px-6 text-sm font-semibold text-white dark:bg-[#4FB3A2] dark:text-[#0C1214]"
            >
              Cerrar revisión semanal
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
