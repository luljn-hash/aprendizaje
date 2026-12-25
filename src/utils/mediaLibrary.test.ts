import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSafeHref,
  computeMediaStats,
  deserializeMediaFromAjustes,
  filterAndSortMedia,
  getMediaStatusLabel,
  getRecallStage,
  getUnmirroredInventoryBooks,
  mergeMediaEntries,
  serializeMediaForAjustes,
  splitTitleAndCreator,
  syncBooksFromInventory,
} from './mediaLibrary';
import { type LearningItem, type MediaEntry } from '../types';

const sampleBook: MediaEntry = {
  id: 'b1',
  kind: 'libro',
  title: 'Los hermanos Karamazov',
  creator: 'Fiódor Dostoyevski',
  year: '1880',
  status: 'en_curso',
  recallLevel: 3,
  currentPage: 214,
  totalPages: 840,
  summary: 'Culpa y libertad.',
  writings: [
    { id: 'w1', title: 'Ensayo del Gran Inquisidor', url: 'https://ejemplo.com/ensayo', createdAt: '2026-12-20' },
  ],
  quotes: [
    { id: 'q1', text: 'Sobre todo, no te mientas a ti mismo.', page: '48', createdAt: '2026-12-18' },
  ],
  tags: ['Novela'],
  createdAt: '2026-12-01',
  sourceItemId: 'item-book-1',
};

const sampleMovie: MediaEntry = {
  id: 'm1',
  kind: 'pelicula',
  title: 'Con ánimo de amar',
  creator: 'Wong Kar-wai',
  year: '2000',
  status: 'terminado',
  recallLevel: 4,
  rating: 5,
  durationMin: 98,
  summary: 'Silencio y tiempo.',
  writings: [],
  quotes: [],
  tags: ['Drama'],
  createdAt: '2026-12-02',
};

const sampleMovie2: MediaEntry = {
  id: 'm2',
  kind: 'pelicula',
  title: 'La llegada',
  creator: 'Denis Villeneuve',
  year: '2016',
  status: 'terminado',
  recallLevel: 1,
  rating: 3.5,
  durationMin: 116,
  summary: 'Lenguaje circular.',
  writings: [],
  quotes: [],
  tags: ['Ciencia ficción'],
  createdAt: '2026-12-05',
};

test('recall stages and status labels are accurate for libros and peliculas', () => {
  assert.equal(getRecallStage(0).label, 'Casi nada');
  assert.equal(getRecallStage(4).label, 'Muy claro');
  assert.equal(getRecallStage(99).label, 'Muy claro');
  assert.equal(getMediaStatusLabel('terminado', 'libro'), 'Leído');
  assert.equal(getMediaStatusLabel('terminado', 'pelicula'), 'Vista');
  assert.equal(getMediaStatusLabel('en_curso', 'libro'), 'Leyendo');
  assert.equal(getMediaStatusLabel('por_ver', 'pelicula'), 'Por ver');
});

test('splitTitleAndCreator parses em-dash and hyphen separators cleanly', () => {
  assert.deepEqual(splitTitleAndCreator('Rayuela — Julio Cortázar'), {
    title: 'Rayuela',
    creator: 'Julio Cortázar',
  });
  assert.deepEqual(splitTitleAndCreator('Los hermanos Karamazov'), {
    title: 'Los hermanos Karamazov',
    creator: '',
  });
});

test('syncBooksFromInventory mirrors new books and preserves existing quotes/writings/recall', () => {
  const inventoryItems: LearningItem[] = [
    {
      id: 'item-book-1',
      title: 'Los hermanos Karamazov',
      type: 'libro',
      area: 'Lectura',
      status: 'activo',
      difficulty: 4,
      why: '',
      doneDefinition: '',
      createdAt: '2026-11-01',
      progress: 40,
      currentPage: 340,
      totalPages: 840,
      nextStep: '',
      notes: '',
      reviewStage: 0,
      goodReviewStreak: 0,
      reviewHistory: [],
    },
    {
      id: 'item-book-2',
      title: 'Pedro Páramo — Juan Rulfo',
      type: 'libro',
      area: 'Lectura',
      subcategory: 'Novela',
      status: 'pausado',
      difficulty: 3,
      why: '',
      doneDefinition: '',
      createdAt: '2026-11-10',
      progress: 0,
      currentPage: 0,
      totalPages: 132,
      nextStep: '',
      notes: 'Clásico breve.',
      reviewStage: 0,
      goodReviewStreak: 0,
      reviewHistory: [],
    },
  ];

  assert.equal(getUnmirroredInventoryBooks(inventoryItems, [sampleBook]).length, 1);

  const synced = syncBooksFromInventory(inventoryItems, [sampleBook], '2026-12-23');
  assert.equal(synced.addedCount, 1);
  assert.equal(synced.updatedCount, 1);

  const updated = synced.entries.find((e) => e.id === 'b1')!;
  assert.equal(updated.currentPage, 340);
  assert.equal(updated.quotes.length, 1);
  assert.equal(updated.writings.length, 1);
  assert.equal(updated.recallLevel, 3);

  const added = synced.entries.find((e) => e.sourceItemId === 'item-book-2')!;
  assert.equal(added.title, 'Pedro Páramo');
  assert.equal(added.creator, 'Juan Rulfo');
  assert.equal(added.status, 'pausado');
});

