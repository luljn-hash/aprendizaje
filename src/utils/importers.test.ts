import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIcsCalendar,
  createPausedItemsFromList,
  csvToItems,
  itemsToCsv,
  parseBulkTitles,
} from './importers';
import { type LearningItem } from '../types';

test('parseBulkTitles cleans bullets, numbers, blanks, and duplicates', () => {
  const raw = `
  - Rayuela
  2. Ficciones
  
  rayuela
  • Pedro Páramo
  `;
  assert.deepEqual(parseBulkTitles(raw), ['Rayuela', 'Ficciones', 'Pedro Páramo']);
});

test('createPausedItemsFromList creates paused items in selected area', () => {
  const created = createPausedItemsFromList(['Rayuela', 'Ficciones'], 'Lectura', 'libro', '2026-12-20');
  assert.equal(created.length, 2);
  assert.equal(created[0].status, 'pausado');
  assert.equal(created[0].type, 'libro');
  assert.equal(created[0].area, 'Lectura');
});

test('CSV export and import round-trips commas and quotes', () => {
  const items: LearningItem[] = [
    {
      id: 'c1',
      title: 'Poema, "con comillas"',
      type: 'poema',
      area: 'Portugués',
      status: 'terminado',
      difficulty: 3,
      why: 'Sentir el ritmo',
      doneDefinition: 'Recitarlo sin ver',
      createdAt: '2026-12-01',
      progress: 100,
      nextStep: 'Repasar',
      notes: 'Una nota, clara',
      completedAt: '2026-12-19',
      reviewStage: 0,
      nextReviewDate: '2026-12-20',
      goodReviewStreak: 0,
      reviewHistory: [],
    },
  ];
  const csv = itemsToCsv(items);
  const parsed = csvToItems(csv);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Poema, "con comillas"');
  assert.equal(parsed[0].notes, 'Una nota, clara');
  assert.equal(parsed[0].status, 'terminado');
  assert.equal(parsed[0].nextReviewDate, '2026-12-20');
});

test('buildIcsCalendar emits valid VEVENT for scheduled reviews', () => {
  const ics = buildIcsCalendar([
    {
      id: 'i1',
      title: 'Ou Isto ou Aquilo',
      type: 'poema',
      area: 'Portugués',
      status: 'terminado',
      difficulty: 2,
      why: '',
      doneDefinition: '',
      createdAt: '2026-12-10',
      progress: 100,
      nextStep: '',
      notes: '',
      reviewStage: 0,
      nextReviewDate: '2026-12-21',
      goodReviewStreak: 0,
      reviewHistory: [],
    },
  ]);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261221/);
  assert.match(ics, /SUMMARY:Repasar: Ou Isto ou Aquilo/);
  assert.match(ics, /END:VCALENDAR/);
});
