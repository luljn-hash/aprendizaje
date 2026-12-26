import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCustomType,
  formatSubcategoriesMap,
  getItemSubcategoryLabel,
  getSubcategoriesForArea,
  getTypeLabel,
  getTypeOptions,
  inferItemTypeForArea,
  matchesCategoryFilter,
  normalizeItemType,
  parseSubcategoriesMap,
  sanitizeCustomTypes,
  slugifyTypeValue,
} from './categories';
import { rowToLearningItem } from './importers';
import {
  deserializeDataFromSheets,
  mergeSyncData,
  serializeDataForSheets,
} from './sheetsSync';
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

test('getSubcategoriesForArea merges user-created subcategories case-insensitively', () => {
  const seed = buildSeedData('2026-12-22');
  const customMap = {
    portugués: ['poemas', 'Clases', 'Canciones'],
    Cocina: ['Postres'],
  };
  assert.deepEqual(getSubcategoriesForArea(seed.items, 'Portugués', customMap), [
    'Canciones',
    'Clases',
    'Poemas',
    'Vocabulario',
  ]);
  assert.deepEqual(getSubcategoriesForArea(seed.items, 'Cocina', customMap), ['Postres']);
});

test('formatSubcategoriesMap and parseSubcategoriesMap round-trip cleanly', () => {
  const formatted = formatSubcategoriesMap({
    Portugués: ['Poemas', 'Clases', 'poemas'],
    Danza: ['Piso y espirales', 'Contemporáneo'],
    Vacía: [],
  });
  assert.equal(
    formatted,
    'Portugués: Poemas, Clases | Danza: Piso y espirales, Contemporáneo',
  );
  const parsed = parseSubcategoriesMap(formatted);
  assert.deepEqual(parsed, {
    Portugués: ['Poemas', 'Clases'],
    Danza: ['Piso y espirales', 'Contemporáneo'],
  });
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

test('subcategoria and Ajustes subcategorias round-trip and respect Sheets hand-edits', () => {
  const seed = buildSeedData('2026-12-22');
  seed.settings.subcategoriesByArea = {
    Portugués: ['Clases', 'Poemas'],
    Cocina: ['Postres'],
  };
  seed.settings.areasUpdatedAt = '2026-12-22T10:00:00.000Z';

  const payload = serializeDataForSheets(seed);
  const subRow = payload.ajustes?.find((r) => r.clave === 'subcategorias');
  assert.equal(subRow?.valor, 'Portugués: Clases, Poemas | Cocina: Postres');

  const restored = deserializeDataFromSheets(payload, seed.settings);
  assert.deepEqual(restored.settings.subcategoriesByArea, {
    Portugués: ['Clases', 'Poemas'],
    Cocina: ['Postres'],
  });

  // Hand-edit in Google Sheets (same or empty timestamp) wins over local
  const editedRemote = deserializeDataFromSheets(
    {
      ...payload,
      ajustes: (payload.ajustes || []).map((r) =>
        r.clave === 'subcategorias'
          ? { ...r, valor: 'Portugués: Clases, Poemas, podcasts' }
          : r.clave === 'areasUpdatedAt'
            ? { ...r, valor: '2026-12-22T10:00:00.000Z' }
            : r,
      ),
    },
    seed.settings,
  );
  const merged = mergeSyncData(seed, editedRemote);
  assert.deepEqual(merged.settings.subcategoriesByArea, {
    Portugués: ['Clases', 'Poemas', 'podcasts'],
  });

  // Newer local edit wins over older remote
  const localNewer = {
    ...seed,
    settings: {
      ...seed.settings,
      subcategoriesByArea: { Cocina: ['Panadería'] },
      areasUpdatedAt: '2026-12-22T12:00:00.000Z',
    },
  };
  const mergedLocalWins = mergeSyncData(localNewer, editedRemote);
  assert.deepEqual(mergedLocalWins.settings.subcategoriesByArea, {
    Cocina: ['Panadería'],
  });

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

test('inferItemTypeForArea suggests smart item type from active category and subcategory', () => {
  assert.equal(inferItemTypeForArea('Portugués', 'Poemas'), 'poema');
  assert.equal(inferItemTypeForArea('Portugués'), 'idioma');
  assert.equal(inferItemTypeForArea('Danza', 'Piso y espirales'), 'danza');
  assert.equal(inferItemTypeForArea('Lectura', 'Novela'), 'libro');
  assert.equal(inferItemTypeForArea('Cuerpo'), 'cuerpo');
  assert.equal(inferItemTypeForArea('Cocina'), 'otro');
});

test('custom item types slugify, deduplicate, resolve labels, and preserve on import', () => {
  assert.equal(slugifyTypeValue('Artículo corto'), 'articulo_corto');
  assert.equal(normalizeItemType('Podcast'), 'podcast');
  assert.equal(normalizeItemType(''), 'otro');

  const added1 = addCustomType([], 'Ensayo');
  assert.equal(added1.added, true);
  assert.equal(added1.value, 'ensayo');
  assert.equal(added1.label, 'Ensayo');
  assert.deepEqual(added1.list, ['Ensayo']);

  const addedDup = addCustomType(added1.list, 'ensayo');
  assert.equal(addedDup.added, false);
  assert.deepEqual(addedDup.list, ['Ensayo']);

  const addedBuiltIn = addCustomType(added1.list, 'Libro');
  assert.equal(addedBuiltIn.added, false);
  assert.equal(addedBuiltIn.value, 'libro');
  assert.deepEqual(addedBuiltIn.list, ['Ensayo']);

  const sanitized = sanitizeCustomTypes(['Podcast', 'libro', 'podcast', 'Artículo corto', '  ']);
  assert.deepEqual(sanitized, ['Podcast', 'Artículo corto']);

  assert.equal(getTypeLabel('articulo_corto', sanitized), 'Artículo corto');
  assert.equal(getTypeLabel('video_ensayo', sanitized), 'Video ensayo');
  assert.equal(getItemSubcategoryLabel({ type: 'podcast', subcategory: '' }, sanitized), 'Podcast');

  const opts = getTypeOptions(sanitized, [{ type: 'taller' }]);
  assert.ok(opts.some((o) => o.value === 'podcast' && o.label === 'Podcast' && o.isCustom));
  assert.ok(opts.some((o) => o.value === 'taller' && o.label === 'Taller' && o.isCustom));

  const imported = rowToLearningItem({
    titulo: 'Episodio sobre Pessoa',
    area: 'Portugués',
    tipo: 'Podcast',
  });
  assert.equal(imported?.type, 'podcast');
});
