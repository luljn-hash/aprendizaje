import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  applyReviewRating,
  calculateBookProgress,
  canActivateItem,
  getOldItemCandidates,
  getWaitingDaysLeft,
  getWeekActivity,
  isDueForReview,
  isWaitingRoomReady,
  pickOldItemToRemember,
  scheduleInitialReview,
  selectTodayItems,
} from './spacedRepetition';
import {
  PROGRESS_STAGES,
  getNextProgressStage,
  getProgressStage,
  stageIndexToProgress,
} from './progressStages';
import { type LearningItem } from '../types';

function makeItem(overrides: Partial<LearningItem> = {}): LearningItem {
  return {
    id: 'test-1',
    title: 'Poema de prueba',
    type: 'poema',
    area: 'Portugués',
    status: 'activo',
    difficulty: 2,
    why: 'Gusto',
    doneDefinition: 'Recitarlo',
    createdAt: '2026-12-10',
    progress: 0,
    nextStep: 'Leerlo',
    notes: '',
    reviewStage: 0,
    goodReviewStreak: 0,
    reviewHistory: [],
    ...overrides,
  };
}

test('scheduleInitialReview schedules 1 day later', () => {
  const res = scheduleInitialReview('2026-12-20');
  assert.equal(res.reviewStage, 0);
  assert.equal(res.nextReviewDate, '2026-12-21');
  assert.equal(res.goodReviewStreak, 0);
});

test('applyReviewRating progresses through 1, 3, 7, 21, 60, 180 and graduates to dominado', () => {
  const r1 = applyReviewRating(0, 0, 'bien', '2026-12-20');
  assert.equal(r1.reviewStage, 1);
  assert.equal(r1.intervalDays, 3);
  assert.equal(r1.nextReviewDate, addDays('2026-12-20', 3));
  assert.equal(r1.graduated, false);

  const r2 = applyReviewRating(r1.reviewStage, r1.goodReviewStreak, 'bien', '2026-12-23');
  assert.equal(r2.intervalDays, 7);

  const r3 = applyReviewRating(r2.reviewStage, r2.goodReviewStreak, 'bien', '2026-12-30');
  assert.equal(r3.intervalDays, 21);

  const r4 = applyReviewRating(r3.reviewStage, r3.goodReviewStreak, 'bien', '2027-01-20');
  assert.equal(r4.intervalDays, 60);

  const r5 = applyReviewRating(r4.reviewStage, r4.goodReviewStreak, 'bien', '2027-03-21');
  assert.equal(r5.intervalDays, 180);

  const r6 = applyReviewRating(r5.reviewStage, r5.goodReviewStreak, 'bien', '2027-09-17');
  assert.equal(r6.graduated, true);
  assert.equal(r6.nextStatus, 'dominado');
  assert.equal(r6.nextReviewDate, undefined);
});

test('applyReviewRating handles dude and olvide gently', () => {
  const dude = applyReviewRating(2, 2, 'dude', '2026-12-20');
  assert.equal(dude.reviewStage, 2);
  assert.equal(dude.intervalDays, 7);
  assert.equal(dude.goodReviewStreak, 0);

  const olvide = applyReviewRating(3, 3, 'olvide', '2026-12-20');
  assert.equal(olvide.reviewStage, 0);
  assert.equal(olvide.intervalDays, 1);
  assert.equal(olvide.nextReviewDate, '2026-12-21');
  assert.equal(olvide.goodReviewStreak, 0);
});

test('waiting room countdown enforces 7-day wait', () => {
  const waiting = makeItem({ status: 'sala_espera', createdAt: '2026-12-17', waitingUntil: '2026-12-24' });
  assert.equal(getWaitingDaysLeft(waiting, '2026-12-20'), 4);
  assert.equal(isWaitingRoomReady(waiting, '2026-12-20'), false);

  assert.equal(getWaitingDaysLeft(waiting, '2026-12-24'), 0);
  assert.equal(isWaitingRoomReady(waiting, '2026-12-24'), true);
});

