import { ITEM_TYPES, type ItemType, type LearningItem, type LearningRoute } from '../types';

const BUILT_IN_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  ITEM_TYPES.map((t) => [t.value, t.label]),
);

const BUILT_IN_TYPE_SLUGS = new Set(ITEM_TYPES.map((t) => t.value));

export interface TypeOption {
  value: ItemType;
  label: string;
  isCustom: boolean;
}

/**
 * Converts a user-entered type label (e.g. "Artículo corto", "Podcast")
 * into a stable ASCII slug for storage in items, CSV, and Google Sheets.
 */
export function slugifyTypeValue(raw: string): string {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Normalizes any raw type value from imports or Sheets without discarding custom types.
 */
export function normalizeItemType(raw: unknown): ItemType {
  const slug = slugifyTypeValue(String(raw ?? ''));
  return slug || 'otro';
}

function prettifyTypeSlug(slug: string): string {
  const cleaned = slug.replace(/[_-]+/g, ' ').trim();
  if (!cleaned) return 'Otro';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Resolves the user-facing Spanish label for a built-in or custom ItemType.
 */
export function getTypeLabel(type: string, customTypes?: string[]): string {
  const slug = slugifyTypeValue(type);
  if (!slug) return 'Otro';
  if (BUILT_IN_TYPE_LABELS[slug]) return BUILT_IN_TYPE_LABELS[slug];
  if (Array.isArray(customTypes)) {
    const match = customTypes.find((label) => slugifyTypeValue(label) === slug);
    if (match) return match.trim();
  }
  return prettifyTypeSlug(type);
}

/**
 * Returns built-in types followed by deduplicated custom types and any extra types
 * referenced by existing items or route steps.
 */
export function getTypeOptions(
  customTypes?: string[],
  items?: Pick<LearningItem, 'type'>[],
  routes?: Pick<LearningRoute, 'steps'>[],
): TypeOption[] {
  const seen = new Set<string>();
  const options: TypeOption[] = [];

  for (const builtIn of ITEM_TYPES) {
    seen.add(builtIn.value);
    options.push({ value: builtIn.value, label: builtIn.label, isCustom: false });
  }

  const pushCustom = (raw: string, forceLabel?: string) => {
    const slug = slugifyTypeValue(raw);
    if (!slug || seen.has(slug)) return;
    seen.add(slug);
    options.push({
      value: slug,
      label: (forceLabel ?? raw).trim() || prettifyTypeSlug(slug),
      isCustom: !BUILT_IN_TYPE_SLUGS.has(slug as never),
    });
  };

  if (Array.isArray(customTypes)) {
    for (const label of customTypes) {
      if (typeof label === 'string' && label.trim()) {
        pushCustom(label, label.trim());
      }
    }
  }

  if (Array.isArray(items)) {
    for (const item of items) {
      if (item.type) pushCustom(item.type, prettifyTypeSlug(item.type));
    }
  }

  if (Array.isArray(routes)) {
    for (const route of routes) {
      for (const step of route.steps || []) {
        if (step.type) pushCustom(step.type, prettifyTypeSlug(step.type));
      }
    }
  }

  return options;
}

/**
 * Adds a custom type label if it is non-empty and does not collide with an existing
 * built-in or custom type (by slug). Always returns the resolved slug and label.
 */
export function addCustomType(
  existing: string[] | undefined,
  rawLabel: string,
): { list: string[]; value: ItemType; label: string; added: boolean } {
  const cleanList = Array.isArray(existing)
    ? existing.map((t) => String(t).trim()).filter(Boolean)
    : [];
  const label = rawLabel.trim();
  const slug = slugifyTypeValue(label);
  if (!label || !slug) {
    return { list: cleanList, value: 'otro', label: 'Otro', added: false };
  }
  if (BUILT_IN_TYPE_LABELS[slug]) {
    return {
      list: cleanList,
      value: slug,
      label: BUILT_IN_TYPE_LABELS[slug],
      added: false,
    };
  }
  const existingMatch = cleanList.find((item) => slugifyTypeValue(item) === slug);
  if (existingMatch) {
    return {
      list: cleanList,
      value: slug,
      label: existingMatch,
      added: false,
    };
  }
  return {
    list: [...cleanList, label],
    value: slug,
    label,
    added: true,
  };
}

/**
 * Filters a raw list of custom type labels from Sheets/storage, removing blanks,
 * duplicates by slug, and built-in type names.
 */
export function sanitizeCustomTypes(rawList: string[]): string[] {
  const seen = new Set<string>(BUILT_IN_TYPE_SLUGS);
  const result: string[] = [];
  for (const raw of rawList) {
    const label = String(raw ?? '').trim();
    if (!label) continue;
    const slug = slugifyTypeValue(label);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    result.push(label);
  }
  return result;
}

/**
 * Returns the display subcategory for an item.
 * Falls back to the item's type label (e.g. "Poema", "Libro", or custom type) when untagged
 * so every item remains reachable from the subcategory tabs.
 */
export function getItemSubcategoryLabel(
  item: Pick<LearningItem, 'subcategory' | 'type'>,
  customTypes?: string[],
): string {
  const custom = (item.subcategory || '').trim();
  if (custom) return custom;
  return getTypeLabel(item.type, customTypes);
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
  customTypes?: string[],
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
    pushUnique(getItemSubcategoryLabel(item, customTypes));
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
  customTypes?: string[],
): boolean {
  if (area !== 'todas' && item.area.trim().toLowerCase() !== area.trim().toLowerCase()) {
    return false;
  }
  if (subcategory !== 'todas') {
    const label = getItemSubcategoryLabel(item, customTypes);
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
