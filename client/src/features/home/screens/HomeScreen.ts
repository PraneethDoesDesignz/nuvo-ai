import { Component, computed, signal } from '@angular/core';
import { Breadcrumbs, SampleNotice } from '../../../components';

const PERIODS = {
  '30 days': { saved: 14, applied: 8, screening: 3, interview: 1, offer: 0, responses: 4 },
  '90 days': { saved: 38, applied: 24, screening: 9, interview: 4, offer: 1, responses: 13 },
  'All time': { saved: 52, applied: 34, screening: 12, interview: 6, offer: 1, responses: 18 },
};
const SMALLEST_GROUP_FOR_RATES = 10;

@Component({
  selector: 'app-home',
  imports: [Breadcrumbs, SampleNotice],
  template: `
    <div class="page wide">
      <app-breadcrumbs [trail]="[]" />
      <h1>Home</h1>
      <app-sample-notice />
      <div class="choices" role="group" aria-label="Time period">
        @for (name of periods; track name) {
          <button
            class="secondary"
            type="button"
            [attr.aria-pressed]="period() === name"
            (click)="period.set(name)"
          >
            {{ name }}
          </button>
        }
      </div>

      <dl class="tiles">
        @for (tile of tiles(); track tile.name) {
          <div>
            <dt>{{ tile.name }}</dt>
            <dd class="nuvo-score">{{ tile.value }}</dd>
            <dd class="muted">{{ tile.note }}</dd>
          </div>
        }
      </dl>

      <section class="funnel">
        <h2 id="funnel-title">How far your jobs got</h2>
        <table aria-labelledby="funnel-title">
          <thead>
            <tr>
              <th scope="col">Stage reached</th>
              <th scope="col">Jobs</th>
            </tr>
          </thead>
          <tbody>
            @for (stage of funnel(); track stage.name) {
              <tr>
                <th scope="row">{{ stage.name }}</th>
                <td>
                  <span
                    class="bar"
                    [style.width]="'calc((100% - 40px) * ' + stage.share + ')'"
                  ></span>
                  <span class="nuvo-figure">{{ stage.count }}</span>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </section>
    </div>
  `,
  styles: `
    dl,
    dd {
      margin: 0;
    }
    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: var(--space-2);
    }
    .tiles > div,
    .funnel {
      padding: var(--space-3);
      border: 1px solid var(--border);
      border-radius: var(--radius-card);
      background: var(--surface);
    }
    table {
      width: 100%;
      margin-top: var(--space-2);
      border-collapse: collapse;
    }
    thead {
      color: var(--text-muted);
    }
    th:first-child {
      width: 128px;
    }
    th {
      padding: var(--space-1) var(--space-1) var(--space-1) 0;
      font: var(--type-body);
      text-align: left;
    }
    td {
      padding: var(--space-1) 0;
      white-space: nowrap;
    }
    .bar {
      display: inline-block;
      margin-right: var(--space-1);
      vertical-align: middle;
      height: 16px;
      border-radius: 0 4px 4px 0;
      background: var(--action);
      transition: width var(--slow) var(--ease);
    }
  `,
})
export class HomeScreen {
  protected readonly periods = Object.keys(PERIODS) as (keyof typeof PERIODS)[];
  protected readonly period = signal<keyof typeof PERIODS>('90 days');

  protected readonly tiles = computed(() => {
    const { applied, responses, interview, offer } = PERIODS[this.period()];
    // A percentage of a handful of applications says very little.
    const rate = (count: number) =>
      applied < SMALLEST_GROUP_FOR_RATES
        ? { value: `${count}`, note: `of ${applied} applications` }
        : {
            value: `${Math.round((count / applied) * 100)}%`,
            note: `${count} of ${applied} applications`,
          };
    return [
      { name: 'Applications', value: `${applied}`, note: 'Sent' },
      { name: 'Got a reply', ...rate(responses) },
      { name: 'Reached interview', ...rate(interview) },
      { name: 'Offers', value: `${offer}`, note: 'Received' },
    ];
  });
  protected readonly funnel = computed(() => {
    const { saved, applied, screening, interview, offer } = PERIODS[this.period()];
    return [
      { name: 'Saved', count: saved },
      { name: 'Applied', count: applied },
      { name: 'Screening', count: screening },
      { name: 'Interview', count: interview },
      { name: 'Offer', count: offer },
    ].map((stage) => ({ ...stage, share: stage.count / saved }));
  });
}
