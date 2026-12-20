import { Trash2 } from 'lucide-react';
import { type LearningItem } from '../types';
import {
  formatShortDateEs,
  getWaitingDaysLeft,
  isWaitingRoomReady,
} from '../utils/spacedRepetition';

interface EsperaViewProps {
  items: LearningItem[];
  today: string;
  onRequestActivate: (item: LearningItem) => void;
  onDelete: (itemId: string) => void;
  onOpenDetail: (item: LearningItem) => void;
}

export function EsperaView({
  items,
  today,
  onRequestActivate,
  onDelete,
  onOpenDetail,
}: EsperaViewProps) {
  const waitingItems = items
    .filter((i) => i.status === 'sala_espera')
    .sort((a, b) => getWaitingDaysLeft(a, today) - getWaitingDaysLeft(b, today));

  const ready = waitingItems.filter((i) => isWaitingRoomReady(i, today));
  const cooling = waitingItems.filter((i) => !isWaitingRoomReady(i, today));

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 pb-8">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight">Sala de espera</h1>
        <p className="mt-2 max-w-2xl text-base text-[#5A6270] dark:text-[#9CA3AF]">
          Cada idea nueva descansa 7 días aquí antes de poder activarse. Si pasado ese tiempo sigue llamándote, la empiezas con compromiso. Si ya no te interesa, la sueltas sin culpa.
        </p>
      </div>

      {waitingItems.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-10 text-center dark:border-[#252A35] dark:bg-[#161920]">
          <p className="font-display text-xl font-medium">La sala está despejada</p>
          <p className="mt-2 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
            Usa el botón + cuando surja una idea nueva por impulso y déjala reposar aquí.
          </p>
        </div>
      ) : (
        <>
          {ready.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#1F7A6C] dark:text-[#4FB3A2]">
                Listas para decidir ({ready.length})
              </h2>
              <div className="space-y-3">
                {ready.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-[#E4E7EC] bg-white p-5 dark:border-[#252A35] dark:bg-[#161920]"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        className="min-w-0 text-left"
                      >
                        <p className="text-xs text-[#5A6270] dark:text-[#9CA3AF]">
                          {item.area} · Guardada el {formatShortDateEs(item.createdAt)} · Espera cumplida
                        </p>
                        <h3 className="mt-1 font-display text-xl font-medium">{item.title}</h3>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRequestActivate(item)}
                          className="min-h-[44px] rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] whitespace-nowrap dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
                        >
                          Activar
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          aria-label={`Soltar ${item.title}`}
                          className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4D9E1] px-3.5 text-sm text-[#5A6270] transition-colors hover:text-[#B04444] whitespace-nowrap dark:border-[#2D3340] dark:text-[#9CA3AF] dark:hover:text-[#E08686]"
                        >
                          <Trash2 className="h-4 w-4" />
                          Soltar
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {cooling.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#5A6270] dark:text-[#9CA3AF]">
                Reposando sus 7 días ({cooling.length})
              </h2>
              <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white dark:divide-[#252A35] dark:border-[#252A35] dark:bg-[#161920]">
                {cooling.map((item) => {
                  const daysLeft = getWaitingDaysLeft(item, today);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        className="min-w-0 text-left"
                      >
                        <p className="text-xs text-[#9E661D] dark:text-[#DFAB66]">
                          <span className="font-mono tabular-nums">
                            {daysLeft === 1 ? 'Falta 1 día' : `Faltan ${daysLeft} días`}
                          </span>{' '}
                          · {item.area}
                        </p>
                        <h3 className="mt-1 text-lg font-medium">{item.title}</h3>
                        {item.notes && (
                          <p className="mt-1 truncate text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                            {item.notes}
                          </p>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        aria-label={`Soltar ${item.title}`}
                        className="flex min-h-[44px] w-fit items-center gap-1.5 rounded-xl px-3 text-sm text-[#5A6270] transition-colors hover:bg-black/5 hover:text-[#B04444] whitespace-nowrap dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-[#E08686]"
                      >
                        <Trash2 className="h-4 w-4" />
                        Ya no me llama
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
