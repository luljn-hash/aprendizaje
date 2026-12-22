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

/**
 * Returns sorted unique subcategory tab labels for items belonging to the given area.
 * Uses case-insensitive deduplication while preserving the user's preferred casing.
 */
export function getSubcategoriesForArea(items: LearningItem[], area: string): string[] {
  const target = area.trim().toLowerCase();
  if (!target || target === 'todas') return [];
  const seen = new Set<string>();
  const labels: string[] = [];

  for (const item of items) {
    if (item.area.trim().toLowerCase() !== target) continue;
    const label = getItemSubcategoryLabel(item);
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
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
