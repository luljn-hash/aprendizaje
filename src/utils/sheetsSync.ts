import {
  DEFAULT_AREAS,
  type AppData,
  type AppSettings,
  type DifficultyLevel,
  type ItemType,
  type LearningItem,
  type LearningMode,
  type LearningRoute,
  type MediaEntry,
  type ReviewEntry,
  type ReviewRating,
} from '../types';
import { rowToLearningItem } from './importers';
import { formatLocalDate, generateId } from './spacedRepetition';
import {
  formatSubcategoriesMap,
  normalizeItemType,
  parseSubcategoriesMap,
  sanitizeCustomTypes,
} from './categories';
import {
  deserializeMediaFromAjustes,
  mergeMediaEntries,
  serializeMediaForAjustes,
} from './mediaLibrary';

export interface SheetsPayload {
  inventario: Record<string, string | number>[];
  repasos: Record<string, string | number>[];
  rutas: Record<string, string | number>[];
  ajustes?: Record<string, string | number>[];
  updatedAt?: string;
}

/**
 * Parses comma-, semicolon-, or newline-separated categories from a Google Sheets cell,
 * trimming whitespace and deduplicating case-insensitively while keeping user order.
 */
export function parseAreasList(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,;\n]+/)) {
    const cleaned = part.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

function formatLearningModes(items: LearningItem[]): string {
  const entries: string[] = [];
  for (const item of items) {
    if (item.learningMode === 'cognitivo' || item.learningMode === 'corporal') {
      entries.push(`${item.id}:${item.learningMode}`);
    }
  }
  return entries.join('|');
}

function parseLearningModes(raw: string): Map<string, LearningMode> {
  const map = new Map<string, LearningMode>();
  if (!raw || !raw.trim()) return map;
  for (const pair of raw.split(/[|\n,;]+/)) {
    const idx = pair.lastIndexOf(':');
    if (idx <= 0) continue;
    const id = pair.slice(0, idx).trim();
    const mode = pair.slice(idx + 1).trim().toLowerCase();
    if (id && (mode === 'cognitivo' || mode === 'corporal')) {
      map.set(id, mode);
    }
  }
  return map;
}

function formatItemLinks(items: LearningItem[]): string {
  const map: Record<string, string> = {};
  for (const item of items) {
    const clean = (item.link || '').trim();
    if (clean) {
      map[item.id] = clean;
    }
  }
  return Object.keys(map).length > 0 ? JSON.stringify(map) : '';
}

function parseItemLinks(raw: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!raw || !raw.trim()) return map;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return map;
    for (const [id, url] of Object.entries(parsed as Record<string, unknown>)) {
      const cleanId = id.trim();
      const cleanUrl = String(url ?? '').trim();
      if (cleanId && cleanUrl) map.set(cleanId, cleanUrl);
    }
  } catch {
    // Ignore malformed JSON in Ajustes
  }
  return map;
}

export function validateSheetsUrl(raw: string): {
  ok: boolean;
  url?: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Pega primero la URL de tu aplicación web de Apps Script.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'La URL no tiene un formato válido.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'La URL debe empezar por https://.' };
  }
  const allowedHosts = ['script.google.com', 'script.googleusercontent.com'];
  if (!allowedHosts.includes(parsed.hostname)) {
    return {
      ok: false,
      error: 'Usa el enlace que termina en /exec generado por Google Apps Script (script.google.com).',
    };
  }
  return { ok: true, url: parsed.toString() };
}

function normalizeDateCell(value: unknown): string | undefined {
  const raw = String(value ?? '').trim();
  if (!raw) return undefined;
  const isoMatch = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return formatLocalDate(parsed);
  }
  return undefined;
}

function normalizeType(val: unknown): ItemType {
  return normalizeItemType(val);
}

function normalizeDifficulty(val: unknown): DifficultyLevel {
  const n = Number(val);
  if (Number.isFinite(n) && n >= 1 && n <= 5) return Math.round(n) as DifficultyLevel;
  return 2;
}