test('selectTodayItems caps visible items at 3 and prioritizes due reviews', () => {
  const items = [
    makeItem({ id: 'a1', status: 'activo' }),
    makeItem({ id: 'a2', status: 'activo' }),
    makeItem({ id: 'a3', status: 'activo' }),
    makeItem({ id: 'r1', status: 'terminado', nextReviewDate: '2026-12-20' }),
    makeItem({ id: 'r2', status: 'terminado', nextReviewDate: '2026-12-19' }),
  ];

  const selection = selectTodayItems(items, '2026-12-20', 3);
  assert.equal(selection.displayedReviews.length, 2);
  assert.equal(selection.displayedActive.length, 1);
  assert.equal(selection.hiddenCount, 2);
  assert.equal(isDueForReview(items[3], '2026-12-20'), true);
});

test('canActivateItem respects activeLimit', () => {
  const five = Array.from({ length: 5 }, (_, i) => makeItem({ id: `a${i}`, status: 'activo' }));
  assert.equal(canActivateItem(five, 5), false);
  assert.equal(canActivateItem(five, 6), true);
});

test('getWeekActivity counts active days without breaking streaks', () => {
  const res = getWeekActivity(['2026-12-14', '2026-12-18', '2026-12-20'], '2026-12-20');
  assert.equal(res.days.length, 7);
  assert.equal(res.activeCount, 3);
  assert.equal(res.days[6].isToday, true);
});

test('calculateBookProgress clamps safely', () => {
  assert.equal(calculateBookProgress(210, 840), 25);
  assert.equal(calculateBookProgress(900, 840), 100);
  assert.equal(calculateBookProgress(10, 0), 0);
});

test('progress stages map cleanly across all 5 labels', () => {
  assert.deepEqual(
    PROGRESS_STAGES.map((s) => s.label),
    ['Sintiendo', 'Deconstruyendo', 'Deconstruído', 'Entendido sin ver', 'Memorizado'],
  );
  assert.equal(getProgressStage(0).label, 'Sintiendo');
  assert.equal(getProgressStage(20).label, 'Deconstruyendo');
  assert.equal(getProgressStage(45).label, 'Deconstruído');
  assert.equal(getProgressStage(75).label, 'Entendido sin ver');
  assert.equal(getProgressStage(100).label, 'Memorizado');

  assert.equal(stageIndexToProgress(2), 50);
  assert.equal(getNextProgressStage(0).label, 'Deconstruyendo');
  assert.equal(getNextProgressStage(75).label, 'Memorizado');
  assert.equal(getNextProgressStage(100).label, 'Memorizado');
});

test('getOldItemCandidates and pickOldItemToRemember order by age and skip active/due items', () => {
  const items = [
    makeItem({ id: 'active-old', status: 'activo', createdAt: '2025-01-01' }),
    makeItem({ id: 'waiting-old', status: 'sala_espera', createdAt: '2025-01-01' }),
    makeItem({ id: 'due-review', status: 'terminado', createdAt: '2025-01-01', nextReviewDate: '2026-12-20' }),
    makeItem({ id: 'old-paused', status: 'pausado', createdAt: '2026-06-01' }),
    makeItem({ id: 'newer-paused', status: 'pausado', createdAt: '2026-12-10' }),
    makeItem({ id: 'old-done', status: 'dominado', createdAt: '2026-01-01', lastActivityDate: '2026-08-01' }),
  ];

  const candidates = getOldItemCandidates(items, '2026-12-22');
  assert.deepEqual(
    candidates.map((c) => c.item.id),
    ['old-paused', 'old-done', 'newer-paused'],
  );
  assert.ok(candidates[0].ageDays > candidates[1].ageDays);
  assert.ok(candidates[1].ageDays > candidates[2].ageDays);

  const first = pickOldItemToRemember(items, '2026-12-22', 0);
  const second = pickOldItemToRemember(items, '2026-12-22', 1);
  assert.ok(first && second);
  assert.equal(first.totalCandidates, 3);
  assert.notEqual(first.item.id, second.item.id);
});
