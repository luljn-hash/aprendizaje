import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getItemSubcategoryLabel,
  getSubcategoriesForArea,
  matchesCategoryFilter,
} from './categories';
import { rowToLearningItem } from './importers';
import { deserializeDataFromSheets, serializeDataForSheets } from './sheetsSync';
import { buildSeedData } from '../data/seedData';

test('getSubcategoriesForArea lists sorted unique subcategories and falls back to type label', () => {
  const seed = buildSeedData('2026-12-22');
  const ptSubs = getSubcategoriesForArea(seed.items, 'Portugués');
  assert.deepEqual(ptSubs, ['Poemas', 'Vocabulario']);

  const danzaSubs = getSubcategoriesForArea(seed.items, 'Danza');
  assert.deepEqual(danzaSubs, ['Piso y espirales']);

  // Untagged item falls back to type label cleanly
  const fallback = getItemSubcategoryLabel({ type: 'poema', subcategory: '' });
  assert.equal(fallback, 'Poema');
});

test('matchesCategoryFilter filters accurately by area and subcategory', () => {
  const seed = buildSeedData('2026-12-22');
  const ptPoemas = seed.items.filter((i) =>
    matchesCategoryFilter(i, 'Portugués', 'Poemas'),
  );
  assert.equal(ptPoemas.length, 2);
  assert.ok(ptPoemas.every((i) => i.area === 'Portugués' && i.subcategory === 'Poemas'));

  const ptAll = seed.items.filter((i) =>
    matchesCategoryFilter(i, 'Portugués', 'todas'),
  );
  assert.equal(ptAll.length, 3);
});

test('subcategoria round-trips through Google Sheets serialization and row import', () => {
  const seed = buildSeedData('2026-12-22');
  const payload = serializeDataForSheets(seed);
  const restored = deserializeDataFromSheets(payload, seed.settings);

  const tabacaria = restored.items.find((i) => i.id === 'seed-poema-active');
  assert.equal(tabacaria?.subcategory, 'Poemas');

  const danza = restored.items.find((i) => i.id === 'seed-danza-active');
  assert.equal(danza?.subcategory, 'Piso y espirales');

  const customRow = rowToLearningItem({
    titulo: 'Taller de improvisación',
    area: 'Danza',
    subcategoria: 'Contemporáneo',
    tipo: 'danza',
  });
  assert.equal(customRow?.subcategory, 'Contemporáneo');
});
