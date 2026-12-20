import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deserializeDataFromSheets,
  mergeSyncData,
  serializeDataForSheets,
  validateSheetsUrl,
} from './sheetsSync';
import { buildSeedData } from '../data/seedData';

test('validateSheetsUrl accepts valid https Apps Script Web App URLs only', () => {
  assert.equal(validateSheetsUrl('').ok, false);
  assert.equal(validateSheetsUrl('http://script.google.com/macros/s/abc/exec').ok, false);
  assert.equal(validateSheetsUrl('https://evil.example.com/macros/s/abc/exec').ok, false);
  const ok = validateSheetsUrl('https://script.google.com/macros/s/AKfycb123/exec');
  assert.equal(ok.ok, true);
});

test('serializeDataForSheets and deserializeDataFromSheets round-trip cleanly', () => {
  const seed = buildSeedData('2026-12-20');
  const serialized = serializeDataForSheets(seed);
  const restored = deserializeDataFromSheets(serialized, seed.settings);

  assert.equal(restored.items.length, seed.items.length);
  assert.equal(restored.routes.length, seed.routes.length);

  const dominated = restored.items.find((i) => i.id === 'seed-dominado-1');
  assert.ok(dominated);
  assert.equal(dominated.reviewHistory.length, 5);
  assert.equal(dominated.status, 'dominado');

  const book = restored.items.find((i) => i.id === 'seed-libro-active');
  assert.ok(book);
  assert.equal(book.currentPage, 214);
  assert.equal(book.totalPages, 840);
});

test('deserializeDataFromSheets handles hand-added Google Sheets rows with just titulo and area', () => {
  const seed = buildSeedData('2026-12-20');
  const restored = deserializeDataFromSheets(
    {
      inventario: [{ titulo: 'Pedro Páramo', area: 'Lectura', tipo: 'libro' }],
      repasos: [],
      rutas: [],
    },
    seed.settings,
  );
  assert.equal(restored.items.length, 1);
  assert.equal(restored.items[0].title, 'Pedro Páramo');
  assert.equal(restored.items[0].status, 'pausado');
  assert.equal(restored.items[0].type, 'libro');
  assert.ok(restored.items[0].id);
});

test('mergeSyncData combines local and remote items and keeps fresher version', () => {
  const local = buildSeedData('2026-12-20');
  const remoteBase = buildSeedData('2026-12-20');

  // Local advanced book on 2026-12-20
  local.items = local.items.map((i) =>
    i.id === 'seed-libro-active'
      ? { ...i, currentPage: 300, progress: 36, lastActivityDate: '2026-12-20' }
      : i,
  );

  // Remote has a brand new book added straight in Google Sheets
  remoteBase.items.push({
    id: 'sheet-only-1',
    title: 'El llano en llamas',
    type: 'libro',
    area: 'Lectura',
    status: 'pausado',
    difficulty: 2,
    why: '',
    doneDefinition: '',
    createdAt: '2026-12-20',
    progress: 0,
    nextStep: '',
    notes: '',
    reviewStage: 0,
    goodReviewStreak: 0,
    reviewHistory: [],
  });

  const merged = mergeSyncData(local, {
    items: remoteBase.items,
    routes: remoteBase.routes,
    settings: remoteBase.settings,
  });

  const book = merged.items.find((i) => i.id === 'seed-libro-active');
  assert.equal(book?.currentPage, 300);

  const fromSheet = merged.items.find((i) => i.id === 'sheet-only-1');
  assert.ok(fromSheet);
  assert.equal(fromSheet.title, 'El llano en llamas');
});

test('computeSyncFingerprint ignores local-only fields and detects real content changes', async () => {
  const { computeSyncFingerprint } = await import('./sheetsSync');
  const base = buildSeedData('2026-12-20');
  const fpBase = computeSyncFingerprint(base);

  const uiOnlyChanged = {
    ...base,
    settings: {
      ...base.settings,
      theme: 'light' as const,
      lastSyncedAt: '2026-12-20T12:00:00.000Z',
      sheetsWebAppUrl: 'https://script.google.com/macros/s/abc/exec',
      autoSyncEnabled: false,
    },
  };
  assert.equal(computeSyncFingerprint(uiOnlyChanged), fpBase);

  const contentChanged = {
    ...base,
    items: base.items.map((i) =>
      i.id === 'seed-libro-active' ? { ...i, currentPage: 250, progress: 30 } : i,
    ),
  };
  assert.notEqual(computeSyncFingerprint(contentChanged), fpBase);
});

test('mergeSyncData keeps locally released items deleted and propagates tombstones via Sheets', () => {
  const remote = buildSeedData('2026-12-20');
  const local = buildSeedData('2026-12-20');

  // Target item exists on Google Sheets, user clicked "Soltar" locally
  const targetId = remote.items.find((i) => i.title.includes('Canto'))?.id;
  assert.ok(targetId);

  local.items = local.items.filter((i) => i.id !== targetId);
  local.settings.deletedItemIds = [targetId];

  const merged = mergeSyncData(local, {
    items: remote.items,
    routes: remote.routes,
    settings: remote.settings,
  });

  // Must NOT resurrect the released item
  assert.equal(merged.items.some((i) => i.id === targetId), false);
  assert.ok(merged.settings.deletedItemIds?.includes(targetId));

  // Round-trip through Sheets payload -> second device must also delete it
  const payload = serializeDataForSheets(merged);
  const secondDevice = buildSeedData('2026-12-20');
  const restored = deserializeDataFromSheets(payload, secondDevice.settings);
  const mergedSecond = mergeSyncData(secondDevice, restored);

  assert.equal(mergedSecond.items.some((i) => i.id === targetId), false);
  assert.ok(mergedSecond.settings.deletedItemIds?.includes(targetId));
});
