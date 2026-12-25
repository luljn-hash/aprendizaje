import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ExternalLink,
  GripVertical,
  Plus,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import {
  type MediaEntry,
  type MediaKind,
  type MediaStatus,
} from '../types';
import {
  buildSafeHref,
  computeMediaStats,
  filterAndSortMedia,
  formatRatingText,
  getMediaStatusLabel,
  getRecallStage,
} from '../utils/mediaLibrary';

interface MediaMirrorViewProps {
  kind: MediaKind;
  entries: MediaEntry[];
  mediaOrder?: string[];
  unmirroredBooksCount?: number;
  onSyncFromInventory?: () => void;
  onOpenNew: () => void;
  onOpenDetail: (entry: MediaEntry) => void;
  onReorderMedia: (draggedId: string, targetId: string) => void;
  onMoveMedia: (visibleIds: string[], entryId: string, direction: -1 | 1) => void;
}

export function MediaMirrorView({
  kind,
  entries,
  mediaOrder = [],
  unmirroredBooksCount = 0,
  onSyncFromInventory,
  onOpenNew,
  onOpenDetail,
  onReorderMedia,
  onMoveMedia,
}: MediaMirrorViewProps) {
  const isBook = kind === 'libro';
  const [statusFilter, setStatusFilter] = useState<'todos' | MediaStatus>('todos');
  const [query, setQuery] = useState('');
  const [recallFilter, setRecallFilter] = useState<'todos' | 'bajo' | 'medio' | 'alto'>('todos');
  const [minRating, setMinRating] = useState(0);
  const [sortBy, setSortBy] = useState<'prioridad' | 'calificacion' | 'recuerdo' | 'titulo'>(
    'prioridad',
  );
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const stats = useMemo(() => computeMediaStats(entries, kind), [entries, kind]);

  const filtered = useMemo(
    () =>
      filterAndSortMedia(entries, kind, {
        status: statusFilter,
        query,
        recallFilter,
        minRating,
        sortBy,
        mediaOrder,
      }),
    [entries, kind, statusFilter, query, recallFilter, minRating, sortBy, mediaOrder],
  );

  const visibleIds = useMemo(() => filtered.map((e) => e.id), [filtered]);
  const canReorder = sortBy === 'prioridad' && filtered.length > 1;

  const tabs: ['todos' | MediaStatus, string][] = isBook
    ? [
        ['todos', `Todos (${stats.total})`],
        ['en_curso', `Leyendo (${stats.enCurso})`],
        ['por_ver', `Por leer (${stats.porVer})`],
        ['terminado', `Leídos (${stats.terminado})`],
        ['pausado', `Pausados (${stats.pausado})`],
      ]
    : [
        ['todos', `Todas (${stats.total})`],
        ['terminado', `Vistas (${stats.terminado})`],
        ['por_ver', `Por ver (${stats.porVer})`],
        ['en_curso', `Viendo (${stats.enCurso})`],
        ['pausado', `Pausadas (${stats.pausado})`],
      ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight">
            {isBook ? 'Libros' : 'Películas'}
          </h1>
          <p className="mt-1 text-base text-[#5A6270] dark:text-[#9CA3AF]">
            {isBook
              ? 'Tus escritos, resúmenes, frases guardadas y qué tanto recuerdas de cada lectura.'
              : 'Tus resúmenes ligados, qué tanto recuerdas y tu calificación personal.'}
          </p>
          <p className="mt-2 text-xs text-[#5A6270] dark:text-[#8E96A4]">
            <span className="font-mono tabular-nums">{stats.total}</span>{' '}
            {isBook ? (stats.total === 1 ? 'libro' : 'libros') : stats.total === 1 ? 'película' : 'películas'}
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">{stats.writingsCount}</span>{' '}
            {stats.writingsCount === 1 ? 'escrito' : 'escritos'}
            {isBook ? (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{stats.quotesCount}</span>{' '}
                {stats.quotesCount === 1 ? 'frase' : 'frases'}
              </>
            ) : (
              stats.avgRating !== null && (
                <>
                  <span aria-hidden="true"> · </span>
                  Promedio <span className="font-mono tabular-nums">{stats.avgRating.toFixed(1)}/5</span>
                </>
              )
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isBook && onSyncFromInventory && (
            <button
              type="button"
              onClick={onSyncFromInventory}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4D9E1] bg-white px-3.5 text-sm font-medium transition-colors hover:bg-black/5 whitespace-nowrap shrink-0 dark:border-[#2D3340] dark:bg-[#161920] dark:hover:bg-white/5"
            >
              <RefreshCw className="h-4 w-4" />
              {unmirroredBooksCount > 0
                ? `Traer de Inventario (${unmirroredBooksCount})`
                : 'Reflejar Inventario'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNew}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] whitespace-nowrap shrink-0 dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
          >
            <Plus className="h-4 w-4" />
            {isBook ? 'Nuevo libro' : 'Nueva película'}
          </button>
        </div>
      </div>

      {/* Segmented status tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-[#E4E7EC] bg-[#ECEEF1] p-1 dark:border-[#252A35] dark:bg-[#161920]">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={`min-h-[40px] flex-1 rounded-lg px-3 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              statusFilter === key
                ? 'bg-white text-[#181B22] shadow-xs dark:bg-[#242934] dark:text-[#F1F3F5]'
                : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Search and filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={`relative ${isBook ? 'lg:col-span-2' : 'lg:col-span-1'}`}>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            aria-label={isBook ? 'Buscar en libros' : 'Buscar en películas'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isBook
                ? 'Buscar título, autor o frase...'
                : 'Buscar título, director...'
            }
            className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-white pr-3 pl-10 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
          />
        </div>

        <select
          aria-label="Filtrar por qué tanto recuerdas"
          value={recallFilter}
          onChange={(e) =>
            setRecallFilter(e.target.value as 'todos' | 'bajo' | 'medio' | 'alto')
          }
          className="min-h-[44px] rounded-xl border border-[#D4D9E1] bg-white px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
        >
          <option value="todos">Todo nivel de recuerdo</option>
          <option value="bajo">Recuerdo poco (0–1)</option>
          <option value="medio">Recuerdo parcial (2)</option>
          <option value="alto">Recuerdo claro (3–4)</option>
        </select>

        {!isBook && (
          <select
            aria-label="Filtrar por calificación mínima"
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            className="min-h-[44px] rounded-xl border border-[#D4D9E1] bg-white px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
          >
            <option value={0}>Todas las calificaciones</option>
            <option value={5}>Solo 5/5</option>
            <option value={4}>4/5 o más</option>
            <option value={3}>3/5 o más</option>
          </select>
        )}

        <select
          aria-label="Ordenar lista"
          value={sortBy}
          onChange={(e) =>
            setSortBy(
              e.target.value as 'prioridad' | 'calificacion' | 'recuerdo' | 'titulo',
            )
          }
          className="min-h-[44px] rounded-xl border border-[#D4D9E1] bg-white px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
        >
          <option value="prioridad">Orden: Mi prioridad</option>
          <option value="calificacion">Orden: Mayor calificación</option>
          <option value="recuerdo">Orden: Menos recuerdo primero</option>
          <option value="titulo">Orden: Alfabético</option>
        </select>
      </div>

      {canReorder && (
        <p className="text-xs text-[#5A6270] dark:text-[#8E96A4]">
          Arrastra desde el ícono de puntos (o usa las flechas) para ordenar tu lista.
        </p>
      )}

      {/* Results list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-10 text-center dark:border-[#252A35] dark:bg-[#161920]">
          <p className="text-base text-[#5A6270] dark:text-[#9CA3AF]">
            {entries.some((e) => e.kind === kind)
              ? 'No hay registros con estos filtros.'
              : isBook
                ? 'Aún no tienes libros aquí. Agrega uno o tráelos desde Inventario.'
                : 'Aún no tienes películas aquí. Agrega la primera para guardar tus notas y calificación.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white dark:divide-[#252A35] dark:border-[#252A35] dark:bg-[#161920]">
          {filtered.map((entry, idx) => {
            const recall = getRecallStage(entry.recallLevel);
            const isDragging = draggedId === entry.id;
            const isDragOver = dragOverId === entry.id && draggedId !== entry.id;

            const metaParts: string[] = [];
            metaParts.push(getMediaStatusLabel(entry.status, kind));
            if (entry.creator) metaParts.push(entry.creator);
            if (entry.year) metaParts.push(entry.year);
            if (isBook && entry.totalPages) {
              metaParts.push(`pág. ${entry.currentPage || 0}/${entry.totalPages}`);
            } else if (!isBook && entry.durationMin) {
              metaParts.push(`${entry.durationMin} min`);
            }
            if (entry.writings.length > 0) {
              metaParts.push(
                entry.writings.length === 1
                  ? '1 escrito'
                  : `${entry.writings.length} escritos`,
              );
            }
            if (entry.quotes.length > 0) {
              metaParts.push(
                entry.quotes.length === 1
                  ? '1 frase'
                  : `${entry.quotes.length} frases`,
              );
            }

            return (
              <div
                key={entry.id}
                draggable={canReorder}
                onDragStart={(e) => {
                  if (!canReorder) return;
                  setDraggedId(entry.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', entry.id);
                }}
                onDragOver={(e) => {
                  if (!canReorder || !draggedId || draggedId === entry.id) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverId !== entry.id) setDragOverId(entry.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === entry.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  if (!canReorder) return;
                  e.preventDefault();
                  const sourceId = draggedId || e.dataTransfer.getData('text/plain');
                  if (sourceId && sourceId !== entry.id) {
                    onReorderMedia(sourceId, entry.id);
                  }
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`relative flex flex-col gap-3 p-4 transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                  isDragging
                    ? 'opacity-45 bg-[#1F7A6C]/5 dark:bg-[#4FB3A2]/5'
                    : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                } ${
                  isDragOver
                    ? 'ring-2 ring-inset ring-[#1F7A6C]/60 dark:ring-[#4FB3A2]/60'
                    : ''
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  {canReorder && (
                    <span
                      aria-hidden="true"
                      title="Arrastrar para reordenar"
                      className="flex h-8 w-5 shrink-0 cursor-grab items-center justify-center text-[#8E96A4] active:cursor-grabbing dark:text-[#6B7280]"
                    >
                      <GripVertical className="h-4 w-4" />
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenDetail(entry)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-base font-medium leading-snug">
                      {entry.title}
                    </p>
                    <p className="mt-0.5 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                      {metaParts.join(' · ')}
                    </p>
                    {isBook && entry.quotes.length > 0 && (
                      <p className="mt-1 line-clamp-1 text-xs italic text-[#5A6270] dark:text-[#8E96A4]">
                        «{entry.quotes[0].text}»
                      </p>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  {(() => {
                    const href = buildSafeHref(entry.link);
                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Abrir enlace de ${entry.title}`}
                        title="Abrir enlace"
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#1F7A6C] transition-colors hover:bg-[#1F7A6C]/10 dark:text-[#4FB3A2] dark:hover:bg-[#4FB3A2]/10"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : null;
                  })()}

                  <div className="flex items-center gap-4 text-sm">
                    {(!isBook || (entry.rating && entry.rating > 0)) && (
                      <span
                        className={`inline-flex items-center gap-1 whitespace-nowrap font-mono tabular-nums sm:min-w-[54px] sm:justify-end ${
                          entry.rating && entry.rating > 0
                            ? 'text-[#181B22] dark:text-[#F1F3F5]'
                            : 'text-[#6B7280] dark:text-[#8E96A4]'
                        }`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 shrink-0 ${
                            entry.rating && entry.rating > 0
                              ? 'fill-[#DFAB66] text-[#DFAB66]'
                              : 'text-[#6B7280] dark:text-[#6B7280]'
                          }`}
                        />
                        {entry.rating && entry.rating > 0
                          ? formatRatingText(entry.rating)
                          : '—'}
                      </span>
                    )}
                    <span className="whitespace-nowrap text-xs text-[#5A6270] sm:min-w-[126px] sm:text-right dark:text-[#9CA3AF]">
                      Recuerdo: {recall.label}
                    </span>
                  </div>

                  {canReorder && (
                    <div className="flex items-center">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveMedia(visibleIds, entry.id, -1)}
                        aria-label={`Subir prioridad de ${entry.title}`}
                        className="flex min-h-[36px] min-w-[32px] items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-black/5 hover:text-[#181B22] disabled:opacity-25 dark:text-[#8E96A4] dark:hover:bg-white/5 dark:hover:text-white"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === filtered.length - 1}
                        onClick={() => onMoveMedia(visibleIds, entry.id, 1)}
                        aria-label={`Bajar prioridad de ${entry.title}`}
                        className="flex min-h-[36px] min-w-[32px] items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-black/5 hover:text-[#181B22] disabled:opacity-25 dark:text-[#8E96A4] dark:hover:bg-white/5 dark:hover:text-white"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenDetail(entry)}
                    aria-label={`Ver detalles de ${entry.title}`}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-black/5 hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
