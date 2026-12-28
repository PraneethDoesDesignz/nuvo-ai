import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { expect, it } from 'vitest';
import { NuvoAdvice } from './NuvoAdvice';
import type { ResumeScore } from '../utils/scoreResume';

it('offers to help, then shows each line with its rewrite', () => {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(NuvoAdvice);
  const page: HTMLElement = fixture.nativeElement;
  const gap = { where: 'Job', points: 4, needs: 'fact' as const, fixes: ['Too short.'] };
  const area = { name: 'Clarity', points: 4, max: 10 };
  const score: ResumeScore = {
    total: 60,
    areas: [area],
    reach: { wording: 2, fact: 6 },
    gaps: [
      { ...gap, line: 'Made a site.', start: 2, end: 2 },
      { ...gap, needs: 'wording', fixes: ['Add your education.'] },
    ],
    checks: [],
    results: { measured: 0, clear: 0, none: 1 },
    skills: [],
  };
  fixture.componentRef.setInput('score', score);
  fixture.componentRef.setInput('text', 'Asha\nMade a site.\nFixed things.');
  fixture.detectChanges();
  let asked = 0;
  fixture.componentInstance.ask.subscribe(() => asked++);
  page.querySelector('button')!.click();
  expect(asked).toBe(1);

  fixture.componentRef.setInput('advice', {
    edits: [
      { start: 2, end: 2, rewrite: 'Built a site', note: 'Who was it for?' },
      { start: 3, end: 3, rewrite: 'A line that lost no points', note: '' },
    ],
  });
  fixture.detectChanges();
  expect(page.querySelector('blockquote')!.textContent).toBe('Made a site.');
  expect(page.querySelector('ins')!.textContent).toBe('Built a site');
  const rows = [...page.querySelectorAll('.text p')].map((row) => row.textContent);
  expect(rows).toEqual(['Asha', 'Built a site.', 'A line that lost no points.']);
  expect(page.querySelectorAll('ins')).toHaveLength(1);
  expect(page.textContent).toContain('Add your education.');

  expect(page.textContent).toContain('Score This Version');
  fixture.componentRef.setInput('after', {
    ...score,
    total: 63,
    areas: [{ ...area, points: 7 }],
    reach: { wording: 0, fact: 6 },
  });
  fixture.detectChanges();
  expect(page.querySelector('.scores')!.textContent).toMatch(/60.*63/s);
  expect(page.querySelector('.moved')!.textContent).toContain('4 → 7 of 10');
  expect(page.textContent).toContain('About 6 more points need');

  const groups = () => [...page.querySelectorAll('.group .lead')].map((name) => name.textContent);
  expect(groups()).toEqual(['NuvoAI Can Fix These']);
  const quotes = () => [...page.querySelectorAll('blockquote')].map((quote) => quote.textContent);
  const button = () => page.querySelector<HTMLButtonElement>('[aria-expanded]')!;
  const second = { ...gap, line: 'Fixed things.', start: 4, end: 4 };
  const listed = { ...gap, skills: [...'abcdefghij'] };
  const more = [gap, gap, second, listed];
  fixture.componentRef.setInput('score', { ...score, gaps: [...score.gaps, ...more] });
  fixture.detectChanges();
  expect(groups()).toEqual(['NuvoAI Can Fix These', 'Facts required from you']);
  expect(quotes()).not.toContain('Fixed things.');
  expect(button().textContent).toContain('Show All 6 Suggestions');
  button().click();
  fixture.detectChanges();
  expect(quotes()).toContain('Fixed things.');
  expect(page.querySelectorAll('.skill')).toHaveLength(10);
});
