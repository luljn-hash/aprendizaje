import {
  type LearningItem,
  type LibraryQuote,
  type LinkedWriting,
  type MediaEntry,
  type MediaKind,
  type MediaStatus,
  type RecallLevel,
} from '../types';
import { generateId } from './spacedRepetition';

export interface RecallStage {
  level: RecallLevel;
  label: string;
  description: string;
}

export const RECALL_STAGES: readonly RecallStage[] = [
  {
    level: 0,
    label: 'Casi nada',
    description: 'Solo recuerdo el título o una impresión muy vaga.',
  },
  {
    level: 1,
    label: 'Vago',
    description: 'Recuerdo alguna escena, frase o sensación suelta.',
  },
  {
    level: 2,
    label: 'Parcial',
    description: 'Recuerdo la trama o las ideas principales.',
  },
  {
    level: 3,
    label: 'Bastante',
    description: 'Puedo contar detalles, temas y por qué me marcó.',
  },
  {
    level: 4,
    label: 'Muy claro',
    description: 'Lo tengo presente y lo conecto con otras ideas o escritos.',
  },
];

export function getRecallStage(level: number | undefined): RecallStage {
  const idx = Math.max(0, Math.min(4, Math.round(Number(level) || 0)));
  return RECALL_STAGES[idx];
}

export function getMediaStatusLabel(status: MediaStatus, kind: MediaKind): string {
  if (kind === 'libro') {
    switch (status) {
      case 'por_ver':
        return 'Por leer';
      case 'en_curso':
        return 'Leyendo';
      case 'terminado':
        return 'Leído';
      case 'pausado':
        return 'Pausado';
    }
  }
  switch (status) {
    case 'por_ver':
      return 'Por ver';
    case 'en_curso':
      return 'Viendo';
    case 'terminado':
      return 'Vista';
    case 'pausado':
      return 'Pausada';
  }
}

export function getMediaStatusOptions(kind: MediaKind): { value: MediaStatus; label: string }[] {
  const order: MediaStatus[] = ['por_ver', 'en_curso', 'terminado', 'pausado'];
  return order.map((value) => ({ value, label: getMediaStatusLabel(value, kind) }));
}

export function mapLearningStatusToMediaStatus(status: LearningItem['status']): MediaStatus {
  switch (status) {
    case 'activo':
      return 'en_curso';
    case 'terminado':
    case 'dominado':
      return 'terminado';
    case 'pausado':
      return 'pausado';
    case 'sala_espera':
    default:
      return 'por_ver';
  }
}

export function splitTitleAndCreator(rawTitle: string): { title: string; creator: string } {
  const separators = [' — ', ' - '];
  for (const sep of separators) {
    const idx = rawTitle.indexOf(sep);
    if (idx > 0 && idx < rawTitle.length - sep.length) {
      return {
        title: rawTitle.slice(0, idx).trim(),
        creator: rawTitle.slice(idx + sep.length).trim(),
      };
    }
  }
  return { title: rawTitle.trim(), creator: '' };
}

export function getUnmirroredInventoryBooks(
  items: LearningItem[],
  mediaEntries: MediaEntry[],
): LearningItem[] {
  const linkedIds = new Set(
    mediaEntries.filter((e) => e.kind === 'libro' && e.sourceItemId).map((e) => e.sourceItemId!),
  );
  const existingTitles = new Set(
    mediaEntries
      .filter((e) => e.kind === 'libro')
      .map((e) => e.title.trim().toLowerCase()),
  );
  return items.filter((item) => {
    if (item.type !== 'libro') return false;
    if (linkedIds.has(item.id)) return false;
    const { title } = splitTitleAndCreator(item.title);
    if (existingTitles.has(title.toLowerCase())) return false;
    return true;
  });
}

