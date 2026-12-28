import { Component } from '@angular/core';
import { Breadcrumbs, SampleNotice } from '../../../components';

const EMAILS = [
  {
    from: 'Fieldwork Studio',
    subject: 'Your interview on 6 January',
    received: 'Today, 9:20 am',
    job: 'Front-end Developer',
    finding: 'Looks like an interview invitation.',
    action: 'Move to Interview',
  },
  {
    from: 'Paper Kite',
    subject: 'A short call about the UX Designer role',
    received: 'Yesterday',
    job: 'UX Designer',
    finding: 'Looks like a screening call.',
    action: 'Move to Screening',
  },
  {
    from: 'Lantern Works',
    subject: 'We received your application',
    received: '20 December',
    job: 'UI Developer',
    finding: 'Confirms your application. Nothing to do.',
  },
];

@Component({
  selector: 'app-inbox',
  imports: [Breadcrumbs, SampleNotice],
  template: `
    <div class="page wide">
      <app-breadcrumbs [trail]="[{ label: 'Inbox' }]" />
      <h1>Inbox</h1>
      <app-sample-notice />
      <p class="muted">Emails from employers about jobs in your pipeline.</p>
      <ul class="list">
        @for (email of emails; track email.subject) {
          <li>
            <div>
              <h2>{{ email.subject }}</h2>
              <p>{{ email.from }}</p>
              <p class="muted">{{ email.job }}</p>
              <p class="muted">{{ email.received }}</p>
            </div>
            <div class="finding">
              <p>{{ email.finding }}</p>
              @if (email.action) {
                <button class="secondary" type="button" disabled>{{ email.action }}</button>
              }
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
    .finding {
      display: grid;
      align-content: start;
      justify-items: start;
      gap: var(--space-1);
    }
    @media (min-width: 640px) {
      li {
        grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      }
    }
  `,
})
export class InboxScreen {
  protected readonly emails = EMAILS;
}
