import { ITEM_TYPES, type LearningItem } from '../types';

const TYPE_LABELS = Object.fromEntries(ITEM_TYPES.map((t) => [t.value, t.label])) as Record<
  LearningItem['type'],
  string
>;

/**
 * Returns the display subcategory for an item.
 * Falls back to the item's type label (e.g. "Poema", "Libro") when untagged
 * so every item remains reachable from the subcategory tabs.
 */
export function getItemSubcategoryLabel(item: Pick<LearningItem, 'subcategory' | 'type'>): string {
  const custom = (item.subcategory || '').trim();
  if (custom) return custom;
  return TYPE_LABELS[item.type] || 'Otro';
}

function getCustomSubcategories(
  area: string,
  customMap?: Record<string, string[]>,
): string[] {
  if (!customMap) return [];
  const target = area.trim().toLowerCase();
  const found: string[] = [];
  for (const [key, list] of Object.entries(customMap)) {
    if (key.trim().toLowerCase() === target && Array.isArray(list)) {
      found.push(...list);
    }
  }
  return found;
}

/**
 * Returns sorted unique subcategory tab labels for the given area,
 * combining user-created subcategories with labels from existing items.
 */
export function getSubcategoriesForArea(
  items: LearningItem[],
  area: string,
  customMap?: Record<string, string[]>,
): string[] {
  const target = area.trim().toLowerCase();
  if (!target || target === 'todas') return [];
  const seen = new Set<string>();
  const labels: string[] = [];

  const pushUnique = (raw: string) => {
    const label = raw.trim();
    if (!label) return;
    const key = label.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    labels.push(label);
  };

  for (const item of items) {
    if (item.area.trim().toLowerCase() !== target) continue;
    pushUnique(getItemSubcategoryLabel(item));
  }

  for (const custom of getCustomSubcategories(area, customMap)) {
    pushUnique(custom);
  }

  return labels.sort((a, b) => a.localeCompare(b, 'es'));
}

/**
 * Checks whether an item matches the active area and subcategory filters.
 */
export function matchesCategoryFilter(
  item: LearningItem,
  area: string,
  subcategory: string,
): boolean {
  if (area !== 'todas' && item.area.trim().toLowerCase() !== area.trim().toLowerCase()) {
    return false;
  }
  if (subcategory !== 'todas') {
    const label = getItemSubcategoryLabel(item);
    if (label.toLowerCase() !== subcategory.trim().toLowerCase()) return false;
  }
  return true;
}

/**
 * Formats subcategoriesByArea as a human-readable string for Google Sheets Ajustes tab.
 * Example: "Portugués: Poemas, Clases | Danza: Piso y espirales, Contemporáneo"
 */
export function formatSubcategoriesMap(
  map?: Record<string, string[]>,
): string {
  if (!map) return '';
  const entries: string[] = [];
  for (const [area, list] of Object.entries(map)) {
    const cleanArea = area.trim();
    if (!cleanArea || !Array.isArray(list)) continue;
    const seen = new Set<string>();
    const cleanList: string[] = [];
    for (const sub of list) {
      const s = String(sub).trim();
      if (!s) continue;
      const k = s.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      cleanList.push(s);
    }
    if (cleanList.length > 0) {
      entries.push(`${cleanArea}: ${cleanList.join(', ')}`);
    }
  }
  return entries.join(' | ');
}

/**
 * Parses the human-readable `subcategorias` string from Google Sheets Ajustes tab.
 */
export function parseSubcategoriesMap(raw: string): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  if (!raw || !raw.trim()) return result;

  for (const group of raw.split(/[|\n]+/)) {
    const colonIdx = group.indexOf(':');
    if (colonIdx <= 0) continue;
    const area = group.slice(0, colonIdx).trim();
    if (!area) continue;
    const rest = group.slice(colonIdx + 1);
    const seen = new Set<string>();
    const subs: string[] = [];
    for (const item of rest.split(/[,;]+/)) {
      const s = item.trim();
      if (!s) continue;
      const k = s.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      subs.push(s);
    }
    if (subs.length > 0) {
      result[area] = subs;
    }
  }
  return result;
}

/**
 * Picks a sensible default ItemType when capturing inside an open category/subcategory tab.
 */
export function inferItemTypeForArea(
  area: string,
  subcategory?: string,
): LearningItem['type'] {
  const sub = (subcategory || '').trim().toLowerCase();
  const a = area.trim().toLowerCase();

  if (sub.includes('poema')) return 'poema';
  if (sub.includes('novela') || sub.includes('libro') || sub.includes('ensayo') || sub.includes('cuento')) {
    return 'libro';
  }
  if (sub.includes('danza')) return 'danza';
  if (sub.includes('movilidad') || sub.includes('cuerpo') || sub.includes('respira')) return 'cuerpo';
  if (sub.includes('verbo') || sub.includes('vocabulario') || sub.includes('idioma')) return 'idioma';

  if (a.includes('lectura') || a.includes('libro')) return 'libro';
  if (a.includes('danza')) return 'danza';
  if (a.includes('cuerpo') || a.includes('voz') || a.includes('canto')) return 'cuerpo';
  if (
    a.includes('portugu') ||
    a.includes('holand') ||
    a.includes('ingl') ||
    a.includes('franc') ||
    a.includes('alem') ||
    a.includes('ital') ||
    a.includes('japon') ||
    a.includes('idioma')
  ) {
    return 'idioma';
  }
  return 'otro';
}
