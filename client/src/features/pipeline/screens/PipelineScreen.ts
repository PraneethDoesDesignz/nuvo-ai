import { Component } from '@angular/core';
import { Breadcrumbs, SampleNotice } from '../../../components';

const STAGES = [
  {
    name: 'Saved',
    jobs: [
      { role: 'Junior Front-end Developer', company: 'Northlight Labs', next: 'Closes 10 January' },
      { role: 'Product Designer', company: 'Copper Lane', next: 'No closing date' },
    ],
  },
  {
    name: 'Applied',
    jobs: [
      { role: 'UI Developer', company: 'Lantern Works', next: 'Follow up? Applied 8 days ago' },
      { role: 'Angular Developer', company: 'Quiet Harbor', next: 'Applied 2 days ago' },
    ],
  },
  {
    name: 'Screening',
    jobs: [{ role: 'UX Designer', company: 'Paper Kite', next: 'Call on 4 January' }],
  },
  {
    name: 'Interview',
    jobs: [
      { role: 'Front-end Developer', company: 'Fieldwork Studio', next: 'Round 2 on 6 January' },
    ],
  },
  { name: 'Offer', jobs: [] },
];

@Component({
  selector: 'app-pipeline',
  imports: [Breadcrumbs, SampleNotice],
  template: `
    <div class="page wide">
      <app-breadcrumbs [trail]="[{ label: 'Pipeline' }]" />
      <h1>Pipeline</h1>
      <app-sample-notice />
      <div class="stages">
        @for (stage of stages; track stage.name) {
          <section>
            <h2>
              {{ stage.name }} <span class="nuvo-figure muted">{{ stage.jobs.length }}</span>
            </h2>
            @for (job of stage.jobs; track job.company) {
              <article>
                <h3>{{ job.role }}</h3>
                <p>{{ job.company }}</p>
                <p class="muted">{{ job.next }}</p>
              </article>
            } @empty {
              <p class="muted">No jobs at this stage.</p>
            }
          </section>
        }
      </div>
    </div>
  `,
  styles: `
    .stages {
      display: grid;
      gap: var(--space-3);
    }
    section {
      display: grid;
      align-content: start;
      gap: var(--space-1);
    }
    article {
      padding: var(--space-2);
      border: 1px solid var(--border);
      border-radius: var(--radius-card);
      background: var(--surface);
    }
    h3 {
      margin: 0;
      font: var(--type-control);
    }
    @media (min-width: 1200px) {
      .stages {
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: var(--space-2);
      }
    }
  `,
})
export class PipelineScreen {
  protected readonly stages = STAGES;
}
