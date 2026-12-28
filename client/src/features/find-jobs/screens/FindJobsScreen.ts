import { Component, computed, signal } from '@angular/core';
import { Breadcrumbs, SampleNotice } from '../../../components';

interface SampleJob {
  role: string;
  company: string;
  place: string;
  remote: boolean;
  salary: string;
  eligibility: string;
  found: string;
  /** Missing when the listing does not say enough to give a score. */
  score?: number;
  reason: string;
}

const JOBS: SampleJob[] = [
  {
    role: 'Junior Front-end Developer',
    company: 'Northlight Labs',
    place: 'Remote, India',
    remote: true,
    salary: '₹6–8 lakh a year',
    eligibility: 'Open to India',
    found: 'FreeHire, 2 hours ago',
    score: 88,
    reason: 'All required skills match.',
  },
  {
    role: 'Product Designer',
    company: 'Copper Lane',
    place: 'Bengaluru, hybrid',
    remote: false,
    salary: 'Salary not listed',
    eligibility: 'Open to India',
    found: 'FreeHire, yesterday',
    score: 76,
    reason: 'Strong Figma and research evidence.',
  },
  {
    role: 'UI Engineer',
    company: 'Harbour and Pine',
    place: 'Remote',
    remote: true,
    salary: '$30,000–40,000 a year',
    eligibility: "Says remote but doesn't name countries",
    found: 'FreeHire, yesterday',
    score: 62,
    reason: 'One required skill is missing: React Native.',
  },
  {
    role: 'Web Designer',
    company: 'Tidewater Studio',
    place: 'Hyderabad, on site',
    remote: false,
    salary: 'Salary not listed',
    eligibility: 'Open to India',
    found: 'FreeHire, 3 days ago',
    reason: "The listing doesn't say which skills are required.",
  },
];

const FILTERS = {
  All: () => true,
  'Strong fit': (job: SampleJob) => (job.score ?? 0) >= 75,
  Remote: (job: SampleJob) => job.remote,
};

@Component({
  selector: 'app-find-jobs',
  imports: [Breadcrumbs, SampleNotice],
  template: `
    <div class="page wide">
      <app-breadcrumbs [trail]="[{ label: 'Find Jobs' }]" />
      <h1>Find Jobs</h1>
      <app-sample-notice />
      <div class="choices" role="group" aria-label="Filter jobs">
        @for (name of filters; track name) {
          <button
            class="secondary"
            type="button"
            [attr.aria-pressed]="filter() === name"
            (click)="filter.set(name)"
          >
            {{ name }}
          </button>
        }
      </div>
      <ul class="list">
        @for (job of jobs(); track job.role) {
          <li>
            <div class="job">
              <h2>{{ job.role }}</h2>
              <p>{{ job.company }}</p>
              <p class="muted">{{ job.place }}</p>
              <p class="muted">{{ job.salary }}</p>
              <p class="muted">{{ job.eligibility }}</p>
              <p class="muted">Found on {{ job.found }}</p>
            </div>
            <div class="fit">
              @if (job.score; as score) {
                <p>
                  <span class="nuvo-score">{{ score }}</span> out of 100
                </p>
                <p class="label" [class.strong]="score >= 75" [class.partial]="score < 75">
                  {{ score >= 75 ? 'Strong fit' : 'Partial fit' }}
                </p>
              } @else {
                <p class="label muted">Not enough information</p>
              }
              <p class="muted">{{ job.reason }}</p>
            </div>
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      gap: var(--space-2);
      padding: var(--space-3);
    }
    li + li {
      border-top: 1px solid var(--border);
    }
    .job,
    .fit {
      display: grid;
      align-content: start;
    }
    .label {
      font-weight: var(--weight-medium);
    }
    .strong {
      color: var(--score-high);
    }
    .partial {
      color: var(--score-mid);
    }
    @media (min-width: 640px) {
      li {
        grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      }
    }
  `,
})
export class FindJobsScreen {
  protected readonly filters = Object.keys(FILTERS) as (keyof typeof FILTERS)[];
  protected readonly filter = signal<keyof typeof FILTERS>('All');
  protected readonly jobs = computed(() => JOBS.filter(FILTERS[this.filter()]));
}
