import { expect, it } from 'vitest';
import { applyRewrites } from './applyRewrites';
import { summaryOf } from './scoreResume';

it('replaces only the rewritten lines and keeps their bullet and full stop', () => {
  const text = 'Asha\nasha@example.com\n• Made a\nsite.\n\n• Fixed bugs';
  const rows = applyRewrites(text, [
    { start: 6, end: 6, rewrite: 'Found and fixed bugs' },
    { start: 3, end: 4, rewrite: 'Built a site' },
  ]);
  expect(rows.join('\n')).toBe('Asha\nasha@example.com\n• Built a site.\n\n• Found and fixed bugs');
});

it('finds the summary under its heading', () => {
  const lines = ['Asha', 'Summary', '', 'I build', 'sites.', '', 'Experience', 'Job'];
  expect(summaryOf(lines)).toEqual({ start: 4, end: 5 });
  expect(summaryOf(['Asha', 'Summary', 'Experience'])).toBeNull();
  expect(summaryOf(['Asha', 'Experience'])).toBeNull();
});
