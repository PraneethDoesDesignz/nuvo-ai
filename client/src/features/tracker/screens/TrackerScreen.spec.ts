import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { expect, it, vi } from 'vitest';
import { Contact, TrackerService } from '../services/tracker.service';
import { TrackerScreen } from './TrackerScreen';

const contact: Contact = {
  id: '1',
  source_id: null,
  name: 'Asha',
  company: 'Acme',
  email: 'asha@acme.example',
  phone: '',
  link: '',
  status: 'To Contact',
  contacted_on: null,
  notes: '',
};

it('saves a new status with today as the date, and puts it back when saving fails', async () => {
  const later = () => new Promise((done) => setTimeout(done, 30));
  const update = vi
    .fn()
    .mockImplementationOnce(later)
    .mockImplementationOnce(() => later().then(() => Promise.reject(new Error())));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: TrackerService, useValue: { all: async () => [contact], update } },
    ],
  });
  const fixture = TestBed.createComponent(TrackerScreen);
  const page: HTMLElement = fixture.nativeElement;
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  fixture.detectChanges();
  await settle();

  const pick = async (status: string) => {
    const select = page.querySelector<HTMLSelectElement>('td select')!;
    select.value = status;
    select.dispatchEvent(new Event('change'));
    await settle();
    await new Promise((done) => setTimeout(done, 60));
    await settle();
  };
  await pick('Contacted');
  expect(update).toHaveBeenCalledWith('1', {
    status: 'Contacted',
    contacted_on: new Date().toLocaleDateString('en-CA'),
  });
  expect(page.querySelector('.date')!.textContent).not.toContain('Not yet');

  await pick('Closed');
  expect(page.querySelector('.error')!.textContent).toContain("Couldn't save");
  expect(page.querySelector('td select')!.getAttribute('data-status')).toBe('Contacted');
  expect(page.querySelector<HTMLSelectElement>('td select')!.value).toBe('Contacted');
});
