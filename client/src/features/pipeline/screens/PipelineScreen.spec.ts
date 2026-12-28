import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { expect, it, vi } from 'vitest';
import { PipelineService, SavedJob } from '../services/pipeline.service';
import { PipelineScreen } from './PipelineScreen';

const job: SavedJob = {
  id: '1',
  source_id: null,
  title: 'Developer',
  company: 'Acme',
  place: '',
  salary: '',
  link: '',
  stage: 'Saved',
  applied_on: null,
  next_step: '',
  notes: '',
};

it('moves a job, dates the application, and puts it back when saving fails', async () => {
  const update = vi
    .fn()
    .mockResolvedValueOnce(undefined)
    .mockImplementationOnce(async () => {
      await new Promise((done) => setTimeout(done, 30));
      throw new Error();
    });
  const service = { all: async () => [job], update };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: PipelineService, useValue: service }],
  });
  const fixture = TestBed.createComponent(PipelineScreen);
  const page: HTMLElement = fixture.nativeElement;
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const pick = async (stage: string) => {
    const select = page.querySelector<HTMLSelectElement>('article select')!;
    select.value = stage;
    select.dispatchEvent(new Event('change'));
    await settle();
  };
  const column = () => page.querySelector('article')!.closest('section')!.ariaLabel;
  fixture.detectChanges();
  await settle();
  expect(column()).toBe('Saved');

  await pick('Applied');
  expect(update).toHaveBeenCalledWith('1', {
    stage: 'Applied',
    applied_on: new Date().toLocaleDateString('en-CA'),
  });
  expect(column()).toBe('Applied');

  await pick('Closed');
  await new Promise((done) => setTimeout(done, 60));
  await settle();
  expect(column()).toBe('Applied');
  expect(page.querySelector<HTMLSelectElement>('article select')!.value).toBe('Applied');
  expect(page.querySelector('.error')!.textContent).toContain("Couldn't save");
});
