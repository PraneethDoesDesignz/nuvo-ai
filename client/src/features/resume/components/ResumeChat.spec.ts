import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import type { ChatMessage } from '../services/resume.service';
import { ResumeChat } from './ResumeChat';

it('shows the last five messages until the earlier ones are asked for', () => {
  const fixture = TestBed.createComponent(ResumeChat);
  const page: HTMLElement = fixture.nativeElement;
  const chat = (count: number): ChatMessage[] =>
    Array.from({ length: count }, (_, i) => ({ from: 'you', text: `Message ${i + 1}` }));
  const show = (count: number) => {
    fixture.componentRef.setInput('messages', chat(count));
    fixture.detectChanges();
    return page.querySelectorAll('ol > li').length;
  };
  const button = () => page.querySelector<HTMLButtonElement>('.previous');
  expect(show(5)).toBe(5);
  expect(button()).toBeNull();
  expect(show(8)).toBe(5);
  expect(page.querySelector('ol')!.textContent).toContain('Message 8');
  button()!.click();
  expect(show(10)).toBe(10);
  expect(button()).toBeNull();
  show(0);
  expect(show(8)).toBe(5);
});