export function syncBooksFromInventory(
  items: LearningItem[],
  mediaEntries: MediaEntry[],
  today: string,
): { entries: MediaEntry[]; addedCount: number; updatedCount: number } {
  const next = mediaEntries.map((e) => ({ ...e }));
  let addedCount = 0;
  let updatedCount = 0;

  for (const item of items) {
    if (item.type !== 'libro') continue;
    const { title, creator } = splitTitleAndCreator(item.title);
    const existingIdx = next.findIndex(
      (e) =>
        e.kind === 'libro' &&
        (e.sourceItemId === item.id || e.title.trim().toLowerCase() === title.toLowerCase()),
    );

    if (existingIdx >= 0) {
      const existing = next[existingIdx];
      const nextStatus = mapLearningStatusToMediaStatus(item.status);
      const nextCur = item.currentPage ?? existing.currentPage;
      const nextTot = item.totalPages ?? existing.totalPages;
      const nextLink = existing.link || item.link;
      const changed =
        existing.sourceItemId !== item.id ||
        existing.currentPage !== nextCur ||
        existing.totalPages !== nextTot ||
        existing.link !== nextLink ||
        (!existing.creator && Boolean(creator));
      if (changed) {
        next[existingIdx] = {
          ...existing,
          sourceItemId: item.id,
          creator: existing.creator || creator,
          currentPage: nextCur,
          totalPages: nextTot,
          link: nextLink,
          status: existing.status === 'terminado' ? 'terminado' : nextStatus,
        };
        updatedCount += 1;
      }
      continue;
    }

    const tags = item.subcategory ? [item.subcategory] : [];
    const entry: MediaEntry = {
      id: generateId('libro'),
      kind: 'libro',
      title,
      creator,
      status: mapLearningStatusToMediaStatus(item.status),
      recallLevel: item.status === 'dominado' ? 4 : item.status === 'terminado' ? 3 : 1,
      currentPage: item.currentPage,
      totalPages: item.totalPages,
      summary: item.notes || '',
      link: item.link,
      notes: '',
      writings: [],
      quotes: [],
      tags,
      createdAt: item.createdAt || today,
      finishedAt: item.completedAt,
      sourceItemId: item.id,
    };
    next.unshift(entry);
    addedCount += 1;
  }

  return { entries: next, addedCount, updatedCount };
}

export function buildSafeHref(raw: string | undefined): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return null;
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sortMediaByPriority(entries: MediaEntry[], order: string[] = []): MediaEntry[] {
  if (order.length === 0) {
    return [...entries].sort((a, b) => a.title.localeCompare(b.title, 'es'));
  }
  const rank = new Map<string, number>();
  order.forEach((id, idx) => {
    if (!rank.has(id)) rank.set(id, idx);
  });
  return [...entries].sort((a, b) => {
    const ra = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
    const rb = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    return a.title.localeCompare(b.title, 'es');
  });
}

export interface MediaFilterOptions {
  status: 'todos' | MediaStatus;
  query: string;
  recallFilter: 'todos' | 'bajo' | 'medio' | 'alto';
  minRating: number; // 0 = all
  sortBy: 'prioridad' | 'calificacion' | 'recuerdo' | 'titulo';
  mediaOrder?: string[];
}

