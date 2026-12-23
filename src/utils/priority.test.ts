import test from 'node:test';
import assert from 'node:assert/strict';
import {
  moveItemInVisibleList,
  reorderItemIds,
  sortItemsByPriority,
} from './priority';
import {
  CORPORAL_STAGES,
  COGNITIVE_STAGES,
  getEffectiveLearningMode,
  getNextProgressStage,
  getProgressStage,
} from './progressStages';
import { selectTodayItems } from './spacedRepetition';
import {
  deserializeDataFromSheets,
  mergeSyncData,
  serializeDataForSheets,
} from './sheetsSync';
import { buildSeedData } from '../data/seedData';
import { type LearningItem } from '../types';

function makeItem(overrides: Partial<LearningItem> = {}): LearningItem {
  return {
    id: 'i1',
    title: 'Alpha',
    type: 'otro',
    area: 'Otro',
    status: 'activo',
    difficulty: 2,
    why: '',
    doneDefinition: '',
    createdAt: '2026-12-01',
    progress: 0,
    nextStep: '',
    notes: '',
    reviewStage: 0,
    goodReviewStreak: 0,
    reviewHistory: [],
    ...overrides,
  };
}

test('sortItemsByPriority and reorderItemIds preserve hidden items accurately', () => {
  const items = [
    makeItem({ id: 'a', title: 'Alpha' }),
    makeItem({ id: 'b', title: 'Beta' }),
    makeItem({ id: 'c', title: 'Gamma' }),
    makeItem({ id: 'd', title: 'Delta' }),
  ];

  const sortedDefault = sortItemsByPriority(items, []);
  assert.deepEqual(
    sortedDefault.map((i) => i.id),
    ['a', 'b', 'd', 'c'],
  );

  // Move 'c' onto 'a' position while keeping 'b' and 'd' intact
  const reordered = reorderItemIds(['a', 'b', 'd', 'c'], ['a', 'b', 'c', 'd'], 'c', 'a');
  assert.deepEqual(reordered, ['c', 'a', 'b', 'd']);

  // Move 'd' up one step inside visible subset ['c', 'd']
  const movedVisible = moveItemInVisibleList(
    reordered,
    ['a', 'b', 'c', 'd'],
    ['c', 'd'],
    'd',
    -1,
  );
  assert.deepEqual(movedVisible, ['d', 'c', 'a', 'b']);

  const sorted = sortItemsByPriority(items, movedVisible);
  assert.deepEqual(
    sorted.map((i) => i.id),
    ['d', 'c', 'a', 'b'],
  );
});

test('selectTodayItems honors explicit itemOrder priority for active items', () => {
  const items = [
    makeItem({ id: 'a1', title: 'Primero', status: 'activo', lastActivityDate: '2026-12-23' }),
    makeItem({ id: 'a2', title: 'Segundo', status: 'activo' }),
    makeItem({ id: 'a3', title: 'Tercero', status: 'activo' }),
    makeItem({ id: 'a4', title: 'Cuarto', status: 'activo' }),
  ];

  const picked = selectTodayItems(items, '2026-12-23', 3, ['a4', 'a1', 'a3', 'a2']);
  assert.deepEqual(
    picked.displayedActive.map((i) => i.id),
    ['a4', 'a1', 'a3'],
  );
  assert.equal(picked.hiddenCount, 1);
});

test('corporal and cognitivo scales map cleanly and infer smart defaults', () => {
  assert.deepEqual(
    COGNITIVE_STAGES.map((s) => s.label),
    ['Sintiendo', 'Deconstruyendo', 'Deconstruído', 'Entendido sin ver', 'Memorizado'],
  );
  assert.deepEqual(
    CORPORAL_STAGES.map((s) => s.label),
    ['Explorando', 'Consciente', 'Fluido', 'Memoria corporal', 'Integrado a la vida'],
  );

  assert.equal(getEffectiveLearningMode({ type: 'cuerpo' }), 'corporal');
  assert.equal(getEffectiveLearningMode({ type: 'danza' }), 'corporal');
  assert.equal(getEffectiveLearningMode({ type: 'poema' }), 'cognitivo');
  assert.equal(
    getEffectiveLearningMode({ type: 'cuerpo', learningMode: 'cognitivo' }),
    'cognitivo',
  );
  assert.equal(
    getEffectiveLearningMode({ type: 'poema', learningMode: 'corporal' }),
    'corporal',
  );

  assert.equal(getProgressStage(75, 'corporal').label, 'Memoria corporal');
  assert.equal(getProgressStage(100, 'corporal').label, 'Integrado a la vida');
  assert.equal(getNextProgressStage(75, 'corporal').label, 'Integrado a la vida');
});

test('itemOrder and modos_aprendizaje round-trip through Google Sheets Ajustes tab', () => {
  const seed = buildSeedData('2026-12-23');
  seed.settings.itemOrder = ['seed-danza-active', 'seed-poema-active'];
  seed.settings.orderUpdatedAt = '2026-12-23T08:00:00.000Z';
  seed.items = seed.items.map((item) =>
    item.id === 'seed-poema-active' ? { ...item, learningMode: 'corporal' } : item,
  );

  const payload = serializeDataForSheets(seed);
  const orderRow = payload.ajustes?.find((r) => r.clave === 'itemOrder');
  const modesRow = payload.ajustes?.find((r) => r.clave === 'modos_aprendizaje');
  assert.equal(orderRow?.valor, 'seed-danza-active,seed-poema-active');
  assert.equal(modesRow?.valor, 'seed-poema-active:corporal');

  const restored = deserializeDataFromSheets(payload, seed.settings);
  assert.deepEqual(restored.settings.itemOrder, ['seed-danza-active', 'seed-poema-active']);
  assert.equal(
    restored.items.find((i) => i.id === 'seed-poema-active')?.learningMode,
    'corporal',
  );

  // Merge preserves newer local itemOrder
  const localNewer = {
    ...seed,
    settings: {
      ...seed.settings,
      itemOrder: ['seed-poema-active', 'seed-danza-active'],
      orderUpdatedAt: '2026-12-23T09:00:00.000Z',
    },
  };
  const merged = mergeSyncData(localNewer, restored);
  assert.deepEqual(merged.settings.itemOrder, ['seed-poema-active', 'seed-danza-active']);
});
