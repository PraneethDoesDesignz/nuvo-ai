import { afterNextRender, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { JobChange, SavedJob, STAGES } from '../services/pipeline.service';

const SAVE_AFTER_MS = 800;
const FIELDS = [
  { name: 'title', label: 'Job title', type: 'text' },
  { name: 'company', label: 'Company', type: 'text' },
  { name: 'applied_on', label: 'Applied on', type: 'date' },
  { name: 'next_step', label: 'Next step', type: 'text' },
  { name: 'place', label: 'Location', type: 'text' },
  { name: 'salary', label: 'Salary', type: 'text' },
  { name: 'link', label: 'Link', type: 'url' },
] as const;

/** One job, opened beside the board. Every field saves by itself. */
@Component({
  selector: 'app-job-panel',
  template: `
    <dialog #dialog aria-labelledby="job-heading" (close)="finish(notes.value)">
      <div class="top">
        <p class="muted" role="status">{{ state() }}</p>
        <button class="secondary" type="button" (click)="dialog.close()">Close</button>
      </div>
      <h2 id="job-heading">{{ job().title || 'New Job' }}</h2>
      <div class="fields">
        <label for="job-stage">Stage</label>
        <select id="job-stage" #stage (change)="changed.emit({ stage: $any(stage.value) })">
          @for (option of stages; track option) {
            <option [selected]="option === job().stage">{{ option }}</option>
          }
        </select>
        @for (field of fields; track field.name) {
          <label [for]="'job-' + field.name">{{ field.label }}</label>
          <input
            #box
            [id]="'job-' + field.name"
            [type]="field.type"
            [value]="job()[field.name] ?? ''"
            (change)="save(field.name, box.value)"
          />
        }
      </div>
      @if (job().link) {
        <a [href]="job().link" target="_blank" rel="noopener noreferrer">Open Job</a>
      }
      <label class="notes">
        Notes
        <textarea
          #notes
          rows="8"
          placeholder="Who you spoke to, what they asked, what to do next"
          [value]="job().notes"
          (input)="later(notes.value)"
        ></textarea>
      </label>
      <button class="secondary delete" type="button" (click)="deleted.emit()">Delete Job</button>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(560px, 100%);
      max-width: none;
      height: 100dvh;
      max-height: none;
      margin: 0 0 0 auto;
      padding: var(--space-3);
      border: 0;
      border-left: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      scrollbar-width: none;
    }
    dialog::backdrop {
      background: rgb(0 0 0 / 60%);
    }
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
      margin-bottom: var(--space-2);
    }
    .fields {
      display: grid;
      gap: var(--space-1) var(--space-2);
      margin-top: var(--space-3);
    }
    a {
      display: inline-flex;
      align-items: center;
      min-height: var(--target);
    }
    .notes {
      margin: var(--space-2) 0 var(--space-3);
    }
    textarea {
      resize: vertical;
    }
    .delete {
      color: var(--error);
    }
    @media (min-width: 480px) {
      .fields {
        grid-template-columns: 120px minmax(0, 1fr);
        align-items: center;
      }
    }
  `,
})
export class JobPanel {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private timer?: ReturnType<typeof setTimeout>;

  readonly job = input.required<SavedJob>();
  readonly state = input('');
  readonly changed = output<JobChange>();
  readonly deleted = output<void>();
  readonly closed = output<void>();
  protected readonly stages = STAGES;
  protected readonly fields = FIELDS;

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  protected save(name: (typeof FIELDS)[number]['name'], value: string) {
    this.changed.emit({ [name]: name === 'applied_on' ? value || null : value.trim() });
  }

  protected later(notes: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.changed.emit({ notes }), SAVE_AFTER_MS);
  }

  protected finish(notes: string) {
    clearTimeout(this.timer);
    if (notes !== this.job().notes) this.changed.emit({ notes });
    this.closed.emit();
  }
}
