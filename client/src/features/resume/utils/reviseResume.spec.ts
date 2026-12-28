import { applyRewrites } from './applyRewrites';
import { ownWords, suggestionsText } from './copySuggestions';
import { changesMade, mergeRevision, unitsOf } from './reviseResume';

const needs = 'fact' as const;
const text =
  'Asha\nExperience\nDeveloper, Copper Lane\n• Made a\nsite.\n• Fixed bugs.\nSkills\nCSS';
const bullet = {
  result: 'none' as const,
  startsWithAction: true,
  tense: 'past' as const,
  question: '',
};
const labels = {
  roles: [3],
  projects: [],
  education: [],
  bullets: [
    { ...bullet, start: 4, end: 5 },
    { ...bullet, start: 6, end: 6 },
  ],
};
const first = { edits: [{ start: 4, end: 5, rewrite: 'Built a site', note: 'Nice.' }] };

it('turns chat replies into edits, again and again', () => {
  const units = unitsOf(text, labels, first);
  expect(units.map((u) => [u.id, u.text, u.entry])).toEqual([
    [1, 'Asha', undefined],
    [2, 'Experience', undefined],
    [3, 'Developer, Copper Lane', 3],
    [4, 'Built a site', 3],
    [6, 'Fixed bugs.', 3],
    [7, 'Skills', undefined],
    [8, 'CSS', undefined],
  ]);
  const second = mergeRevision(text, first, units, {
    reply: '',
    changes: [{ id: 4, text: 'Built a site for 40 shops' }],
    added: [{ after: 4, text: 'Tested it with Jest' }],
    refused: 0,
  });
  const show = (a: typeof second) => applyRewrites(text, a.edits, a.added).slice(3, -2);
  expect(show(second)).toEqual([
    '• Built a site for 40 shops.',
    '• Tested it with Jest.',
    '• Fixed bugs.',
  ]);

  const again = unitsOf(text, labels, second);
  const added = again.find((u) => u.text === 'Tested it with Jest.')!;
  expect([added.id, added.entry]).toEqual([9, 3]);
  const third = mergeRevision(text, second, again, {
    reply: '',
    changes: [
      { id: 9, text: 'Tested every page with Jest' },
      { id: 6, text: '' },
    ],
    added: [{ after: 9, text: 'Wrote the docs' }],
    refused: 0,
  });
  expect(show(third)).toEqual([
    '• Built a site for 40 shops.',
    '• Tested every page with Jest.',
    '• Wrote the docs.',
  ]);
});

it('says what really changed', () => {
  const none = { reply: '', changes: [], added: [], refused: 0 };
  expect(changesMade(none)).toBe('Nothing changed yet.');
  expect(changesMade({ ...none, changes: [{ id: 1, text: 'a' }], refused: 2 })).toContain(
    '1 line changed. 2 suggested changes left out',
  );
});

it('copies where and what to change, and can tell it apart from your own words', () => {
  const gaps = [
    {
      where: 'Copper Lane',
      line: 'Made a site.',
      points: 3,
      needs,
      fixes: ['Cut it to 30 words.'],
    },
    { where: 'Skills section', points: 2, needs, fixes: ['Show them.'], skills: ['CSS', 'Jest'] },
  ];
  const copied = suggestionsText(gaps);
  expect(copied).toBe(
    '1. Copper Lane\nLine: "Made a site."\nSuggestion: Cut it to 30 words.\n\n' +
      '2. Skills section\nSkills: CSS, Jest\nSuggestion: Show them.',
  );
  expect(ownWords(copied, gaps)).toBe('');
  expect(ownWords(copied.replace('30 words.', '30 words. It had 40 shops'), gaps)).toBe(
    'It had 40 shops',
  );
});
