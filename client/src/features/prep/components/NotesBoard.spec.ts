import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { inOrder, Note, NotesService, positionIn } from '../services/notes.service';
import { NotesBoard } from './NotesBoard';

const note = (id: string, position: number, pinned = false): Note => ({
  id,
  title: id,
  body: '',
  pinned,
  position,
});
const notes = [note('p', 5, true), note('a', 1), note('b', 2), note('c', 3)];

it('works out a position between the new neighbours, within pinned or unpinned notes', () => {
  expect(positionIn(['p', 'a', 'c', 'b'], 'c', notes)).toBe(1.5);
  expect(positionIn(['p', 'c', 'a', 'b'], 'c', notes)).toBe(0);
  expect(positionIn(['p', 'b', 'c', 'a'], 'a', notes)).toBe(4);
  expect(positionIn(['a', 'b', 'c', 'p'], 'p', notes)).toBe(0);
  expect(inOrder([...notes].reverse()).map((n) => n.id)).toEqual(['p', 'a', 'b', 'c']);
});

it('moves with the arrow keys, pins, and puts the order back when saving fails', async () => {
  const update = vi.fn().mockResolvedValue(undefined);
  const service = { all: async () => notes, update };
  TestBed.configureTestingModule({ providers: [{ provide: NotesService, useValue: service }] });
  const fixture = TestBed.createComponent(NotesBoard);
  const page: HTMLElement = fixture.nativeElement;
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const shown = () => [...page.querySelectorAll('h3')].map((h) => h.textContent!.trim()).join('');
  const press = async (id: string, key: string) => {
    const handle = page.querySelector(`[data-id=${id}] .handle`)!;
    handle.dispatchEvent(new KeyboardEvent('keydown', { key }));
    await settle();
  };
  fixture.detectChanges();
  await settle();
  expect(shown()).toBe('pabc');

  await press('b', 'ArrowLeft');
  expect(shown()).toBe('pbac');
  expect(update).toHaveBeenLastCalledWith('b', { position: 0 });
  await press('b', 'ArrowLeft');
  expect(update).toHaveBeenCalledTimes(1);

  page.querySelector<HTMLButtonElement>('[data-id=c] .pin')!.click();
  await settle();
  expect(shown()).toBe('cpba');

  update.mockRejectedValueOnce(new Error());
  await press('a', 'ArrowLeft');
  expect(shown()).toBe('cpba');
  expect(page.querySelector('.error')!.textContent).toContain("Couldn't save");
});
