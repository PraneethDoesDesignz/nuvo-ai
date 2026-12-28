import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Breadcrumbs, LoadingSpinner } from '../../../components';
import { PipelineService } from '../../pipeline';
import { CITIES, FindJobsService, Job, Role, searchError } from '../services/findJobs.service';

@Component({
  selector: 'app-find-jobs',
  imports: [Breadcrumbs, DatePipe, LoadingSpinner, RouterLink],
  templateUrl: './FindJobsScreen.html',
  styleUrl: './findJobs.css',
})
export class FindJobsScreen implements OnInit {
  private readonly service = inject(FindJobsService);
  private readonly pipeline = inject(PipelineService);
  private search = 0;

  protected readonly cities = CITIES;
  protected readonly role = signal<Role>('development');
  protected readonly place = signal('india');
  protected readonly jobs = signal<Job[]>([]);
  /** Every match at the source, before senior roles and repeats are dropped. */
  protected readonly total = signal(0);
  protected readonly next = signal<number | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly saved = signal(new Set<string>());
  protected readonly saving = signal<string | null>(null);
  protected readonly saveError = signal('');

  ngOnInit() {
    // Without the pipeline the search is still useful.
    this.pipeline.all().then(
      (jobs) =>
        this.saved.update(
          (ids) => new Set([...ids, ...jobs.flatMap((job) => job.source_id ?? [])]),
        ),
      () => {},
    );
    return this.load();
  }

  protected async save(job: Job) {
    this.saving.set(job.id);
    this.saveError.set('');
    try {
      await this.pipeline.add({
        source_id: job.id,
        title: job.title,
        company: job.company,
        place: job.place,
        salary: job.salary,
        link: job.link,
      });
      this.saved.update((ids) => new Set(ids).add(job.id));
    } catch {
      this.saveError.set(job.id);
    } finally {
      this.saving.set(null);
    }
  }

  protected choose(role: Role, place: string) {
    this.role.set(role);
    this.place.set(place);
    return this.load();
  }

  protected async load(offset = 0) {
    const search = ++this.search;
    if (!offset) {
      this.jobs.set([]);
      this.next.set(null);
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const { jobs, total, next } = await this.service.jobs(this.role(), this.place(), offset);
      // A slower, older search must not replace the one on screen.
      if (search !== this.search) return;
      const shown = new Set(this.jobs().map((job) => job.id));
      this.jobs.update((all) => [...all, ...jobs.filter((job) => !shown.has(job.id))]);
      this.total.set(total);
      this.next.set(next);
    } catch (e) {
      if (search === this.search) this.error.set(searchError(e));
    } finally {
      if (search === this.search) this.busy.set(false);
    }
  }
}
