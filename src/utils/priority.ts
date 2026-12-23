import { type LearningItem } from '../types';

/**
 * Builds a complete, deduplicated list of item IDs preserving existing priority order
 * and appending any newly created or unranked items cleanly at the end.
 */
export function buildFullOrder(
  currentOrder: string[] | undefined,
  allItemIds: string[],
): string[] {
  const validSet = new Set(allItemIds);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const id of currentOrder || []) {
    if (!validSet.has(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  for (const id of allItemIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

/**
 * Sorts items according to their explicit priority order.
 * Ranked items appear first in order; unranked items follow alphabetically by title.
 */
export function sortItemsByPriority(
  items: LearningItem[],
  itemOrder: string[] | undefined,
): LearningItem[] {
  const rank = new Map<string, number>();
  (itemOrder || []).forEach((id, idx) => rank.set(id, idx));

  return [...items].sort((a, b) => {
    const aRank = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
    const bRank = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
    if (aRank !== bRank) return aRank - bRank;
    return a.title.localeCompare(b.title, 'es');
  });
}

/**
 * Reorders `draggedId` to take the position of `targetId` inside the full item order.
 * Non-visible (filtered-out) items keep their exact relative positions.
 */
export function reorderItemIds(
  currentOrder: string[] | undefined,
  allItemIds: string[],
  draggedId: string,
  targetId: string,
): string[] {
  if (draggedId === targetId) return buildFullOrder(currentOrder, allItemIds);
  const full = buildFullOrder(currentOrder, allItemIds);
  const fromIdx = full.indexOf(draggedId);
  const toIdx = full.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1) return full;
  const next = [...full];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

/**
 * Moves an item one step up (-1) or down (+1) relative to the currently visible list.
 */
export function moveItemInVisibleList(
  currentOrder: string[] | undefined,
  allItemIds: string[],
  visibleIds: string[],
  itemId: string,
  direction: -1 | 1,
): string[] {
  const visIdx = visibleIds.indexOf(itemId);
  const targetVisIdx = visIdx + direction;
  if (visIdx === -1 || targetVisIdx < 0 || targetVisIdx >= visibleIds.length) {
    return buildFullOrder(currentOrder, allItemIds);
  }
  return reorderItemIds(currentOrder, allItemIds, itemId, visibleIds[targetVisIdx]);
}