function normalizeRating(val: unknown): ReviewRating {
  const v = String(val ?? '').toLowerCase().trim();
  if (v === 'bien' || v === 'dude' || v === 'olvide') return v;
  return 'bien';
}

export function serializeDataForSheets(data: AppData): SheetsPayload {
  const inventario = data.items.map((item) => ({
    id: item.id,
    titulo: item.title,
    tipo: item.type,
    area: item.area,
    subcategoria: item.subcategory || '',
    estado: item.status,
    dificultad: item.difficulty,
    por_que: item.why,
    definicion_terminado: item.doneDefinition,
    fecha_creado: item.createdAt,
    espera_hasta: item.waitingUntil || '',
    fecha_inicio: item.startedAt || '',
    fecha_objetivo: item.targetDate || '',
    progreso: item.progress,
    pagina_actual: item.currentPage ?? '',
    paginas_totales: item.totalPages ?? '',
    proximo_paso: item.nextStep,
    notas: item.notes,
    fecha_terminado: item.completedAt || '',
    ultima_actividad: item.lastActivityDate || '',
    etapa_repaso: item.reviewStage,
    proximo_repaso: item.nextReviewDate || '',
    racha_repasos: item.goodReviewStreak,
    id_ruta: item.routeId || '',
    id_paso_ruta: item.routeStepId || '',
  }));

  const repasos = data.items.flatMap((item) =>
    item.reviewHistory.map((entry) => ({
      id_elemento: item.id,
      titulo: item.title,
      area: item.area,
      fecha: entry.date,
      resultado: entry.rating,
      siguiente_intervalo_dias: entry.intervalDays,
      nota: entry.note || '',
    })),
  );

  const rutas: Record<string, string | number>[] = data.routes.flatMap(
    (route): Record<string, string | number>[] => {
      if (route.steps.length === 0) {
      return [
        {
          id_ruta: route.id,
          area: route.area,
          descripcion_ruta: route.description,
          orden: 0,
          id_paso: '',
          titulo_paso: '',
          tipo: '',
          dificultad: '',
          descripcion_paso: '',
          completado: '',
          id_elemento: '',
        },
      ];
    }
    return route.steps.map((step, idx) => ({
      id_ruta: route.id,
      area: route.area,
      descripcion_ruta: route.description,
      orden: idx + 1,
      id_paso: step.id,
      titulo_paso: step.title,
      tipo: step.type,
      dificultad: step.difficulty,
      descripcion_paso: step.description,
      completado: step.completed ? 'si' : 'no',
      id_elemento: step.itemId || '',
    }));
  });

  const deletedIds = Array.from(new Set(data.settings.deletedItemIds || [])).slice(-500);
  const areasList = parseAreasList(
    (data.settings.areas && data.settings.areas.length > 0
      ? data.settings.areas
      : DEFAULT_AREAS
    ).join(', '),
  );
  const deletedMediaIds = Array.from(new Set(data.settings.deletedMediaIds || [])).slice(-500);
  const mediaRows = serializeMediaForAjustes(data.mediaEntries || []);
  const ajustes = [
    { clave: 'activeLimit', valor: data.settings.activeLimit },
    { clave: 'lastWeeklyReviewDate', valor: data.settings.lastWeeklyReviewDate || '' },
    { clave: 'activeDates', valor: data.settings.activeDates.join(',') },
    { clave: 'deletedItemIds', valor: deletedIds.join(',') },
    { clave: 'routesUpdatedAt', valor: data.settings.routesUpdatedAt || '' },
    { clave: 'areas', valor: areasList.join(', ') },
    { clave: 'tipos', valor: sanitizeCustomTypes(data.settings.customTypes || []).join(', ') },
    { clave: 'areasUpdatedAt', valor: data.settings.areasUpdatedAt || '' },
    {
      clave: 'subcategorias',
      valor: formatSubcategoriesMap(data.settings.subcategoriesByArea),
    },
    { clave: 'itemOrder', valor: (data.settings.itemOrder || []).join(',') },
    { clave: 'orderUpdatedAt', valor: data.settings.orderUpdatedAt || '' },
    { clave: 'modos_aprendizaje', valor: formatLearningModes(data.items) },
    { clave: 'enlaces_items', valor: formatItemLinks(data.items) },
    { clave: 'mediaOrder', valor: (data.settings.mediaOrder || []).join(',') },
    { clave: 'mediaUpdatedAt', valor: data.settings.mediaUpdatedAt || '' },
    { clave: 'deletedMediaIds', valor: deletedMediaIds.join(',') },
    ...mediaRows,
  ];

  return {
    inventario,
    repasos,
    rutas,
    ajustes,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Deterministic fingerprint of the data synced with Google Sheets.
 * Ignores local-only fields (theme, URL, token, lastSyncedAt, updatedAt)
 * so auto-sync never loops or pushes unnecessary updates.
 */
export function computeSyncFingerprint(
  data: Pick<AppData, 'items' | 'routes' | 'mediaEntries' | 'settings'>,
): string {
  const payload = serializeDataForSheets({
    items: [...data.items].sort((a, b) => a.id.localeCompare(b.id)),
    routes: [...data.routes].sort((a, b) => a.id.localeCompare(b.id)),
    mediaEntries: [...(data.mediaEntries || [])].sort((a, b) => a.id.localeCompare(b.id)),
    settings: {
      ...data.settings,
      activeDates: [...data.settings.activeDates].sort(),
      deletedItemIds: Array.from(new Set(data.settings.deletedItemIds || [])).sort(),
      deletedMediaIds: Array.from(new Set(data.settings.deletedMediaIds || [])).sort(),
    },
  });
  return JSON.stringify({
    inventario: payload.inventario,
    repasos: payload.repasos,
    rutas: payload.rutas,
    ajustes: payload.ajustes,
  });
}

export function deserializeDataFromSheets(
  payload: Partial<SheetsPayload>,
  currentSettings: AppSettings,
): {
  items: LearningItem[];
  routes: LearningRoute[];
  mediaEntries: MediaEntry[];
  settings: AppSettings;
  hasRemoteMedia: boolean;
} {
  const today = formatLocalDate();
  const rawInv = Array.isArray(payload.inventario) ? payload.inventario : [];
  const rawRep = Array.isArray(payload.repasos) ? payload.repasos : [];
  const rawRoutes = Array.isArray(payload.rutas) ? payload.rutas : [];
  const rawSettings = Array.isArray(payload.ajustes) ? payload.ajustes : [];

  // Map reviews by item id
  const reviewsByItem = new Map<string, ReviewEntry[]>();
  for (const row of rawRep) {
    const itemId = String(row.id_elemento ?? '').trim();
    const date = normalizeDateCell(row.fecha);
    if (!itemId || !date) continue;
    const entry: ReviewEntry = {
      date,
      rating: normalizeRating(row.resultado),
      intervalDays: Number(row.siguiente_intervalo_dias) || 1,
      note: String(row.nota ?? '').trim() || undefined,
    };
    const list = reviewsByItem.get(itemId) || [];
    list.push(entry);
    reviewsByItem.set(itemId, list);
  }

  // Parse items (tolerant to rows added directly inside Google Sheets)
  const items: LearningItem[] = [];
  for (const row of rawInv) {
    const normalizedRow: Record<string, unknown> = {
      ...row,
      fecha_creado: normalizeDateCell(row.fecha_creado) || today,
      espera_hasta: normalizeDateCell(row.espera_hasta) || '',
      fecha_inicio: normalizeDateCell(row.fecha_inicio) || '',
      fecha_objetivo: normalizeDateCell(row.fecha_objetivo) || '',
      fecha_terminado: normalizeDateCell(row.fecha_terminado) || '',
      proximo_repaso: normalizeDateCell(row.proximo_repaso) || '',
    };
    const parsed = rowToLearningItem(normalizedRow, today);
    if (!parsed) continue;
    const lastActivityDate = normalizeDateCell(row.ultima_actividad);
    const routeId = String(row.id_ruta ?? '').trim() || undefined;
    const routeStepId = String(row.id_paso_ruta ?? '').trim() || undefined;
    items.push({
      ...parsed,
      lastActivityDate,
      routeId,
      routeStepId,
      reviewHistory: reviewsByItem.get(parsed.id) || [],
    });
  }

  // Parse routes grouped by route id (preserve empty routes too)
  const routesMap = new Map<string, { route: LearningRoute; ordered: { order: number; step: LearningRoute['steps'][number] }[] }>();
  for (const row of rawRoutes) {
    const area = String(row.area ?? '').trim();
    const title = String(row.titulo_paso ?? '').trim();
    if (!area) continue;
    const routeId =
      String(row.id_ruta ?? '').trim() || `route-${area.toLowerCase().replace(/\s+/g, '-')}`;
    if (!routesMap.has(routeId)) {
      routesMap.set(routeId, {
        route: {
          id: routeId,
          area,
          description: String(row.descripcion_ruta ?? '').trim(),
          steps: [],
        },
        ordered: [],
      });
    }
    if (!title) continue;
    const order = Number(row.orden) || 999;
    const completedRaw = String(row.completado ?? '').toLowerCase().trim();
    routesMap.get(routeId)!.ordered.push({
      order,
      step: {
        id: String(row.id_paso ?? '').trim() || generateId('step'),
        title,
        type: normalizeType(row.tipo),
        difficulty: normalizeDifficulty(row.dificultad),
        description: String(row.descripcion_paso ?? '').trim(),
        completed: completedRaw === 'si' || completedRaw === 'sí' || completedRaw === 'true',
        itemId: String(row.id_elemento ?? '').trim() || undefined,
      },
    });
  }

  const routes: LearningRoute[] = Array.from(routesMap.values()).map(({ route, ordered }) => ({
    ...route,
    steps: ordered.sort((a, b) => a.order - b.order).map((o) => o.step),
  }));

  // Parse settings gently (never overwrite local URL/token/theme)
  const nextSettings: AppSettings = { ...currentSettings };
  let sheetHadAreasRow = false;
  for (const row of rawSettings) {
    const key = String(row.clave ?? '').trim();
    const value = String(row.valor ?? '').trim();
    if (key === 'activeLimit') {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 1 && n <= 12) nextSettings.activeLimit = Math.round(n);
    } else if (key === 'lastWeeklyReviewDate' && value) {
      nextSettings.lastWeeklyReviewDate = normalizeDateCell(value) || nextSettings.lastWeeklyReviewDate;
    } else if (key === 'activeDates' && value) {
      const merged = new Set([
        ...nextSettings.activeDates,
        ...value
          .split(',')
          .map((d) => normalizeDateCell(d))
          .filter((d): d is string => Boolean(d)),
      ]);
      nextSettings.activeDates = Array.from(merged).sort().slice(-90);
    } else if (key === 'deletedItemIds' && value) {
      const mergedDeleted = new Set([
        ...(nextSettings.deletedItemIds || []),
        ...value
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean),
      ]);
      nextSettings.deletedItemIds = Array.from(mergedDeleted).slice(-500);
    } else if (key === 'routesUpdatedAt' && value) {
      nextSettings.routesUpdatedAt = value;
    } else if (key === 'areas' && value) {
      const parsedAreas = parseAreasList(value);
      if (parsedAreas.length > 0) {
        nextSettings.areas = parsedAreas;
        sheetHadAreasRow = true;
      }
    } else if (key === 'tipos') {
      nextSettings.customTypes = sanitizeCustomTypes(parseAreasList(value));
    } else if (key === 'areasUpdatedAt' && value) {
      nextSettings.areasUpdatedAt = value;
    } else if (key === 'subcategorias') {
      nextSettings.subcategoriesByArea = parseSubcategoriesMap(value);
    } else if (key === 'itemOrder') {
      nextSettings.itemOrder = value
        ? Array.from(new Set(value.split(',').map((id) => id.trim()).filter(Boolean)))
        : [];
    } else if (key === 'orderUpdatedAt' && value) {
      nextSettings.orderUpdatedAt = value;
    } else if (key === 'modos_aprendizaje' && value) {
      const modesMap = parseLearningModes(value);
      for (let i = 0; i < items.length; i++) {
        const mode = modesMap.get(items[i].id);
        if (mode) {
          items[i] = { ...items[i], learningMode: mode };
        }
      }
    } else if (key === 'enlaces_items' && value) {
      const linksMap = parseItemLinks(value);
      for (let i = 0; i < items.length; i++) {
        const link = linksMap.get(items[i].id);
        if (link) {
          items[i] = { ...items[i], link };
        }
      }
    } else if (key === 'mediaOrder') {
      nextSettings.mediaOrder = value
        ? Array.from(new Set(value.split(',').map((id) => id.trim()).filter(Boolean)))
        : [];
    } else if (key === 'mediaUpdatedAt' && value) {
      nextSettings.mediaUpdatedAt = value;
    } else if (key === 'deletedMediaIds' && value) {
      const mergedDeletedMedia = new Set([
        ...(nextSettings.deletedMediaIds || []),
        ...value
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean),
      ]);
      nextSettings.deletedMediaIds = Array.from(mergedDeletedMedia).slice(-500);
    }
  }

  const mediaParsed = deserializeMediaFromAjustes(rawSettings, today);

  // If older Sheet lacks an explicit `areas` row in Ajustes, pick up areas from items & routes too
  if (!sheetHadAreasRow) {
    const base =
      currentSettings.areas && currentSettings.areas.length > 0
        ? currentSettings.areas
        : DEFAULT_AREAS;
    const fromData = [
      ...base,
      ...items.map((i) => i.area),
      ...routes.map((r) => r.area),
    ];
    nextSettings.areas = parseAreasList(fromData.join(', '));
  }

  return {
    items,
    routes,
    mediaEntries: mediaParsed.entries,
    settings: nextSettings,
    hasRemoteMedia: mediaParsed.found,
  };
}

