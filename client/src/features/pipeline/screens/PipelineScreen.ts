import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Breadcrumbs, ConfirmDialog, LoadingSpinner } from '../../../components';
import { JobPanel } from '../components/JobPanel';
import { JobChange, PipelineService, SavedJob, STAGES } from '../services/pipeline.service';

@Component({
  selector: 'app-pipeline',
  imports: [
    Breadcrumbs,
    ConfirmDialog,
    DatePipe,
    JobPanel,
    LoadingSpinner,
    NgTemplateOutlet,
    RouterLink,
  ],
  templateUrl: './PipelineScreen.html',
  styleUrl: './PipelineScreen.css',
})
export class PipelineScreen implements OnInit {
  private readonly pipeline = inject(PipelineService);

  protected readonly stages = STAGES;
  protected readonly jobs = signal<SavedJob[] | undefined>(undefined);
  protected readonly openId = signal<string | null>(null);
  protected readonly deleting = signal<SavedJob | null>(null);
  protected readonly busy = signal(false);
  protected readonly state = signal('');
  protected readonly error = signal('');

  /** Closed jobs sit below the board, so it shows only what is still going. */
  protected readonly board = computed(() =>
    STAGES.filter((stage) => stage !== 'Closed').map((name) => ({
      name,
      jobs: this.jobs()?.filter((job) => job.stage === name) ?? [],
    })),
  );
  protected readonly closedJobs = computed(
    () => this.jobs()?.filter((job) => job.stage === 'Closed') ?? [],
  );
  protected readonly open = computed(() => this.jobs()?.find((job) => job.id === this.openId()));

  ngOnInit() {
    return this.load();
  }

  protected load() {
    return this.run("Couldn't load your jobs. Check your internet and try again.", async () =>
      this.jobs.set(await this.pipeline.all()),
    );
  }

  protected add() {
    return this.run("Couldn't add a job. Try again.", async () => {
      const job = await this.pipeline.add();
      this.jobs.update((all) => [job, ...all!]);
      this.show(job);
    });
  }

  protected show(job: SavedJob) {
    this.state.set('');
    this.openId.set(job.id);
  }

  /** The card is drawn again in its new column, so the keyboard focus has to follow it. */
  protected move(job: SavedJob, stage: string) {
    const saved = this.change(job, { stage: stage as SavedJob['stage'] });
    setTimeout(() => document.getElementById(`stage-${job.id}`)?.focus());
    return saved;
  }

  /** Shows the change at once, and puts the old value back if it can't be saved. */
  protected async change(job: SavedJob, change: JobChange) {
    if (change.stage && !['Saved', 'Closed'].includes(change.stage) && !job.applied_on)
      change = { ...change, applied_on: new Date().toLocaleDateString('en-CA') };
    const before = Object.fromEntries(
      Object.keys(change).map((key) => [key, job[key as keyof SavedJob]]),
    );
    this.patch(job.id, change);
    this.state.set('Saving…');
    this.error.set('');
    try {
      await this.pipeline.update(job.id, change);
      this.state.set('Saved');
    } catch {
      // Typed notes stay on screen, because they can't be typed again.
      if (!('notes' in change)) this.patch(job.id, before);
      this.state.set("Couldn't save. Check your internet and try again.");
      this.error.set("Couldn't save your last change. Check your internet and try again.");
    }
  }

  protected askToDelete(job: SavedJob) {
    this.error.set('');
    this.openId.set(null);
    this.deleting.set(job);
  }

  protected remove() {
    const { id } = this.deleting()!;
    return this.run("Couldn't delete this job. Try again.", async () => {
      await this.pipeline.remove(id);
      this.jobs.update((all) => all!.filter((job) => job.id !== id));
      this.deleting.set(null);
    });
  }

  private patch(id: string, change: JobChange) {
    this.jobs.update((all) => all!.map((job) => (job.id === id ? { ...job, ...change } : job)));
  }

  private async run(message: string, action: () => Promise<void>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch {
      this.error.set(message);
    } finally {
      this.busy.set(false);
    }
  }
}
