import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Breadcrumbs, LoadingSpinner } from '../../../components';
import { Resume, ResumeService } from '../../resume';

@Component({
  selector: 'app-today',
  imports: [Breadcrumbs, DatePipe, LoadingSpinner, RouterLink],
  template: `
    <div class="page">
      <app-breadcrumbs [trail]="[{ label: 'Today' }]" />
      <div class="title">
        <h1>Today</h1>
        <p class="muted">{{ today | date: 'EEEE, d MMMM' }}</p>
      </div>
      <div class="list">
        <section>
          <h2>New matches</h2>
          <p class="muted">No jobs yet. Roles that fit your resume will show here.</p>
        </section>
        <section>
          <h2>Next interview</h2>
          <p class="muted">No interviews scheduled.</p>
        </section>
        <section>
          <h2>Resume</h2>
          <div class="resume">
            @if (failed()) {
              <p class="error" role="alert">Couldn't load your resume.</p>
              <button class="secondary" type="button" (click)="load()">Try again</button>
            } @else if (resume() === undefined) {
              <p class="loading muted" role="status">Loading<app-loading-spinner /></p>
            } @else {
              @if (resume(); as r) {
                <p>
                  {{ r.file_name }}
                  <span class="muted">Updated {{ r.created_at | date: 'd MMMM' }}</span>
                </p>
              } @else {
                <p class="muted">No resume yet. Add one so jobs can be compared with it.</p>
              }
              <a routerLink="/resume">{{ resume() ? 'View resume' : 'Upload resume' }}</a>
            }
          </div>
        </section>
      </div>
    </div>
  `,
  styles: `
    .title {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--space-1) var(--space-2);
    }
    .resume {
      display: grid;
      justify-items: start;
      gap: var(--space-1);
    }
    .resume span {
      display: block;
    }
    a {
      display: inline-flex;
      align-items: center;
      min-height: var(--target);
      margin-bottom: calc(-1 * var(--target-overhang));
    }
  `,
})
export class TodayScreen implements OnInit {
  private readonly resumeService = inject(ResumeService);
  protected readonly today = new Date();
  protected readonly resume = signal<Resume | null | undefined>(undefined);
  protected readonly failed = signal(false);

  ngOnInit() {
    return this.load();
  }

  protected async load() {
    this.failed.set(false);
    try {
      this.resume.set(await this.resumeService.current());
    } catch {
      this.failed.set(true);
    }
  }
}
