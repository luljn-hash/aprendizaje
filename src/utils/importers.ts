import * as XLSX from 'xlsx';
import {
  type AppData,
  type DifficultyLevel,
  type ItemStatus,
  type ItemType,
  type LearningItem,
  type LearningRoute,
} from '../types';
import { computeWaitingUntil, formatLocalDate, generateId } from './spacedRepetition';

export function parseBulkTitles(rawText: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const line of rawText.split(/\r?\n/)) {
    const cleaned = line.trim().replace(/^([-*•]|\d+[.)])\s+/, '').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }

  return result;
}

export function createPausedItemsFromList(
  titles: string[],
  area: string,
  type: ItemType,
  today = formatLocalDate(),
): LearningItem[] {
  return titles.map((title, idx) => ({
    id: generateId(`bulk-${idx}`),
    title,
    type,
    area: area.trim() || 'Lectura',
    status: 'pausado',
    difficulty: 2,
    why: '',
    doneDefinition: '',
    createdAt: today,
    progress: 0,
    nextStep: '',
    notes: 'Importado a la estantería.',
    reviewStage: 0,
    goodReviewStreak: 0,
    reviewHistory: [],
  }));
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

const CSV_HEADERS = [
  'id',
  'titulo',
  'tipo',
  'area',
  'subcategoria',
  'estado',
  'dificultad',
  'por_que',
  'definicion_terminado',
  'fecha_creado',
  'espera_hasta',
  'fecha_inicio',
  'fecha_objetivo',
  'progreso',
  'pagina_actual',
  'paginas_totales',
  'proximo_paso',
  'notas',
  'fecha_terminado',
  'etapa_repaso',
  'proximo_repaso',
] as const;

export function itemsToCsv(items: LearningItem[]): string {
  const rows = [
    CSV_HEADERS.join(','),
    ...items.map((item) =>
      [
        item.id,
        item.title,
        item.type,
        item.area,
        item.subcategory || '',
        item.status,
        item.difficulty,
        item.why,
        item.doneDefinition,
        item.createdAt,
        item.waitingUntil,
        item.startedAt,
        item.targetDate,
        item.progress,
        item.currentPage,
        item.totalPages,
        item.nextStep,
        item.notes,
        item.completedAt,
        item.reviewStage,
        item.nextReviewDate,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];
  return rows.join('\n');
}

function normalizeType(val: string | undefined): ItemType {
  const v = (val || '').toLowerCase().trim();
  const valid: ItemType[] = ['libro', 'poema', 'idioma', 'danza', 'cuerpo', 'otro'];
  return valid.includes(v as ItemType) ? (v as ItemType) : 'otro';
}

function normalizeStatus(val: string | undefined): ItemStatus {
  const v = (val || '').toLowerCase().trim().replace(/\s+/g, '_');
  if (v === 'sala_de_espera' || v === 'sala_espera') return 'sala_espera';
  if (v === 'activo') return 'activo';
  if (v === 'pausado') return 'pausado';
  if (v === 'terminado') return 'terminado';
  if (v === 'dominado') return 'dominado';
  return 'pausado';
}

function normalizeDifficulty(val: unknown): DifficultyLevel {
  const n = Number(val);
  if (n >= 1 && n <= 5) return Math.round(n) as DifficultyLevel;
  return 2;
}

export function rowToLearningItem(row: Record<string, unknown>, today = formatLocalDate()): LearningItem | null {
  const title = String(row.titulo ?? row.title ?? row['Título'] ?? '').trim();
  if (!title) return null;

  const status = normalizeStatus(String(row.estado ?? row.status ?? row['Estado'] ?? 'pausado'));
  const createdAt = String(row.fecha_creado ?? row.createdAt ?? today).trim() || today;
  const currentPageRaw = row.pagina_actual ?? row.currentPage;
  const totalPagesRaw = row.paginas_totales ?? row.totalPages;
  const currentPage = currentPageRaw !== '' && currentPageRaw !== undefined ? Number(currentPageRaw) : undefined;
  const totalPages = totalPagesRaw !== '' && totalPagesRaw !== undefined ? Number(totalPagesRaw) : undefined;

  return {
    id: String(row.id || generateId('imp')).trim(),
    title,
    type: normalizeType(String(row.tipo ?? row.type ?? row['Tipo'] ?? 'otro')),
    area: String(row.area ?? row['Área'] ?? 'Lectura').trim() || 'Lectura',
    subcategory:
      String(row.subcategoria ?? row.subcategory ?? row['Subcategoría'] ?? '').trim() || undefined,
    status,
    difficulty: normalizeDifficulty(row.dificultad ?? row.difficulty ?? 2),
    why: String(row.por_que ?? row.why ?? '').trim(),
    doneDefinition: String(row.definicion_terminado ?? row.doneDefinition ?? '').trim(),
    createdAt,
    waitingUntil:
      status === 'sala_espera'
        ? String(row.espera_hasta ?? row.waitingUntil ?? computeWaitingUntil(createdAt))
        : undefined,
    startedAt: String(row.fecha_inicio ?? row.startedAt ?? '').trim() || undefined,
    targetDate: String(row.fecha_objetivo ?? row.targetDate ?? '').trim() || undefined,
    progress: Math.max(0, Math.min(100, Number(row.progreso ?? row.progress ?? 0) || 0)),
    currentPage: Number.isFinite(currentPage) ? currentPage : undefined,
    totalPages: Number.isFinite(totalPages) ? totalPages : undefined,
    nextStep: String(row.proximo_paso ?? row.nextStep ?? '').trim(),
    notes: String(row.notas ?? row.notes ?? '').trim(),
    completedAt: String(row.fecha_terminado ?? row.completedAt ?? '').trim() || undefined,
    reviewStage: Math.max(0, Math.min(5, Number(row.etapa_repaso ?? row.reviewStage ?? 0) || 0)),
    nextReviewDate: String(row.proximo_repaso ?? row.nextReviewDate ?? '').trim() || undefined,
    goodReviewStreak: Number(row.racha_repasos ?? row.goodReviewStreak ?? 0) || 0,
    reviewHistory: [],
  };
}

export function csvToItems(csvText: string): LearningItem[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const items: LearningItem[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const row: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      row[h] = cells[idx] ?? '';
    });
    const parsed = rowToLearningItem(row);
    if (parsed) items.push(parsed);
  }
  return items;
}

export function buildIcsCalendar(items: LearningItem[]): string {
  const scheduled = items.filter((i) => i.status === 'terminado' && i.nextReviewDate);
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const events = scheduled.map((item) => {
    const dateCompact = (item.nextReviewDate || '').replace(/-/g, '');
    const safeTitle = item.title.replace(/[\r\n,;\\]/g, ' ');
    const safeArea = item.area.replace(/[\r\n,;\\]/g, ' ');
    return [
      'BEGIN:VEVENT',
      `UID:${item.id}-${dateCompact}@mi-inventario-aprendizaje`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${dateCompact}`,
      `SUMMARY:Repasar: ${safeTitle}`,
      `DESCRIPTION:Área: ${safeArea}. Repaso espaciado de Mi Inventario de Aprendizaje.`,
      'END:VEVENT',
    ].join('\r\n');
  });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mi Inventario de Aprendizaje//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportToExcel(data: AppData): void {
  const wb = XLSX.utils.book_new();

  const inventoryRows = data.items.map((item) => ({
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
    etapa_repaso: item.reviewStage,
    proximo_repaso: item.nextReviewDate || '',
  }));

  const reviewRows = data.items.flatMap((item) =>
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

  const routeRows = data.routes.flatMap((route) =>
    route.steps.map((step, idx) => ({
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
    })),
  );

  const wsInv = XLSX.utils.json_to_sheet(inventoryRows);
  const wsRev = XLSX.utils.json_to_sheet(
    reviewRows.length > 0 ? reviewRows : [{ id_elemento: '', titulo: '', area: '', fecha: '', resultado: '', siguiente_intervalo_dias: '', nota: '' }],
  );
  const wsRoutes = XLSX.utils.json_to_sheet(routeRows);

  XLSX.utils.book_append_sheet(wb, wsInv, 'Inventario');
  XLSX.utils.book_append_sheet(wb, wsRev, 'Repasos');
  XLSX.utils.book_append_sheet(wb, wsRoutes, 'Rutas');

  XLSX.writeFile(wb, `mi-inventario-aprendizaje-${formatLocalDate()}.xlsx`);
}

export async function importFromExcel(file: File): Promise<{
  items: LearningItem[];
  routes?: LearningRoute[];
}> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const invSheet = wb.Sheets['Inventario'] || wb.Sheets[wb.SheetNames[0]];
  const rawInv = XLSX.utils.sheet_to_json<Record<string, unknown>>(invSheet, { defval: '' });
  const items = rawInv.map((row) => rowToLearningItem(row)).filter((i): i is LearningItem => Boolean(i));

  let routes: LearningRoute[] | undefined;
  const routesSheet = wb.Sheets['Rutas'];
  if (routesSheet) {
    const rawRoutes = XLSX.utils.sheet_to_json<Record<string, unknown>>(routesSheet, { defval: '' });
    const map = new Map<string, LearningRoute>();
    for (const row of rawRoutes) {
      const area = String(row.area || '').trim();
      const stepTitle = String(row.titulo_paso || '').trim();
      if (!area || !stepTitle) continue;
      const routeId = String(row.id_ruta || `route-${area.toLowerCase().replace(/\s+/g, '-')}`);
      if (!map.has(routeId)) {
        map.set(routeId, {
          id: routeId,
          area,
          description: String(row.descripcion_ruta || ''),
          steps: [],
        });
      }
      map.get(routeId)!.steps.push({
        id: String(row.id_paso || generateId('step')),
        title: stepTitle,
        type: normalizeType(String(row.tipo || 'otro')),
        difficulty: normalizeDifficulty(row.dificultad),
        description: String(row.descripcion_paso || ''),
        completed: String(row.completado || '').toLowerCase() === 'si',
      });
    }
    if (map.size > 0) routes = Array.from(map.values());
  }

  return { items, routes };
}

export function exportToCsv(items: LearningItem[]): void {
  const blob = new Blob([itemsToCsv(items)], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `mi-inventario-aprendizaje-${formatLocalDate()}.csv`);
}

export function exportToJson(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
  triggerDownload(blob, `mi-inventario-respaldo-${formatLocalDate()}.json`);
}

export function exportToIcs(items: LearningItem[]): void {
  const blob = new Blob([buildIcsCalendar(items)], { type: 'text/calendar;charset=utf-8;' });
  triggerDownload(blob, `repasos-aprendizaje-${formatLocalDate()}.ics`);
}