function scoreItemFreshness(item: LearningItem): string {
  const latestReview =
    item.reviewHistory.length > 0
      ? item.reviewHistory[item.reviewHistory.length - 1].date
      : '';
  return [
    item.lastActivityDate || '',
    item.completedAt || '',
    latestReview,
    item.createdAt || '',
  ]
    .sort()
    .pop() || '';
}

function pickPreferredItem(local: LearningItem, remote: LearningItem): LearningItem {
  const localFresh = scoreItemFreshness(local);
  const remoteFresh = scoreItemFreshness(remote);
  if (localFresh > remoteFresh) return local;
  if (remoteFresh > localFresh) return remote;
  if (local.reviewHistory.length > remote.reviewHistory.length) return local;
  if (remote.reviewHistory.length > local.reviewHistory.length) return remote;
  if (local.progress > remote.progress) return local;
  if (remote.progress > local.progress) return remote;
  return remote;
}

export function mergeSyncData(
  local: AppData,
  remote: {
    items: LearningItem[];
    routes: LearningRoute[];
    mediaEntries?: MediaEntry[];
    hasRemoteMedia?: boolean;
    settings: AppSettings;
  },
): AppData {
  // Union deletion tombstones from both sides so released items stay deleted
  const deletedSet = new Set([
    ...(local.settings.deletedItemIds || []),
    ...(remote.settings.deletedItemIds || []),
  ]);
  const deletedItemIds = Array.from(deletedSet).slice(-500);

  // Merge items by id (preserving items added by hand in either place, excluding deleted)
  const itemsMap = new Map<string, LearningItem>();
  for (const item of remote.items) {
    if (deletedSet.has(item.id)) continue;
    itemsMap.set(item.id, item);
  }
  for (const localItem of local.items) {
    if (deletedSet.has(localItem.id)) continue;
    const existingRemote = itemsMap.get(localItem.id);
    if (!existingRemote) {
      // Also avoid exact title duplicate if remote row was added without matching id
      const matchingByTitle = Array.from(itemsMap.values()).find(
        (r) =>
          !r.id.startsWith('seed-') &&
          r.title.trim().toLowerCase() === localItem.title.trim().toLowerCase() &&
          r.area.trim().toLowerCase() === localItem.area.trim().toLowerCase(),
      );
      if (!matchingByTitle) {
        itemsMap.set(localItem.id, localItem);
      }
    } else {
      itemsMap.set(localItem.id, pickPreferredItem(localItem, existingRemote));
    }
  }

  // Merge routes: prefer whichever side edited routes most recently, while keeping unique routes from the other side
  const localRoutesTs = local.settings.routesUpdatedAt || '';
  const remoteRoutesTs = remote.settings.routesUpdatedAt || '';
  const preferLocalRoutes = localRoutesTs > remoteRoutesTs;
  const routesMap = new Map<string, LearningRoute>();
  if (preferLocalRoutes) {
    for (const route of local.routes) {
      routesMap.set(route.id, route);
    }
    for (const remoteRoute of remote.routes) {
      if (!routesMap.has(remoteRoute.id)) {
        routesMap.set(remoteRoute.id, remoteRoute);
      }
    }
  } else {
    for (const route of remote.routes) {
      routesMap.set(route.id, route);
    }
    for (const localRoute of local.routes) {
      if (!routesMap.has(localRoute.id)) {
        routesMap.set(localRoute.id, localRoute);
      }
    }
  }
  const routesUpdatedAt =
    localRoutesTs >= remoteRoutesTs
      ? localRoutesTs || undefined
      : remoteRoutesTs || undefined;

  const activeDates = Array.from(
    new Set([...local.settings.activeDates, ...remote.settings.activeDates]),
  )
    .sort()
    .slice(-90);

  // Merge categories (areas): prefer local only when edited inside the app more recently;
  // otherwise let Google Sheets win so hand-edits in the Ajustes tab flow right into the app.
  const localAreasTs = local.settings.areasUpdatedAt || '';
  const remoteAreasTs = remote.settings.areasUpdatedAt || '';
  const preferLocalAreas = Boolean(localAreasTs) && localAreasTs > remoteAreasTs;
  const mergedAreas = preferLocalAreas
    ? local.settings.areas && local.settings.areas.length > 0
      ? local.settings.areas
      : remote.settings.areas && remote.settings.areas.length > 0
        ? remote.settings.areas
        : [...DEFAULT_AREAS]
    : remote.settings.areas && remote.settings.areas.length > 0
      ? remote.settings.areas
      : local.settings.areas && local.settings.areas.length > 0
        ? local.settings.areas
        : [...DEFAULT_AREAS];
  const areasUpdatedAt =
    localAreasTs >= remoteAreasTs
      ? localAreasTs || undefined
      : remoteAreasTs || undefined;
  const mergedSubcategories = preferLocalAreas
    ? local.settings.subcategoriesByArea ?? remote.settings.subcategoriesByArea ?? {}
    : remote.settings.subcategoriesByArea ?? local.settings.subcategoriesByArea ?? {};
  const mergedCustomTypes = sanitizeCustomTypes(
    preferLocalAreas
      ? local.settings.customTypes ?? remote.settings.customTypes ?? []
      : remote.settings.customTypes ?? local.settings.customTypes ?? [],
  );

  const localOrderTs = local.settings.orderUpdatedAt || '';
  const remoteOrderTs = remote.settings.orderUpdatedAt || '';
  const preferLocalOrder = localOrderTs >= remoteOrderTs;
  const mergedOrder = (
    preferLocalOrder
      ? local.settings.itemOrder && local.settings.itemOrder.length > 0
        ? local.settings.itemOrder
        : remote.settings.itemOrder || []
      : remote.settings.itemOrder && remote.settings.itemOrder.length > 0
        ? remote.settings.itemOrder
        : local.settings.itemOrder || []
  ).filter((id) => !deletedSet.has(id));
  const orderUpdatedAt =
    localOrderTs >= remoteOrderTs
      ? localOrderTs || undefined
      : remoteOrderTs || undefined;

  const deletedMediaSet = new Set([
    ...(local.settings.deletedMediaIds || []),
    ...(remote.settings.deletedMediaIds || []),
  ]);
  const deletedMediaIds = Array.from(deletedMediaSet).slice(-500);
  const localMediaTs = local.settings.mediaUpdatedAt || '';
  const remoteMediaTs = remote.settings.mediaUpdatedAt || '';
  const mergedMediaEntries = remote.hasRemoteMedia
    ? mergeMediaEntries(
        local.mediaEntries || [],
        remote.mediaEntries || [],
        localMediaTs,
        remoteMediaTs,
        deletedMediaSet,
      )
    : (local.mediaEntries || []).filter((e) => !deletedMediaSet.has(e.id));
  const preferLocalMediaOrder = localMediaTs >= remoteMediaTs;
  const mergedMediaOrder = (
    preferLocalMediaOrder
      ? local.settings.mediaOrder && local.settings.mediaOrder.length > 0
        ? local.settings.mediaOrder
        : remote.settings.mediaOrder || []
      : remote.settings.mediaOrder && remote.settings.mediaOrder.length > 0
        ? remote.settings.mediaOrder
        : local.settings.mediaOrder || []
  ).filter((id) => !deletedMediaSet.has(id));
  const mediaUpdatedAt =
    localMediaTs >= remoteMediaTs
      ? localMediaTs || undefined
      : remoteMediaTs || undefined;

  return {
    items: Array.from(itemsMap.values()),
    routes: Array.from(routesMap.values()),
    mediaEntries: mergedMediaEntries,
    settings: {
      ...local.settings,
      activeLimit: remote.settings.activeLimit || local.settings.activeLimit,
      lastWeeklyReviewDate:
        (local.settings.lastWeeklyReviewDate || '') >= (remote.settings.lastWeeklyReviewDate || '')
          ? local.settings.lastWeeklyReviewDate
          : remote.settings.lastWeeklyReviewDate,
      activeDates,
      deletedItemIds,
      routesUpdatedAt,
      areas: mergedAreas,
      customTypes: mergedCustomTypes,
      areasUpdatedAt,
      subcategoriesByArea: mergedSubcategories,
      itemOrder: mergedOrder,
      orderUpdatedAt,
      mediaOrder: mergedMediaOrder,
      mediaUpdatedAt,
      deletedMediaIds,
    },
  };
}

