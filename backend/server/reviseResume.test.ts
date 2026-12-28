import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseRevision, readRevision } from './reviseResume.ts';

const units = [
  { id: 1, text: 'Shop Assistant, Copper Lane', entry: 1 },
  { id: 2, text: 'Answered emails in Zendesk for 3 stores', entry: 1 },
  { id: 3, text: 'Notes App', entry: 3 },
  { id: 4, text: 'Built an app with Angular', entry: 3 },
  { id: 5, text: 'Portfolio [link]' },
];
const answer = (changes: object[], added: object[] = [], facts = '') =>
  parseRevision(JSON.stringify({ changes, added, reply: 'Done.' }), { units, facts })!;

test('a new number is used only when the person gave it', () => {
  const change = { id: 4, text: 'Built an app with Angular for 400 students.' };
  const guessed = answer([change]);
  assert.deepEqual([guessed.changes, guessed.refused], [[], 1]);
  assert.match(guessed.reply, /without guessing/);
  const told = answer([change], [], 'the notes app had 400 students');
  assert.deepEqual(told.changes, [{ id: 4, text: 'Built an app with Angular for 400 students' }]);
  assert.equal(told.reply, 'Done.');
});

test('facts do not move between jobs, and are not lost unless asked', () => {
  assert.equal(answer([{ id: 4, text: 'Built an app with Angular and Zendesk' }]).refused, 1);
  const shorter = { id: 2, text: 'Answered emails in Zendesk' };
  assert.equal(answer([shorter]).refused, 1);
  assert.equal(answer([shorter], [], 'remove the store count').changes.length, 1);
  assert.equal(answer([{ id: 2, text: '' }]).refused, 1);
  assert.deepEqual(answer([{ id: 2, text: '' }], [], 'delete that line').changes, [
    { id: 2, text: '' },
  ]);
});

test('blanks, hidden contact details and unknown lines are left alone', () => {
  assert.equal(
    answer([{ id: 4, text: 'Built an app with Angular for [number] people' }]).refused,
    1,
  );
  assert.equal(answer([{ id: 5, text: 'Portfolio' }], [], 'remove it').refused, 1);
  for (const text of ['Email: you@example.com', 'Portfolio: github.com/you'])
    assert.equal(answer([], [{ after: 5, text }]).refused, 1);
  assert.deepEqual(answer([{ id: 99, text: 'x' }]).changes, []);
});

test('swapping words in a short line is not a change', () => {
  const result = answer([{ id: 4, text: 'Made an app with Angular' }]);
  assert.deepEqual([result.changes, result.refused], [[], 0]);
  assert.equal(answer([{ id: 4, text: 'Built my own app with Angular' }]).refused, 1);
});

test('added lines go after a real line and use known facts', () => {
  const added = [
    { after: 4, text: '• Tested it with Jest' },
    { after: 77, text: 'Nowhere' },
  ];
  const result = answer([], added, 'I also tested the notes app with Jest');
  assert.deepEqual(result.added, [{ after: 4, text: 'Tested it with Jest' }]);
  assert.equal(result.refused, 1);
  assert.equal(parseRevision('not json', { units, facts: '' }), null);
});

test('a request must have a message and consistent lines', () => {
  const good = { units, message: 'hi', facts: '', history: [] };
  assert.ok(readRevision(good));
  assert.equal(readRevision({ ...good, message: ' ' }), null);
  assert.equal(readRevision({ ...good, message: 'x'.repeat(8001) }), null);
  assert.equal(readRevision({ ...good, units: [units[0], units[0]] }), null);
  assert.equal(readRevision({ ...good, units: [{ id: 1, text: 'a', entry: 9 }] }), null);
  assert.equal(readRevision({ ...good, history: [{ from: 'system', text: 'x' }] }), null);
});