export function filterAndSortMedia(
  entries: MediaEntry[],
  kind: MediaKind,
  opts: MediaFilterOptions,
): MediaEntry[] {
  const q = opts.query.trim().toLowerCase();
  const filtered = entries.filter((entry) => {
    if (entry.kind !== kind) return false;
    if (opts.status !== 'todos' && entry.status !== opts.status) return false;
    if (opts.recallFilter === 'bajo' && entry.recallLevel > 1) return false;
    if (opts.recallFilter === 'medio' && entry.recallLevel !== 2) return false;
    if (opts.recallFilter === 'alto' && entry.recallLevel < 3) return false;
    if (opts.minRating > 0 && (entry.rating || 0) < opts.minRating) return false;
    if (q) {
      const hay = [
        entry.title,
        entry.creator,
        entry.year || '',
        entry.summary,
        entry.link || '',
        entry.notes || '',
        ...entry.tags,
        ...entry.quotes.map((qt) => `${qt.text} ${qt.note || ''}`),
        ...entry.writings.map((w) => `${w.title} ${w.summary || ''} ${w.url || ''}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (opts.sortBy === 'calificacion') {
    return [...filtered].sort((a, b) => {
      const diff = (b.rating || 0) - (a.rating || 0);
      return diff !== 0 ? diff : a.title.localeCompare(b.title, 'es');
    });
  }
  if (opts.sortBy === 'recuerdo') {
    return [...filtered].sort((a, b) => {
      const diff = a.recallLevel - b.recallLevel;
      return diff !== 0 ? diff : a.title.localeCompare(b.title, 'es');
    });
  }
  if (opts.sortBy === 'titulo') {
    return [...filtered].sort((a, b) => a.title.localeCompare(b.title, 'es'));
  }
  return sortMediaByPriority(filtered, opts.mediaOrder);
}

export interface MediaStats {
  total: number;
  porVer: number;
  enCurso: number;
  terminado: number;
  pausado: number;
  quotesCount: number;
  writingsCount: number;
  avgRating: number | null;
  avgRecall: number | null;
}

export function computeMediaStats(entries: MediaEntry[], kind: MediaKind): MediaStats {
  const list = entries.filter((e) => e.kind === kind);
  const rated = list.filter((e) => typeof e.rating === 'number' && e.rating > 0);
  const avgRating =
    rated.length > 0
      ? Math.round((rated.reduce((sum, e) => sum + (e.rating || 0), 0) / rated.length) * 10) / 10
      : null;
  const avgRecall =
    list.length > 0
      ? Math.round((list.reduce((sum, e) => sum + e.recallLevel, 0) / list.length) * 10) / 10
      : null;

  return {
    total: list.length,
    porVer: list.filter((e) => e.status === 'por_ver').length,
    enCurso: list.filter((e) => e.status === 'en_curso').length,
    terminado: list.filter((e) => e.status === 'terminado').length,
    pausado: list.filter((e) => e.status === 'pausado').length,
    quotesCount: list.reduce((sum, e) => sum + e.quotes.length, 0),
    writingsCount: list.reduce((sum, e) => sum + e.writings.length, 0),
    avgRating,
    avgRecall,
  };
}

export function formatRatingText(rating?: number): string {
  if (!rating || rating <= 0) return 'Sin calificar';
  return Number.isInteger(rating) ? `${rating}/5` : `${rating.toFixed(1)}/5`;
}

export function parseTagsList(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,;]+/)) {
    const cleaned = part.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

// --- Google Sheets Ajustes chunked serialization (respects 50k cell limit) ---

const MEDIA_CHUNK_SIZE = 38000;
const MEDIA_KEY_PREFIX = 'biblioteca_media';

export function serializeMediaForAjustes(
  entries: MediaEntry[],
): { clave: string; valor: string }[] {
  const json = JSON.stringify(entries);
  if (json.length <= MEDIA_CHUNK_SIZE) {
    return [{ clave: MEDIA_KEY_PREFIX, valor: json }];
  }
  const chunks: { clave: string; valor: string }[] = [];
  const totalChunks = Math.ceil(json.length / MEDIA_CHUNK_SIZE);
  chunks.push({ clave: `${MEDIA_KEY_PREFIX}_chunks`, valor: String(totalChunks) });
  for (let i = 0; i < totalChunks; i++) {
    chunks.push({
      clave: `${MEDIA_KEY_PREFIX}_${i}`,
      valor: json.slice(i * MEDIA_CHUNK_SIZE, (i + 1) * MEDIA_CHUNK_SIZE),
    });
  }
  return chunks;
}

function sanitizeWriting(raw: unknown, fallbackDate: string): LinkedWriting | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const title = String(obj.title ?? '').trim();
  if (!title) return null;
  return {
    id: String(obj.id ?? '').trim() || generateId('esc'),
    title,
    url: String(obj.url ?? '').trim() || undefined,
    summary: String(obj.summary ?? '').trim() || undefined,
    createdAt: String(obj.createdAt ?? '').trim() || fallbackDate,
  };
}

function sanitizeQuote(raw: unknown, fallbackDate: string): LibraryQuote | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const text = String(obj.text ?? '').trim();
  if (!text) return null;
  return {
    id: String(obj.id ?? '').trim() || generateId('cita'),
    text,
    page: String(obj.page ?? '').trim() || undefined,
    note: String(obj.note ?? '').trim() || undefined,
    createdAt: String(obj.createdAt ?? '').trim() || fallbackDate,
  };
}

export function sanitizeMediaEntry(raw: unknown, fallbackDate: string): MediaEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const title = String(obj.title ?? '').trim();
  if (!title) return null;
  const kind: MediaKind = obj.kind === 'pelicula' ? 'pelicula' : 'libro';
  const validStatuses: MediaStatus[] = ['por_ver', 'en_curso', 'terminado', 'pausado'];
  const status: MediaStatus = validStatuses.includes(obj.status as MediaStatus)
    ? (obj.status as MediaStatus)
    : 'por_ver';
  const recallRaw = Math.max(0, Math.min(4, Math.round(Number(obj.recallLevel) || 0)));
  const ratingNum = obj.rating === undefined || obj.rating === null || obj.rating === ''
    ? undefined
    : Number(obj.rating);
  const rating =
    typeof ratingNum === 'number' && Number.isFinite(ratingNum) && ratingNum >= 1 && ratingNum <= 5
      ? Math.round(ratingNum * 2) / 2
      : undefined;

  return {
    id: String(obj.id ?? '').trim() || generateId(kind),
    kind,
    title,
    creator: String(obj.creator ?? '').trim(),
    year: String(obj.year ?? '').trim() || undefined,
    status,
    recallLevel: recallRaw as RecallLevel,
    rating,
    currentPage:
      obj.currentPage !== undefined && obj.currentPage !== null && obj.currentPage !== ''
        ? Math.max(0, Number(obj.currentPage) || 0)
        : undefined,
    totalPages:
      obj.totalPages !== undefined && obj.totalPages !== null && obj.totalPages !== ''
        ? Math.max(0, Number(obj.totalPages) || 0)
        : undefined,
    durationMin:
      obj.durationMin !== undefined && obj.durationMin !== null && obj.durationMin !== ''
        ? Math.max(0, Number(obj.durationMin) || 0)
        : undefined,
    summary: String(obj.summary ?? ''),
    link: String(obj.link ?? '').trim() || undefined,
    notes: String(obj.notes ?? '') || undefined,
    writings: Array.isArray(obj.writings)
      ? obj.writings
          .map((w) => sanitizeWriting(w, fallbackDate))
          .filter((w): w is LinkedWriting => Boolean(w))
      : [],
    quotes: Array.isArray(obj.quotes)
      ? obj.quotes
          .map((qt) => sanitizeQuote(qt, fallbackDate))
          .filter((qt): qt is LibraryQuote => Boolean(qt))
      : [],
    tags: Array.isArray(obj.tags)
      ? obj.tags.map((t) => String(t).trim()).filter(Boolean)
      : [],
    createdAt: String(obj.createdAt ?? '').trim() || fallbackDate,
    finishedAt: String(obj.finishedAt ?? '').trim() || undefined,
    lastRecalledAt: String(obj.lastRecalledAt ?? '').trim() || undefined,
    sourceItemId: String(obj.sourceItemId ?? '').trim() || undefined,
  };
}

export function deserializeMediaFromAjustes(
  rawSettings: Record<string, string | number>[],
  fallbackDate: string,
): { found: boolean; entries: MediaEntry[] } {
  const map = new Map<string, string>();
  for (const row of rawSettings) {
    const key = String(row.clave ?? '').trim();
    const val = String(row.valor ?? '');
    if (key.startsWith(MEDIA_KEY_PREFIX)) {
      map.set(key, val);
    }
  }
  let rawJson = '';
  if (map.has(`${MEDIA_KEY_PREFIX}_chunks`)) {
    const count = Number(map.get(`${MEDIA_KEY_PREFIX}_chunks`)) || 0;
    if (count > 0) {
      const parts: string[] = [];
      for (let i = 0; i < count; i++) {
        parts.push(map.get(`${MEDIA_KEY_PREFIX}_${i}`) || '');
      }
      rawJson = parts.join('');
    }
  } else if (map.has(MEDIA_KEY_PREFIX)) {
    rawJson = map.get(MEDIA_KEY_PREFIX) || '';
  } else {
    return { found: false, entries: [] };
  }

  if (!rawJson.trim()) return { found: true, entries: [] };
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return { found: true, entries: [] };
    return {
      found: true,
      entries: parsed
        .map((row) => sanitizeMediaEntry(row, fallbackDate))
        .filter((e): e is MediaEntry => Boolean(e)),
    };
  } catch {
    return { found: false, entries: [] };
  }
}

export function mergeMediaEntries(
  local: MediaEntry[],
  remote: MediaEntry[],
  localUpdatedAt: string | undefined,
  remoteUpdatedAt: string | undefined,
  deletedIds: Set<string>,
): MediaEntry[] {
  const preferLocal = (localUpdatedAt || '') >= (remoteUpdatedAt || '');
  const primary = preferLocal ? local : remote;
  const secondary = preferLocal ? remote : local;
  const map = new Map<string, MediaEntry>();
  for (const entry of primary) {
    if (deletedIds.has(entry.id)) continue;
    map.set(entry.id, entry);
  }
  for (const entry of secondary) {
    if (deletedIds.has(entry.id)) continue;
    if (!map.has(entry.id)) {
      map.set(entry.id, entry);
    }
  }
  return Array.from(map.values());
}
