import React, { useState } from 'react';
import { Pause, X } from 'lucide-react';
import { type LearningItem } from '../types';
import { addDays, formatLocalDate } from '../utils/spacedRepetition';

interface CommitmentModalProps {
  item: LearningItem;
  activeItems: LearningItem[];
  activeLimit: number;
  onClose: () => void;
  onPauseActiveItem: (itemId: string) => void;
  onCommit: (payload: {
    why: string;
    doneDefinition: string;
    targetDate: string;
    nextStep: string;
  }) => void;
}

export function CommitmentModal({
  item,
  activeItems,
  activeLimit,
  onClose,
  onPauseActiveItem,
  onCommit,
}: CommitmentModalProps) {
  const today = formatLocalDate();
  const [why, setWhy] = useState(item.why || '');
  const [doneDefinition, setDoneDefinition] = useState(item.doneDefinition || '');
  const [targetDate, setTargetDate] = useState(item.targetDate || addDays(today, 14));
  const [nextStep, setNextStep] = useState(item.nextStep || '');
  const [error, setError] = useState('');

  const atLimit = activeItems.length >= activeLimit;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!why.trim() || !doneDefinition.trim() || !targetDate || !nextStep.trim()) {
      setError('Responde las 4 preguntas breves para activar con intención.');
      return;
    }
    onCommit({
      why: why.trim(),
      doneDefinition: doneDefinition.trim(),
      targetDate,
      nextStep: nextStep.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="commitment-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-settle max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#E4E7EC] bg-white p-6 text-[#181B22] shadow-2xl sm:rounded-3xl dark:border-[#252A35] dark:bg-[#161920] dark:text-[#F1F3F5]">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#9E661D] dark:text-[#DFAB66]">
              {atLimit ? 'Límite de proyectos activos' : 'Compromiso breve antes de empezar'}
            </p>
            <h2 id="commitment-title" className="mt-1 font-display text-2xl font-medium tracking-tight">
              {item.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar compromiso"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#5A6270] transition-colors hover:bg-black/5 hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {atLimit ? (
          <div className="space-y-4">
            <p className="text-base leading-relaxed text-[#3C4350] dark:text-[#C8CFD8]">
              Ya tienes{' '}
              <span className="font-mono font-medium tabular-nums text-[#181B22] dark:text-white">
                {activeItems.length} de {activeLimit}
              </span>{' '}
              proyectos activos. Para cuidar tu atención, pausa uno antes de abrir espacio para este. No se pierde: se queda en tu estantería.
            </p>

            <div className="divide-y divide-[#E4E7EC] rounded-2xl border border-[#E4E7EC] dark:divide-[#252A35] dark:border-[#252A35]">
              {activeItems.map((active) => (
                <div key={active.id} className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium">{active.title}</p>
                    <p className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">
                      {active.area} · {active.progress}%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPauseActiveItem(active.id)}
                    className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#D4D9E1] px-3.5 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
                  >
                    <Pause className="h-4 w-4" />
                    Pausar
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] w-full rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
            >
              Mejor dejarlo esperando
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
              Espacio activo: <span className="font-mono tabular-nums">{activeItems.length}/{activeLimit}</span>. Cuatro preguntas cortas para empezar con claridad.
            </p>

            <div>
              <label htmlFor="commit-why" className="mb-1.5 block text-sm font-medium">
                1. ¿Por qué lo quiero?
              </label>
              <input
                id="commit-why"
                type="text"
                value={why}
                onChange={(e) => {
                  setWhy(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ej. Disfrutar la musicalidad del portugués"
                className="min-h-[48px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-4 text-base outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
            </div>

            <div>
              <label htmlFor="commit-done" className="mb-1.5 block text-sm font-medium">
                2. ¿Cómo sabré que lo terminé?
              </label>
              <input
                id="commit-done"
                type="text"
                value={doneDefinition}
                onChange={(e) => {
                  setDoneDefinition(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ej. Recitarlo completo de memoria sin ver"
                className="min-h-[48px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-4 text-base outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
            </div>

            <div>
              <label htmlFor="commit-date" className="mb-1.5 block text-sm font-medium">
                3. ¿Fecha objetivo?
              </label>
              <input
                id="commit-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-4 font-mono text-base tabular-nums outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
            </div>

            <div>
              <label htmlFor="commit-step" className="mb-1.5 block text-sm font-medium">
                4. ¿Cuál es el primer paso de 5 minutos?
              </label>
              <input
                id="commit-step"
                type="text"
                value={nextStep}
                onChange={(e) => {
                  setNextStep(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ej. Leer la primera estrofa 3 veces en voz alta"
                className="min-h-[48px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-4 text-base outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              />
            </div>

            {error && <p className="text-sm text-[#B04444] dark:text-[#E08686]">{error}</p>}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] flex-1 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:hover:bg-white/5"
              >
                Ahora no
              </button>
              <button
                type="submit"
                className="min-h-[48px] flex-1 rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
              >
                Me comprometo y activar
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
