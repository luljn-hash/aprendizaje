import {
  type LearningItem,
  type LearningRoute,
  REVIEW_INTERVALS,
  type ReviewRating,
  WAITING_ROOM_DAYS,
} from '../types';

export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateStr: string, days: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return formatLocalDate(d);
}

export function daysBetween(fromStr: string, toStr: string): number {
  const from = parseLocalDate(fromStr);
  const to = parseLocalDate(toStr);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((to.getTime() - from.getTime()) / msPerDay);
}

export function computeWaitingUntil(createdAt: string): string {
  return addDays(createdAt, WAITING_ROOM_DAYS);
}

export function getWaitingDaysLeft(item: Pick<LearningItem, 'createdAt' | 'waitingUntil'>, today: string): number {
  const until = item.waitingUntil || computeWaitingUntil(item.createdAt);
  const diff = daysBetween(today, until);
  return Math.max(0, diff);
}

export function isWaitingRoomReady(item: Pick<LearningItem, 'status' | 'createdAt' | 'waitingUntil'>, today: string): boolean {
  if (item.status !== 'sala_espera') return false;
  return getWaitingDaysLeft(item, today) === 0;
}

export function isDueForReview(item: LearningItem, today: string): boolean {
  if (item.status !== 'terminado' || !item.nextReviewDate) return false;
  return item.nextReviewDate <= today;
}

export function scheduleInitialReview(today: string): {
  reviewStage: number;
  nextReviewDate: string;
  goodReviewStreak: number;
} {
  return {
    reviewStage: 0,
    nextReviewDate: addDays(today, REVIEW_INTERVALS[0]),
    goodReviewStreak: 0,
  };
}

export interface ReviewOutcome {
  reviewStage: number;
  nextReviewDate?: string;
  goodReviewStreak: number;
  intervalDays: number;
  graduated: boolean;
  nextStatus: 'terminado' | 'dominado';
}

export function applyReviewRating(
  currentStage: number,
  currentStreak: number,
  rating: ReviewRating,
  today: string,
): ReviewOutcome {
  const clampedStage = Math.max(0, Math.min(currentStage, REVIEW_INTERVALS.length - 1));

  if (rating === 'olvide') {
    const intervalDays = REVIEW_INTERVALS[0];
    return {
      reviewStage: 0,
      nextReviewDate: addDays(today, intervalDays),
      goodReviewStreak: 0,
      intervalDays,
      graduated: false,
      nextStatus: 'terminado',
    };
  }

  if (rating === 'dude') {
    const intervalDays = clampedStage === 0 ? 2 : REVIEW_INTERVALS[clampedStage];
    return {
      reviewStage: clampedStage,
      nextReviewDate: addDays(today, intervalDays),
      goodReviewStreak: 0,
      intervalDays,
      graduated: false,
      nextStatus: 'terminado',
    };
  }

  // rating === 'bien'
  const newStreak = currentStreak + 1;
  const completedFinalStage = clampedStage >= REVIEW_INTERVALS.length - 1;

  if (completedFinalStage || newStreak >= REVIEW_INTERVALS.length) {
    return {
      reviewStage: REVIEW_INTERVALS.length - 1,
      nextReviewDate: undefined,
      goodReviewStreak: newStreak,
      intervalDays: REVIEW_INTERVALS[REVIEW_INTERVALS.length - 1],
      graduated: true,
      nextStatus: 'dominado',
    };
  }

  const nextStage = clampedStage + 1;
  const intervalDays = REVIEW_INTERVALS[nextStage];
  return {
    reviewStage: nextStage,
    nextReviewDate: addDays(today, intervalDays),
    goodReviewStreak: newStreak,
    intervalDays,
    graduated: false,
    nextStatus: 'terminado',
  };
}

export function getActiveCount(items: LearningItem[]): number {
  return items.filter((item) => item.status === 'activo').length;
}

export function canActivateItem(items: LearningItem[], activeLimit: number): boolean {
  return getActiveCount(items) < activeLimit;
}

export interface TodaySelection {
  displayedReviews: LearningItem[];
  displayedActive: LearningItem[];
  totalDueReviews: number;
  totalActive: number;
  hiddenCount: number;
}

/**
 * Selects at most 3 items for the calm "Hoy" screen:
 * prioritizes pending reviews first, then active items to advance.
 */