test('buildSafeHref allows https and bare domains while blocking dangerous schemes', () => {
  assert.equal(buildSafeHref('javascript:alert(1)'), null);
  assert.equal(buildSafeHref('data:text/html,hi'), null);
  assert.equal(buildSafeHref('not-a-url'), null);
  assert.equal(buildSafeHref('https://mis-notas.com/post'), 'https://mis-notas.com/post');
  assert.equal(buildSafeHref('mis-notas.com/post'), 'https://mis-notas.com/post');
});

test('filterAndSortMedia searches quotes and writings, filters rating/recall, and honors order', () => {
  const byQuote = filterAndSortMedia([sampleBook, sampleMovie], 'libro', {
    status: 'todos',
    query: 'mientas a ti mismo',
    recallFilter: 'todos',
    minRating: 0,
    sortBy: 'prioridad',
  });
  assert.equal(byQuote.length, 1);
  assert.equal(byQuote[0].id, 'b1');

  const highRated = filterAndSortMedia([sampleMovie, sampleMovie2], 'pelicula', {
    status: 'todos',
    query: '',
    recallFilter: 'todos',
    minRating: 4,
    sortBy: 'calificacion',
  });
  assert.deepEqual(highRated.map((m) => m.id), ['m1']);

  const ordered = filterAndSortMedia([sampleMovie, sampleMovie2], 'pelicula', {
    status: 'todos',
    query: '',
    recallFilter: 'todos',
    minRating: 0,
    sortBy: 'prioridad',
    mediaOrder: ['m2', 'm1'],
  });
  assert.deepEqual(ordered.map((m) => m.id), ['m2', 'm1']);
});

test('computeMediaStats aggregates counts, quotes, writings, and averages', () => {
  const bookStats = computeMediaStats([sampleBook, sampleMovie], 'libro');
  assert.equal(bookStats.total, 1);
  assert.equal(bookStats.quotesCount, 1);
  assert.equal(bookStats.writingsCount, 1);

  const movieStats = computeMediaStats([sampleMovie, sampleMovie2], 'pelicula');
  assert.equal(movieStats.total, 2);
  assert.equal(movieStats.avgRating, 4.3);
  assert.equal(movieStats.avgRecall, 2.5);
});

test('Sheets chunked serialization round-trips large libraries and respects tombstones on merge', () => {
  const bigSummary = 'x'.repeat(25000);
  const entries: MediaEntry[] = [
    { ...sampleBook, summary: bigSummary },
    { ...sampleMovie, summary: bigSummary },
  ];
  const rows = serializeMediaForAjustes(entries);
  assert.ok(rows.length >= 2, 'should split into multiple Ajustes rows over 38k chars');

  const restored = deserializeMediaFromAjustes(rows, '2026-12-23');
  assert.equal(restored.found, true);
  assert.equal(restored.entries.length, 2);
  assert.equal(restored.entries[0].quotes[0].text, 'Sobre todo, no te mientas a ti mismo.');

  const merged = mergeMediaEntries(
    [{ ...sampleBook, recallLevel: 4 }],
    [sampleBook, sampleMovie],
    '2026-12-23T10:00:00Z',
    '2026-12-22T10:00:00Z',
    new Set(['m1']),
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].recallLevel, 4);
});

test('media link and notes persist in search, sanitization, and Sheets round-trip', () => {
  const withLinkAndNotes: MediaEntry = {
    ...sampleMovie,
    link: 'https://letterboxd.com/film/in-the-mood-for-love/',
    notes: 'Volver a ver con audífonos en lluvia.',
  };
  const foundByNote = filterAndSortMedia([withLinkAndNotes, sampleMovie2], 'pelicula', {
    status: 'todos',
    query: 'audífonos',
    recallFilter: 'todos',
    minRating: 0,
    sortBy: 'prioridad',
  });
  assert.equal(foundByNote.length, 1);
  assert.equal(foundByNote[0].id, 'm1');

  const rows = serializeMediaForAjustes([withLinkAndNotes]);
  const restored = deserializeMediaFromAjustes(rows, '2026-12-25');
  assert.equal(restored.entries[0].link, 'https://letterboxd.com/film/in-the-mood-for-love/');
  assert.equal(restored.entries[0].notes, 'Volver a ver con audífonos en lluvia.');
});
