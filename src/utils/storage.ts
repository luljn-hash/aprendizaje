import { DEFAULT_AREAS, type AppData } from '../types';
import { buildSeedData } from '../data/seedData';

const STORAGE_KEY = 'mi_inventario_aprendizaje_v1';

export function loadAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = buildSeedData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const seed = buildSeedData();
    return {
      items: Array.isArray(parsed.items) ? parsed.items : seed.items,
      routes: Array.isArray(parsed.routes) ? parsed.routes : seed.routes,
      mediaEntries: Array.isArray(parsed.mediaEntries)
        ? parsed.mediaEntries
        : seed.mediaEntries || [],
      settings: {
        activeLimit: parsed.settings?.activeLimit ?? seed.settings.activeLimit,
        theme: parsed.settings?.theme ?? 'dark',
        notificationsEnabled: parsed.settings?.notificationsEnabled ?? false,
        lastWeeklyReviewDate: parsed.settings?.lastWeeklyReviewDate,
        activeDates: Array.isArray(parsed.settings?.activeDates)
          ? parsed.settings.activeDates
          : seed.settings.activeDates,
        deletedItemIds: Array.isArray(parsed.settings?.deletedItemIds)
          ? parsed.settings.deletedItemIds
          : [],
        routesUpdatedAt: parsed.settings?.routesUpdatedAt,
        areas:
          Array.isArray(parsed.settings?.areas) && parsed.settings.areas.length > 0
            ? parsed.settings.areas
            : [...DEFAULT_AREAS],
        customTypes: Array.isArray(parsed.settings?.customTypes)
          ? parsed.settings.customTypes.filter((t): t is string => typeof t === 'string')
          : [],
        subcategoriesByArea:
          parsed.settings?.subcategoriesByArea &&
          typeof parsed.settings.subcategoriesByArea === 'object'
            ? parsed.settings.subcategoriesByArea
            : {},
        areasUpdatedAt: parsed.settings?.areasUpdatedAt,
        itemOrder: Array.isArray(parsed.settings?.itemOrder)
          ? parsed.settings.itemOrder.filter((id): id is string => typeof id === 'string')
          : [],
        orderUpdatedAt: parsed.settings?.orderUpdatedAt,
        mediaOrder: Array.isArray(parsed.settings?.mediaOrder)
          ? parsed.settings.mediaOrder.filter((id): id is string => typeof id === 'string')
          : [],
        mediaUpdatedAt: parsed.settings?.mediaUpdatedAt,
        deletedMediaIds: Array.isArray(parsed.settings?.deletedMediaIds)
          ? parsed.settings.deletedMediaIds.filter((id): id is string => typeof id === 'string')
          : [],
        sheetsWebAppUrl: parsed.settings?.sheetsWebAppUrl || '',
        sheetsSyncToken: parsed.settings?.sheetsSyncToken || '',
        autoSyncEnabled: parsed.settings?.autoSyncEnabled ?? true,
        lastSyncedAt: parsed.settings?.lastSyncedAt,
      },
    };
  } catch {
    return buildSeedData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota or private mode fallback
  }
}
