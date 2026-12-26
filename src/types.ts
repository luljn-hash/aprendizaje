export type BuiltInItemType = 'libro' | 'poema' | 'idioma' | 'danza' | 'cuerpo' | 'otro';
export type ItemType = BuiltInItemType | (string & {});

export type ItemStatus =
  | 'sala_espera'
  | 'activo'
  | 'pausado'
  | 'terminado'
  | 'dominado';

export type ReviewRating = 'bien' | 'dude' | 'olvide';

export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export interface ReviewEntry {
  date: string; // YYYY-MM-DD
  rating: ReviewRating;
  intervalDays: number;
  note?: string;
}

export type LearningMode = 'cognitivo' | 'corporal';

export interface LearningItem {
  id: string;
  title: string;
  type: ItemType;
  area: string;
  subcategory?: string;
  learningMode?: LearningMode;
  status: ItemStatus;
  difficulty: DifficultyLevel;
  why: string;
  doneDefinition: string;
  createdAt: string; // YYYY-MM-DD
  waitingUntil?: string; // YYYY-MM-DD
  startedAt?: string; // YYYY-MM-DD
  targetDate?: string; // YYYY-MM-DD
  progress: number; // 0-100
  currentPage?: number;
  totalPages?: number;
  nextStep: string;
  link?: string;
  notes: string;
  completedAt?: string; // YYYY-MM-DD
  lastActivityDate?: string; // YYYY-MM-DD
  reviewStage: number; // index into REVIEW_INTERVALS
  nextReviewDate?: string; // YYYY-MM-DD
  goodReviewStreak: number;
  reviewHistory: ReviewEntry[];
  routeId?: string;
  routeStepId?: string;
}

export interface RouteStep {
  id: string;
  title: string;
  type: ItemType;
  difficulty: DifficultyLevel;
  description: string;
  completed: boolean;
  itemId?: string;
}

export interface LearningRoute {
  id: string;
  area: string;
  description: string;
  steps: RouteStep[];
}

export type MediaKind = 'libro' | 'pelicula';
export type MediaStatus = 'por_ver' | 'en_curso' | 'terminado' | 'pausado';
export type RecallLevel = 0 | 1 | 2 | 3 | 4;

export interface LinkedWriting {
  id: string;
  title: string;
  url?: string;
  summary?: string;
  createdAt: string; // YYYY-MM-DD
}

export interface LibraryQuote {
  id: string;
  text: string;
  page?: string;
  note?: string;
  createdAt: string; // YYYY-MM-DD
}

export interface MediaEntry {
  id: string;
  kind: MediaKind;
  title: string;
  creator: string; // Author (libro) or Director (película)
  year?: string;
  status: MediaStatus;
  recallLevel: RecallLevel;
  rating?: number; // 1–5
  currentPage?: number;
  totalPages?: number;
  durationMin?: number;
  summary: string;
  link?: string;
  notes?: string;
  writings: LinkedWriting[];
  quotes: LibraryQuote[];
  tags: string[];
  createdAt: string; // YYYY-MM-DD
  finishedAt?: string; // YYYY-MM-DD
  lastRecalledAt?: string; // YYYY-MM-DD
  sourceItemId?: string;
}

export interface AppSettings {
  activeLimit: number;
  theme: 'dark' | 'light';
  notificationsEnabled: boolean;
  lastWeeklyReviewDate?: string; // YYYY-MM-DD
  activeDates: string[]; // unique YYYY-MM-DD dates with activity
  deletedItemIds?: string[]; // tombstones so deleted items stay deleted on Sheets sync
  routesUpdatedAt?: string; // ISO timestamp for last route edit
  areas?: string[]; // customizable categories (synced with Ajustes sheet)
  customTypes?: string[]; // user-added learning types (synced with Ajustes sheet `tipos`)
  subcategoriesByArea?: Record<string, string[]>; // custom subcategories per category
  areasUpdatedAt?: string; // ISO timestamp for last local category/subcategory/type edit
  itemOrder?: string[]; // priority-ordered item IDs (synced via Ajustes)
  orderUpdatedAt?: string; // ISO timestamp for last priority reorder
  mediaOrder?: string[]; // priority-ordered IDs for Libros y Películas (synced via Ajustes)
  mediaUpdatedAt?: string; // ISO timestamp for last local media edit
  deletedMediaIds?: string[]; // tombstones for deleted Libros/Películas
  sheetsWebAppUrl?: string;
  sheetsSyncToken?: string;
  autoSyncEnabled?: boolean;
  lastSyncedAt?: string; // ISO timestamp
}

export interface AppData {
  items: LearningItem[];
  routes: LearningRoute[];
  mediaEntries?: MediaEntry[];
  settings: AppSettings;
}

export type ActiveTab =
  | 'hoy'
  | 'inventario'
  | 'espera'
  | 'rutas'
  | 'revision'
  | 'libros'
  | 'peliculas';

export const ITEM_TYPES: { value: BuiltInItemType; label: string }[] = [
  { value: 'libro', label: 'Libro' },
  { value: 'poema', label: 'Poema' },
  { value: 'idioma', label: 'Idioma' },
  { value: 'danza', label: 'Danza' },
  { value: 'cuerpo', label: 'Cuerpo' },
  { value: 'otro', label: 'Otro' },
];

export const ITEM_STATUSES: { value: ItemStatus; label: string }[] = [
  { value: 'sala_espera', label: 'Sala de espera' },
  { value: 'activo', label: 'Activo' },
  { value: 'pausado', label: 'Pausado' },
  { value: 'terminado', label: 'Terminado' },
  { value: 'dominado', label: 'Dominado' },
];

export const DEFAULT_AREAS = [
  'Portugués',
  'Holandés',
  'Danza',
  'Cuerpo',
  'Lectura',
  'Música',
  'Otro',
];

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  1: 'Muy sencillo',
  2: 'Sencillo',
  3: 'Intermedio',
  4: 'Exigente',
  5: 'Complejo',
};

export const REVIEW_INTERVALS = [1, 3, 7, 21, 60, 180] as const;
export const WAITING_ROOM_DAYS = 7;

export const ENCOURAGEMENTS = [
  'Un paso pequeño hoy vale más que planear diez cosas distintas.',
  'No tienes que terminarlo todo hoy. Solo sostén el hilo un rato.',
  'Lo que pausas no se pierde; solo te espera en calma.',
  'Cada repaso breve hace más firme lo que ya aprendiste.',
  'Hoy basta con elegir una cosa amable y avanzar cinco minutos.',
  'Tu ritmo es suficiente. Volver siempre cuenta.',
  'Cuidar lo empezado es también una forma de descubrir.',
];
