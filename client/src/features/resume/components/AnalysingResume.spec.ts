import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { AnalysingResume } from './AnalysingResume';

afterEach(() => vi.useRealTimers());

it('moves forward, but only reaches 100% when the analysis is done', () => {
  vi.useFakeTimers();
  const fixture = TestBed.createComponent(AnalysingResume);
  const percent = () => {
    fixture.detectChanges();
    const bar = fixture.nativeElement.querySelector('[role=progressbar]');
    return Number(bar.getAttribute('aria-valuenow'));
  };

  expect(percent()).toBe(0);
  vi.advanceTimersByTime(8000);
  expect(percent()).toBe(60);
  vi.advanceTimersByTime(600_000);
  expect(percent()).toBeLessThanOrEqual(95);
  expect(fixture.nativeElement.textContent).toContain('Still reading');

  fixture.componentRef.setInput('done', true);
  expect(percent()).toBe(100);
});