export async function pullFromGoogleSheets(
  rawUrl: string,
  token = '',
): Promise<SheetsPayload> {
  const check = validateSheetsUrl(rawUrl);
  if (!check.ok || !check.url) throw new Error(check.error);

  const url = new URL(check.url);
  url.searchParams.set('action', 'read');
  if (token.trim()) url.searchParams.set('token', token.trim());

  const res = await fetch(url.toString(), {
    method: 'GET',
    redirect: 'follow',
  });
  if (!res.ok) {
    throw new Error(`Google Sheets respondió con estado ${res.status}. Revisa los permisos de la Web App.`);
  }
  const json = (await res.json()) as { ok?: boolean; error?: string; data?: SheetsPayload };
  if (json.ok === false) {
    throw new Error(json.error || 'No se pudo leer la hoja.');
  }
  if (!json.data) {
    throw new Error('La respuesta del script no contiene datos. Verifica que pegaste el código completo.');
  }
  return json.data;
}

export async function pushToGoogleSheets(
  rawUrl: string,
  data: AppData,
  token = '',
): Promise<void> {
  const check = validateSheetsUrl(rawUrl);
  if (!check.ok || !check.url) throw new Error(check.error);

  const payload = serializeDataForSheets(data);
  // Use text/plain so browsers skip the CORS OPTIONS preflight (unsupported by Apps Script)
  const res = await fetch(check.url, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'write',
      token: token.trim(),
      data: payload,
    }),
  });
  if (!res.ok) {
    throw new Error(`Google Sheets respondió con estado ${res.status} al guardar.`);
  }
  const json = (await res.json()) as { ok?: boolean; error?: string };
  if (json.ok === false) {
    throw new Error(json.error || 'No se pudo guardar en Google Sheets.');
  }
}

