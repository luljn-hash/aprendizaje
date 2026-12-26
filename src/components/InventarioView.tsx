import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  CloudUpload,
  Download,
  ExternalLink,
  GripVertical,
  Search,
  Upload,
} from 'lucide-react';
import {
  ITEM_STATUSES,
  type ItemStatus,
  type LearningItem,
} from '../types';
import { formatShortDateEs, getWaitingDaysLeft } from '../utils/spacedRepetition';
import { getTypeLabel, matchesCategoryFilter, type TypeOption } from '../utils/categories';
import { getEffectiveLearningMode, getProgressStage } from '../utils/progressStages';
import { sortItemsByPriority } from '../utils/priority';
import { buildSafeHref } from '../utils/mediaLibrary';

interface InventarioViewProps {
  items: LearningItem[];
  itemOrder?: string[];
  availableAreas?: string[];
  typeOptions: TypeOption[];
  customTypes?: string[];
  areaFilter: string;
  subcategoryFilter: string;
  onAreaFilterChange: (area: string) => void;
  today: string;
  showSyncButton?: boolean;
  isSyncing?: boolean;
  onPushToSheets?: () => void;
  onPullFromSheets?: () => void;
  onOpenDetail: (item: LearningItem) => void;
  onOpenBulkImport: () => void;
  onRequestActivate: (item: LearningItem) => void;
  onReorderItems: (draggedId: string, targetId: string) => void;
  onMoveItem: (visibleIds: string[], itemId: string, direction: -1 | 1) => void;
}

type ShelfFilter = 'todo' | 'estanteria' | 'activos' | 'aprendidos';

const STATUS_LABEL: Record<ItemStatus, string> = {
  sala_espera: 'Sala de espera',
  activo: 'Activo',
  pausado: 'Pausado',
  terminado: 'En repaso',
  dominado: 'Dominado',
};

