import { Component } from '@angular/core';
import { Breadcrumbs, SampleNotice } from '../../../components';
import { NotesBoard } from '../components/NotesBoard';

const PLAN = {
  job: 'Front-end Developer, Fieldwork Studio',
  when: 'Round 2 on 6 January',
  days: [
    { day: 'Day 1', work: 'Review component design and signals in Angular.' },
    { day: 'Day 2', work: 'Practise explaining the checkout project in two minutes.' },
    { day: 'Day 3', work: 'Try one accessibility fix and note what changed.' },
  ],
  questions: [
    'How would you make a slow page load faster?',
    'Tell me about a time you disagreed with a design.',
    'How do you test a form?',
  ],
};
const STORIES = [
  {
    title: 'Fixing a confusing checkout',
    confirmed: true,
    skills: 'Problem solving, Angular',
    parts: [
      { name: 'Situation', text: 'Shoppers could not see why their payment details were refused.' },
      { name: 'Task', text: 'Make errors clear without slowing the form down.' },
      { name: 'Action', text: 'Added checks beside each field and rewrote the messages.' },
      { name: 'Result', text: 'Shoppers could correct errors before submitting.' },
    ],
  },
  {
    title: 'Running user interviews',
    confirmed: false,
    skills: 'Research, communication',
    parts: [
      { name: 'Situation', text: 'The team was unsure why people left during sign-up.' },
      { name: 'Task', text: 'Find the main reasons.' },
      { name: 'Action', text: 'Interviewed people who had stopped halfway.' },
      { name: 'Result', text: 'Missing. What changed after the interviews?' },
    ],
  },
];

@Component({
  selector: 'app-prep',
  imports: [Breadcrumbs, NotesBoard, SampleNotice],
  template: `
    <div class="page wide">
      <app-breadcrumbs [trail]="[{ label: 'Prep' }]" />
      <h1>Prep</h1>
      <app-notes-board />
      <app-sample-notice />

      <div class="list">
        <section>
          <h2>Next interview</h2>
          <div>
            <p>{{ plan.job }}</p>
            <p class="muted">{{ plan.when }}</p>
          </div>
        </section>
        <section>
          <h2>Day by day</h2>
          <ul>
            @for (item of plan.days; track item.day) {
              <li>
                <strong>{{ item.day }}</strong> {{ item.work }}
              </li>
            }
          </ul>
        </section>
        <section>
          <h2>Questions</h2>
          <div>
            <p class="muted">Likely, not confirmed</p>
            <ul>
              @for (question of plan.questions; track question) {
                <li>{{ question }}</li>
              }
            </ul>
          </div>
        </section>
      </div>

      <h2>Your stories</h2>
      <div class="stories">
        @for (story of stories; track story.title) {
          <details>
            <summary>
              <span>{{ story.title }}</span>
              <span class="tag">{{ story.confirmed ? 'Confirmed' : 'Draft' }}</span>
              <span class="muted">{{ story.skills }}</span>
            </summary>
            <dl>
              @for (part of story.parts; track part.name) {
                <dt>{{ part.name }}</dt>
                <dd>{{ part.text }}</dd>
              }
            </dl>
          </details>
        }
      </div>
    </div>
  `,
  styles: `
    ul {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    p + ul {
      margin-top: var(--space-1);
    }
    strong {
      font-weight: var(--weight-medium);
    }
    .stories {
      display: grid;
      align-items: start;
      gap: var(--space-2);
    }
    details {
      border: 1px solid var(--border);
      border-radius: var(--radius-card);
      background: var(--surface);
    }
    summary {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 var(--space-1);
      min-height: var(--target);
      padding: var(--space-2);
      border-radius: inherit;
      font: var(--type-control);
      cursor: pointer;
    }
    summary .muted {
      flex-basis: 100%;
      font: var(--type-body);
    }
    dl {
      margin: 0;
      padding: 0 var(--space-2) var(--space-2);
    }
    dt {
      font: var(--type-control);
    }
    dd {
      margin: 0 0 var(--space-1);
      color: var(--text-muted);
    }
    @media (min-width: 900px) {
      .stories {
        grid-template-columns: 1fr 1fr;
      }
    }
  `,
})
export class PrepScreen {
  protected readonly plan = PLAN;
  protected readonly stories = STORIES;
}