export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * Mi Inventario de Aprendizaje — Sincronización con Google Sheets
 * 1. Pega este archivo en Extensiones > Apps Script dentro de tu Google Sheet.
 * 2. Opcional: escribe una clave en TOKEN y pon la misma en Ajustes de la app.
 * 3. Implementar > Nueva implementación > Aplicación web
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier usuario
 */
const TOKEN = ''; // Opcional: ej. 'mi-clave-secreta'

const HEADERS = {
  Inventario: [
    'id', 'titulo', 'tipo', 'area', 'subcategoria', 'estado', 'dificultad', 'por_que',
    'definicion_terminado', 'fecha_creado', 'espera_hasta', 'fecha_inicio',
    'fecha_objetivo', 'progreso', 'pagina_actual', 'paginas_totales',
    'proximo_paso', 'notas', 'fecha_terminado', 'ultima_actividad',
    'etapa_repaso', 'proximo_repaso', 'racha_repasos', 'id_ruta', 'id_paso_ruta'
  ],
  Repasos: [
    'id_elemento', 'titulo', 'area', 'fecha', 'resultado',
    'siguiente_intervalo_dias', 'nota'
  ],
  Rutas: [
    'id_ruta', 'area', 'descripcion_ruta', 'orden', 'id_paso',
    'titulo_paso', 'tipo', 'dificultad', 'descripcion_paso', 'completado', 'id_elemento'
  ],
  Ajustes: ['clave', 'valor']
};

