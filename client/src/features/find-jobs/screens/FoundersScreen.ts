import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Breadcrumbs, LoadingSpinner } from '../../../components';
import { TrackerService } from '../../tracker';
import { CITIES, Founder, FindJobsService, searchError } from '../services/findJobs.service';

/** Older names that places still use. */
const ALSO: Record<string, string> = { Bengaluru: 'Bangalore', Gurugram: 'Gurgaon' };

@Component({
  selector: 'app-founders',
  imports: [Breadcrumbs, LoadingSpinner, RouterLink],
  templateUrl: './FoundersScreen.html',
  styleUrl: './findJobs.css',
})
export class FoundersScreen implements OnInit {
  private readonly service = inject(FindJobsService);
  private readonly tracker = inject(TrackerService);

  protected readonly founders = signal<Founder[] | undefined>(undefined);
  protected readonly place = signal('all');
  protected readonly withPhone = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly saved = signal(new Set<string>());
  protected readonly saving = signal<string | null>(null);

  /** Only cities that have a founder, so no choice leads to an empty list. */
  protected readonly cities = computed(() =>
    CITIES.filter((city) => this.founders()?.some((f) => isIn(f, city))),
  );
  protected readonly shown = computed(() =>
    this.founders()?.filter((f) => isIn(f, this.place()) && (!this.withPhone() || f.phone)),
  );

  ngOnInit() {
    return this.load();
  }

  protected async load() {
    this.busy.set(true);
    this.error.set('');
    try {
      const [founders, contacts] = await Promise.all([
        this.service.founders(),
        // Without the tracker the list is still useful.
        this.tracker.all().catch(() => []),
      ]);
      this.saved.set(new Set(contacts.flatMap((c) => c.source_id ?? [])));
      this.founders.set(founders);
    } catch (e) {
      this.error.set(searchError(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async save(founder: Founder) {
    this.saving.set(founder.id);
    this.error.set('');
    try {
      await this.tracker.add({
        source_id: founder.id,
        name: founder.person,
        company: founder.company,
        email: founder.email,
        phone: founder.phone,
        link: founder.source,
      });
      this.saved.update((ids) => new Set(ids).add(founder.id));
    } catch {
      this.error.set(`Couldn't add ${founder.company} to your tracker. Try again.`);
    } finally {
      this.saving.set(null);
    }
  }
}

function isIn(founder: Founder, place: string) {
  if (place === 'all') return true;
  if (place === 'india') return founder.india;
  if (place === 'remote') return founder.remote;
  return [place, ALSO[place]].some((name) => name && founder.place.includes(name));
}
