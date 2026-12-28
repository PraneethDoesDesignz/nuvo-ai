import { describe, expect, it } from 'vitest';
import { removeContactDetails } from './removeContactDetails';
import { listedSkills, ResumeLabels, scoreResume } from './scoreResume';

const text = `Asha Rao
12 Lake Road, Pune | +91 98765 43210 | asha@example.com | github.com/asha
Experience
Developer, Fieldwork Studio, 2023 - 2025
Built a checkout page in React that cut drop-off
by 20% for 4,000 shoppers.
Responsible for the website.
Projects
Trail Map
Designed offline maps with TypeScript and React for Asha Rao, call 98765-43210.
Education
B.Tech Computer Science, 2023
Skills
Frontend: React, TypeScript, HTML
Tools: Git, Figma, Jest, Node.js, CSS`;
const bullet = { startsWithAction: true, tense: 'past' as const, question: '' };
const labels: ResumeLabels = {
  roles: [4],
  projects: [9],
  education: [12],
  bullets: [
    { ...bullet, start: 5, end: 6, result: 'measured' },
    {
      start: 7,
      end: 7,
      result: 'none',
      startsWithAction: false,
      tense: 'other',
      question: 'How many people used the website?',
    },
    { ...bullet, start: 10, end: 10, result: 'clear' },
  ],
};

describe('scoreResume', () => {
  const score = scoreResume(text, labels);

  it('adds up, and gives the same result twice', () => {
    expect(score.areas.map((a) => a.points)).toEqual([15, 13, 15, 15, 8, 10, 4]);
    expect(score.total).toBe(80);
    expect(scoreResume(text, labels)).toEqual(score);
  });

  it('counts what the dashboard shows', () => {
    expect(score.checks.map((c) => [c.count, c.of])).toEqual([
      [2, 3],
      [2, 3],
      [3, 3],
    ]);
    expect(score.results).toEqual({ measured: 1, clear: 1, none: 1 });
    expect(score.skills.filter((s) => s.shown).map((s) => s.name)).toEqual(['React', 'TypeScript']);
  });

  it('quotes a real line in every line gap', () => {
    const flat = text.replaceAll('\n', ' ');
    const quoted = score.gaps.filter((gap) => gap.line);
    expect(quoted).toHaveLength(1);
    for (const gap of quoted) expect(flat).toContain(gap.line);
    expect(quoted[0].fixes.join(' ')).toContain('How many people used the website?');
    expect(quoted[0].where).toBe('Developer, Fieldwork Studio, 2023 - 2025');
  });

  it('gives a clear result as much as one with a number', () => {
    const only = (result: 'measured' | 'clear') =>
      scoreResume(text, { ...labels, bullets: [{ ...bullet, start: 5, end: 6, result }] }).total;
    expect(only('measured')).toBe(only('clear'));
  });

  it('gives every lost point to a suggestion, split into wording and facts', () => {
    const none = { roles: [], projects: [], education: [], bullets: [] };
    const cases: [string, ResumeLabels][] = [
      [text, labels],
      [text, { ...labels, bullets: [] }],
      [text, { ...labels, projects: [] }],
      [text, { ...labels, roles: [] }],
      [text, { ...labels, bullets: labels.bullets.slice(2) }],
      ['hello', none],
    ];
    for (const [resume, found] of cases) {
      const { total, gaps, reach } = scoreResume(resume, found);
      const lost = gaps.reduce((sum, gap) => sum + gap.points, 0);
      expect(total + reach.wording + reach.fact).toBe(100);
      expect(Math.min(reach.wording, reach.fact)).toBeGreaterThanOrEqual(0);
      // Each of the seven areas is rounded.
      expect(Math.abs(100 - total - lost)).toBeLessThanOrEqual(3.5);
    }
  });

  it('handles a resume with nothing recognised', () => {
    const empty = scoreResume('hello', { roles: [], projects: [], education: [], bullets: [] });
    expect(empty.total).toBe(2);
    expect(empty.gaps.every((gap) => gap.points > 0)).toBe(true);
  });
});

it('reads skills from the skills section only', () => {
  expect(listedSkills(text.split('\n'))).toEqual(
    'React,TypeScript,HTML,Git,Figma,Jest,Node.js,CSS'.split(','),
  );
});

it('removes contact details but keeps line numbers and dates', () => {
  const safe = removeContactDetails(text);
  expect(safe).not.toMatch(/asha|rao|pune|lake|98765|github\.com/i);
  expect(safe.split('\n')).toHaveLength(text.split('\n').length);
  expect(safe.split('\n')[3]).toBe('Developer, Fieldwork Studio, 2023 - 2025');
});