export function selectTodayItems(
  items: LearningItem[],
  today: string,
  maxItems = 3,
  itemOrder?: string[],
): TodaySelection {
  const dueReviews = items
    .filter((i) => isDueForReview(i, today))
    .sort((a, b) => (a.nextReviewDate || '').localeCompare(b.nextReviewDate || ''));

  const rank = new Map<string, number>();
  (itemOrder || []).forEach((id, idx) => rank.set(id, idx));

  const active = items
    .filter((i) => i.status === 'activo')
    .sort((a, b) => {
      const aRank = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
      const bRank = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
      if (aRank !== bRank) return aRank - bRank;
      // Fallback for unranked items: untouched today first, then earliest targetDate
      const aTouched = a.lastActivityDate === today ? 1 : 0;
      const bTouched = b.lastActivityDate === today ? 1 : 0;
      if (aTouched !== bTouched) return aTouched - bTouched;
      return (a.targetDate || '9999-12-31').localeCompare(b.targetDate || '9999-12-31');
    });

  const displayedReviews = dueReviews.slice(0, maxItems);
  const remainingSlots = Math.max(0, maxItems - displayedReviews.length);
  const displayedActive = active.slice(0, remainingSlots);
  const totalCount = dueReviews.length + active.length;
  const shownCount = displayedReviews.length + displayedActive.length;

  return {
    displayedReviews,
    displayedActive,
    totalDueReviews: dueReviews.length,
    totalActive: active.length,
    hiddenCount: Math.max(0, totalCount - shownCount),
  };
}

export interface WeekDayStatus {
  date: string;
  label: string;
  active: boolean;
  isToday: boolean;
}

/**
 * Returns the 7 days of the current week (Mon-Sun) and marks active dates.
 * No streak punishment, just calm presence.
 */
export function getWeekActivity(activeDates: string[], today: string): {
  days: WeekDayStatus[];
  activeCount: number;
} {
  const todayDate = parseLocalDate(today);
  const dayOfWeek = todayDate.getDay(); // 0=Sun, 1=Mon...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(todayDate);
  monday.setDate(todayDate.getDate() + diffToMonday);

  const labels = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const activeSet = new Set(activeDates);

  const days: WeekDayStatus[] = labels.map((label, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const date = formatLocalDate(d);
    return {
      date,
      label,
      active: activeSet.has(date),
      isToday: date === today,
    };
  });

  return {
    days,
    activeCount: days.filter((d) => d.active).length,
  };
}

export function getSuggestedNextStep(route: LearningRoute): LearningRoute['steps'][number] | null {
  const pending = route.steps.filter((s) => !s.completed);
  if (pending.length === 0) return null;
  return [...pending].sort((a, b) => a.difficulty - b.difficulty)[0];
}

export function calculateBookProgress(currentPage?: number, totalPages?: number): number {
  if (!totalPages || totalPages <= 0) return 0;
  const safeCurrent = Math.max(0, Math.min(currentPage || 0, totalPages));
  return Math.round((safeCurrent / totalPages) * 100);
}

export function formatShortDateEs(dateStr?: string): string {
  if (!dateStr) return 'Sin fecha';
  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

export function formatLongDateEs(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  const formatted = d.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function pickDailyEncouragement(today: string, list: string[]): string {
  const dayNum = parseLocalDate(today).getDate() + parseLocalDate(today).getMonth() * 31;
  return list[Math.abs(dayNum) % list.length];
}

export function generateId(prefix = 'item'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface OldRecallCandidate {
  item: LearningItem;
  ageDays: number;
  referenceDate: string;
  totalCandidates: number;
}

/**
 * Returns past items (pausado, terminado, dominado) not currently due for spaced review,
 * sorted from oldest untouched date to most recent.
 */
export function getOldItemCandidates(
  items: LearningItem[],
  today: string,
): Omit<OldRecallCandidate, 'totalCandidates'>[] {
  return items
    .filter(
      (i) =>
        (i.status === 'pausado' || i.status === 'terminado' || i.status === 'dominado') &&
        !isDueForReview(i, today),
    )
    .map((item) => {
      const referenceDate = item.lastActivityDate || item.completedAt || item.createdAt;
      const ageDays = Math.max(0, daysBetween(referenceDate, today));
      return { item, ageDays, referenceDate };
    })
    .sort((a, b) => {
      if (b.ageDays !== a.ageDays) return b.ageDays - a.ageDays;
      return a.item.id.localeCompare(b.item.id);
    });
}

function dailyHash(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Picks one past item for Hoy weighted by how old/untouched it is.
 * Older items get proportionally higher weight; skipOffset lets the user cycle to another one.
 */
export function pickOldItemToRemember(
  items: LearningItem[],
  today: string,
  skipOffset = 0,
): OldRecallCandidate | null {
  const candidates = getOldItemCandidates(items, today);
  if (candidates.length === 0) return null;

  const totalCandidates = candidates.length;
  // Build deterministic age-weighted order starting from the weighted daily pick
  const weights = candidates.map((c) => c.ageDays + 1);
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  const target = dailyHash(today) % totalWeight;
  let acc = 0;
  let baseIdx = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (target < acc) {
      baseIdx = i;
      break;
    }
  }

  const pickedIdx = (baseIdx + Math.max(0, skipOffset)) % totalCandidates;
  return {
    ...candidates[pickedIdx],
    totalCandidates,
  };
}

export function recordActiveDate(activeDates: string[], today: string): string[] {
  if (activeDates.includes(today)) return activeDates;
  return [...activeDates, today].slice(-90);
}
