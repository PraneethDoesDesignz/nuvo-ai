import { type ResumeLabels, scoreResume, summaryOf } from './scoreResume';

const MOST_SUMMARY_LINES = 12;

/** The summary and the work lines a rewrite can help. Lines that already read well are left alone. */
export function rewriteTargets(text: string, labels: ResumeLabels) {
  const { gaps } = scoreResume(text, labels);
  const entries = [...labels.roles, ...labels.projects].sort((a, b) => a - b);
  const entryOf = (line: number) => entries.filter((entry) => entry <= line).at(-1);

  const work = labels.bullets.flatMap(({ start, end, result }) => {
    const fixes = gaps.find((gap) => gap.start === start)?.fixes ?? [];
    const missingResult = result === 'measured' ? 0 : 1;
    // Only the person can add a missing number, so that alone is no reason to touch a line.
    if (result !== 'none' && fixes.length <= missingResult) return [];
    const entry = entryOf(start);
    const siblings = labels.bullets.filter((b) => entryOf(b.start) === entry);
    const count = (tense: string) => siblings.filter((b) => b.tense === tense).length;
    const tense = count('present') > count('past') ? 'present' : 'past';
    return [
      {
        start,
        end,
        entry,
        hasResult: result !== 'none',
        hint: `Use the ${tense} tense. ${fixes.join(' ')}`.slice(0, 600),
      },
    ];
  });
  const summary = summaryOf(text.split('\n'));
  return [
    ...(summary && summary.end - summary.start < MOST_SUMMARY_LINES
      ? [{ ...summary, hint: 'This is the summary.' }]
      : []),
    ...work,
  ];
}