export function InventarioView({
  items,
  itemOrder = [],
  availableAreas = [],
  typeOptions,
  customTypes = [],
  areaFilter,
  subcategoryFilter,
  onAreaFilterChange,
  today,
  showSyncButton,
  isSyncing,
  onPushToSheets,
  onPullFromSheets,
  onOpenDetail,
  onOpenBulkImport,
  onRequestActivate,
  onReorderItems,
  onMoveItem,
}: InventarioViewProps) {
  const [shelf, setShelf] = useState<ShelfFilter>('todo');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('todos');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const areas = useMemo(() => {
    return Array.from(new Set([...availableAreas, ...items.map((i) => i.area)])).sort((a, b) =>
      a.localeCompare(b, 'es'),
    );
  }, [availableAreas, items]);

  const counts = useMemo(() => {
    return {
      todo: items.length,
      activos: items.filter((i) => i.status === 'activo').length,
      estanteria: items.filter((i) => i.status === 'pausado').length,
      aprendidos: items.filter((i) => i.status === 'terminado' || i.status === 'dominado').length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matching = items.filter((item) => {
      if (shelf === 'activos' && item.status !== 'activo') return false;
      if (shelf === 'estanteria' && item.status !== 'pausado') return false;
      if (shelf === 'aprendidos' && item.status !== 'terminado' && item.status !== 'dominado') {
        return false;
      }
      if (shelf === 'todo' && statusFilter !== 'todos' && item.status !== statusFilter) {
        return false;
      }
      if (!matchesCategoryFilter(item, areaFilter, subcategoryFilter, customTypes)) return false;
      if (typeFilter !== 'todos' && item.type !== typeFilter) return false;
      if (q) {
        const typeLabel = getTypeLabel(item.type, customTypes);
        const hay = `${item.title} ${item.area} ${item.subcategory || ''} ${typeLabel} ${item.link || ''} ${item.notes} ${item.nextStep}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return sortItemsByPriority(matching, itemOrder);
  }, [items, itemOrder, shelf, statusFilter, areaFilter, subcategoryFilter, typeFilter, query, customTypes]);

  const visibleIds = useMemo(() => filtered.map((i) => i.id), [filtered]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight">Inventario</h1>
          <p className="mt-1 text-base text-[#5A6270] dark:text-[#9CA3AF]">
            Todo lo que empezaste, pausaste y aprendiste en un solo lugar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {showSyncButton && onPushToSheets && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onPushToSheets}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1F7A6C] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#196358] disabled:opacity-60 whitespace-nowrap shrink-0 dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
            >
              <CloudUpload className="h-4 w-4" />
              {isSyncing ? 'Enviando...' : 'Subir a Sheets'}
            </button>
          )}
          {showSyncButton && onPullFromSheets && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onPullFromSheets}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4D9E1] bg-white px-3.5 text-sm font-medium transition-colors hover:bg-black/5 disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-[#2D3340] dark:bg-[#161920] dark:hover:bg-white/5"
            >
              <Download className="h-4 w-4" />
              Recargar de Sheets
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBulkImport}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4D9E1] bg-white px-3.5 text-sm font-medium transition-colors hover:bg-black/5 whitespace-nowrap shrink-0 dark:border-[#2D3340] dark:bg-[#161920] dark:hover:bg-white/5"
          >
            <Upload className="h-4 w-4" />
            Importar lista
          </button>
        </div>
      </div>

      {/* Segmented tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-[#E4E7EC] bg-[#ECEEF1] p-1 dark:border-[#252A35] dark:bg-[#161920]">
        {(
          [
            ['todo', `Todo (${counts.todo})`],
            ['activos', `Activos (${counts.activos})`],
            ['estanteria', `Estantería (${counts.estanteria})`],
            ['aprendidos', `Aprendidos (${counts.aprendidos})`],
          ] as [ShelfFilter, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setShelf(key);
              if (key !== 'todo') setStatusFilter('todos');
            }}
            className={`min-h-[40px] flex-1 rounded-lg px-3 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              shelf === key
                ? 'bg-white text-[#181B22] shadow-xs dark:bg-[#242934] dark:text-[#F1F3F5]'
                : 'text-[#5A6270] hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {shelf === 'estanteria' && (
        <p className="text-sm text-[#5A6270] dark:text-[#9CA3AF]">
          Tu estantería guarda en calma los libros y proyectos pausados. No te reclaman nada; retómalos cuando haya espacio.
        </p>
      )}

      {/* Search and filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            aria-label="Buscar en inventario"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar título o nota..."
            className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-white pr-3 pl-10 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
          />
        </div>

        <select
          aria-label="Filtrar por área"
          value={areaFilter}
          onChange={(e) => onAreaFilterChange(e.target.value)}
          className="min-h-[44px] rounded-xl border border-[#D4D9E1] bg-white px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
        >
          <option value="todas">Todas las áreas</option>
          {areas.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por tipo"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-[#D4D9E1] bg-white px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
        >
          <option value="todos">Todos los tipos</option>
          {typeOptions.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        {shelf === 'todo' && (
          <select
            aria-label="Filtrar por estado"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#D4D9E1] bg-white px-3 text-sm outline-none focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#161920] dark:focus:border-[#4FB3A2]"
          >
            <option value="todos">Todos los estados</option>
            {ITEM_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {filtered.length > 1 && (
        <p className="text-xs text-[#5A6270] dark:text-[#8E96A4]">
          Arrastra desde el ícono de puntos (o usa las flechas) para ordenar tu prioridad de aprendizaje.
        </p>
      )}

      {/* Results list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-10 text-center dark:border-[#252A35] dark:bg-[#161920]">
          <p className="text-base text-[#5A6270] dark:text-[#9CA3AF]">
            No hay elementos con estos filtros.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white dark:divide-[#252A35] dark:border-[#252A35] dark:bg-[#161920]">
          {filtered.map((item, idx) => {
            const waitLeft = item.status === 'sala_espera' ? getWaitingDaysLeft(item, today) : 0;
            const mode = getEffectiveLearningMode(item);
            const progressText =
              item.type === 'libro' && item.totalPages
                ? `pág. ${item.currentPage || 0}/${item.totalPages}`
                : item.status === 'terminado' && item.nextReviewDate
                  ? `Repaso ${formatShortDateEs(item.nextReviewDate)}`
                  : item.status === 'sala_espera'
                    ? waitLeft > 0
                      ? `Faltan ${waitLeft} d`
                      : 'Lista para decidir'
                    : getProgressStage(item.progress, mode).label;
            const isDragging = draggedId === item.id;
            const isDragOver = dragOverId === item.id && draggedId !== item.id;

            return (
              <div
                key={item.id}
                draggable={filtered.length > 1}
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
                  {filtered.length > 1 && (
                    <span
                      aria-hidden="true"
                      title="Arrastrar para reordenar prioridad"
                      className="flex h-8 w-5 shrink-0 cursor-grab items-center justify-center text-[#8E96A4] active:cursor-grabbing dark:text-[#6B7280]"
                    >
                      <GripVertical className="h-4 w-4" />
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenDetail(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-base font-medium leading-snug">{item.title}</p>
                    <p className="mt-0.5 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
                      {STATUS_LABEL[item.status]} · {item.area}
                      {item.subcategory ? ` · ${item.subcategory}` : ` · ${getTypeLabel(item.type, customTypes)}`} · Nivel{' '}
                      <span className="font-mono tabular-nums">{item.difficulty}/5</span>
                    </p>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 sm:justify-end">
                  {(() => {
                    const href = buildSafeHref(item.link);
                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Abrir enlace de ${item.title}`}
                        title="Abrir enlace"
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#1F7A6C] transition-colors hover:bg-[#1F7A6C]/10 dark:text-[#4FB3A2] dark:hover:bg-[#4FB3A2]/10"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : null;
                  })()}

                  <span
                    className={`text-sm text-[#5A6270] dark:text-[#9CA3AF] ${
                      item.type === 'libro' && item.totalPages
                        ? 'font-mono tabular-nums'
                        : 'whitespace-nowrap'
                    }`}
                  >
                    {progressText}
                  </span>

                  {filtered.length > 1 && (
                    <div className="flex items-center">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveItem(visibleIds, item.id, -1)}
                        aria-label={`Subir prioridad de ${item.title}`}
                        className="flex min-h-[36px] min-w-[32px] items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-black/5 hover:text-[#181B22] disabled:opacity-25 dark:text-[#8E96A4] dark:hover:bg-white/5 dark:hover:text-white"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === filtered.length - 1}
                        onClick={() => onMoveItem(visibleIds, item.id, 1)}
                        aria-label={`Bajar prioridad de ${item.title}`}
                        className="flex min-h-[36px] min-w-[32px] items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-black/5 hover:text-[#181B22] disabled:opacity-25 dark:text-[#8E96A4] dark:hover:bg-white/5 dark:hover:text-white"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {item.status === 'pausado' && (
                    <button
                      type="button"
                      onClick={() => onRequestActivate(item)}
                      className="min-h-[40px] rounded-xl border border-[#D4D9E1] px-3.5 text-sm font-medium transition-colors hover:bg-black/5 whitespace-nowrap dark:border-[#2D3340] dark:hover:bg-white/5"
                    >
                      Activar
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenDetail(item)}
                    aria-label={`Ver detalles de ${item.title}`}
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