function doGet(e) {
  try {
    const reqToken = (e && e.parameter && e.parameter.token) ? String(e.parameter.token) : '';
    if (TOKEN && reqToken !== TOKEN) {
      return jsonOut_({ ok: false, error: 'Clave incorrecta.' });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const data = {
      inventario: readRows_(ss, 'Inventario', HEADERS.Inventario),
      repasos: readRows_(ss, 'Repasos', HEADERS.Repasos),
      rutas: readRows_(ss, 'Rutas', HEADERS.Rutas),
      ajustes: readRows_(ss, 'Ajustes', HEADERS.Ajustes),
      updatedAt: new Date().toISOString()
    };
    return jsonOut_({ ok: true, data: data });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    if (TOKEN && String(body.token || '') !== TOKEN) {
      return jsonOut_({ ok: false, error: 'Clave incorrecta.' });
    }
    const data = body.data || {};
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    writeRows_(ss, 'Inventario', HEADERS.Inventario, data.inventario || []);
    writeRows_(ss, 'Repasos', HEADERS.Repasos, data.repasos || []);
    writeRows_(ss, 'Rutas', HEADERS.Rutas, data.rutas || []);
    writeRows_(ss, 'Ajustes', HEADERS.Ajustes, data.ajustes || []);
    return jsonOut_({ ok: true, savedAt: new Date().toISOString() });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function getOrCreateSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readRows_(ss, name, defaultHeaders) {
  const sheet = getOrCreateSheet_(ss, name, defaultHeaders);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(function(h) { return String(h).trim(); });
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const rowArr = values[i];
    const hasContent = rowArr.some(function(cell) { return cell !== '' && cell !== null && cell !== undefined; });
    if (!hasContent) continue;
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      if (!headers[j]) continue;
      const cell = rowArr[j];
      obj[headers[j]] = cell instanceof Date
        ? Utilities.formatDate(cell, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd')
        : cell;
    }
    rows.push(obj);
  }
  return rows;
}

function writeRows_(ss, name, headers, rows) {
  const sheet = getOrCreateSheet_(ss, name, headers);
  sheet.clearContents();
  const output = [headers];
  for (let i = 0; i < rows.length; i++) {
    const obj = rows[i] || {};
    output.push(headers.map(function(h) {
      return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
    }));
  }
  sheet.getRange(1, 1, output.length, headers.length).setValues(output);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  sheet.setFrozenRows(1);
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
