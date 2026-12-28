import { expect, it } from 'vitest';
import { applyRewrites } from './applyRewrites';
import { carryLabels } from './carryLabels';
import { rewriteTargets } from './rewriteTargets';
import { type ResumeLabels, scoreResume } from './scoreResume';

const line = (start: number, result: 'measured' | 'clear' | 'none', startsWithAction = true) => ({
  start,
  end: start,
  result,
  startsWithAction,
  tense: 'past' as const,
  question: '',
});
const text = 'Experience\nDeveloper, 2024\n• Moved images, cutting hosting costs.\n• Did the site.';
const labels: ResumeLabels = {
  roles: [2],
  projects: [],
  education: [],
  bullets: [line(3, 'clear'), line(4, 'none', false)],
};
const harsh: ResumeLabels = {
  roles: [],
  projects: [2],
  education: [],
  bullets: [line(3, 'none', false), line(4, 'none')],
};

it('gives the same text the same score, whatever the AI says the second time', () => {
  expect(carryLabels(text, harsh, [{ text, labels, edits: [] }])).toEqual(labels);
  expect(carryLabels(text, { ...harsh, bullets: [] }, [{ text, labels, edits: [] }])).toEqual(
    labels,
  );
  expect(carryLabels(text, harsh, [])).toEqual(harsh);
});

it('never scores a rewrite below the text it replaced', () => {
  const edits = [
    { start: 3, end: 3, rewrite: 'Moved the images to cut hosting costs' },
    { start: 4, end: 4, rewrite: 'Built the site' },
  ];
  const next = applyRewrites(text, edits).join('\n');
  const carried = carryLabels(next, harsh, [{ text, labels, edits }]);
  expect(carried.bullets.map((b) => b.result)).toEqual(['clear', 'none']);
  expect(carried.bullets.map((b) => b.startsWithAction)).toEqual([true, true]);
  expect(scoreResume(next, carried).total).toBeGreaterThanOrEqual(scoreResume(text, labels).total);
});

it('sends only the lines a rewrite can help', () => {
  const targets = rewriteTargets(text, {
    ...labels,
    bullets: [{ ...line(3, 'measured'), end: 3 }, line(4, 'none', false)],
  });
  expect(targets.map((t) => t.start)).toEqual([3, 4]);
  const long = text.replace('hosting costs', 'hosting costs for the whole team by 20%');
  expect(
    rewriteTargets(long, { ...labels, bullets: [line(3, 'measured'), line(4, 'none')] }).map(
      (t) => t.start,
    ),
  ).toEqual([4]);
});
