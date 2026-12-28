import { afterNextRender, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { Contact, ContactChange, STATUSES } from '../services/tracker.service';

const SAVE_AFTER_MS = 800;

/** One contact, opened beside the table. Every field saves by itself. */
@Component({
  selector: 'app-contact-panel',
  template: `
    <dialog #dialog aria-labelledby="contact-title" (close)="finish(notes.value)">
      <div class="top">
        <p class="muted" role="status">{{ state() }}</p>
        <button class="secondary" type="button" (click)="dialog.close()">Close</button>
      </div>
      <h2 id="contact-title">{{ contact().name || contact().company || 'New Contact' }}</h2>
      <div class="fields">
        <label for="contact-name">Name</label>
        <input
          #name
          id="contact-name"
          [value]="contact().name"
          (change)="changed.emit({ name: name.value.trim() })"
        />
        <label for="contact-company">Company</label>
        <input
          #company
          id="contact-company"
          [value]="contact().company"
          (change)="changed.emit({ company: company.value.trim() })"
        />
        <label for="contact-status">Status</label>
        <select id="contact-status" #status (change)="changed.emit({ status: $any(status.value) })">
          @for (option of statuses; track option) {
            <option [selected]="option === contact().status">{{ option }}</option>
          }
        </select>
        <label for="contact-date">Last contacted</label>
        <input
          #date
          id="contact-date"
          type="date"
          [value]="contact().contacted_on ?? ''"
          (change)="changed.emit({ contacted_on: date.value || null })"
        />
        <label for="contact-email">Email</label>
        <input
          #email
          id="contact-email"
          type="email"
          [value]="contact().email"
          (change)="changed.emit({ email: email.value.trim() })"
        />
        <label for="contact-phone">Phone</label>
        <input
          #phone
          id="contact-phone"
          type="tel"
          [value]="contact().phone"
          (change)="changed.emit({ phone: phone.value.trim() })"
        />
        <label for="contact-link">Link</label>
        <input
          #link
          id="contact-link"
          type="url"
          [value]="contact().link"
          (change)="changed.emit({ link: link.value.trim() })"
        />
      </div>
      <div class="actions">
        @if (contact().email) {
          <a [href]="'mailto:' + contact().email">Email</a>
        }
        @if (contact().phone) {
          <a [href]="'tel:' + contact().phone">Call</a>
        }
        @if (contact().link) {
          <a [href]="contact().link" target="_blank" rel="noopener noreferrer">Open Link</a>
        }
      </div>
      <label class="notes">
        Notes
        <textarea
          #notes
          rows="10"
          placeholder="What you said, what they said, what to do next"
          [value]="contact().notes"
          (input)="later(notes.value)"
        ></textarea>
      </label>
      <button class="secondary delete" type="button" (click)="deleted.emit()">
        Delete Contact
      </button>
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
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--space-3);
      margin: var(--space-1) 0;
    }
    a {
      display: inline-flex;
      align-items: center;
      min-width: var(--target);
      min-height: var(--target);
    }
    .notes {
      margin: var(--space-1) 0 var(--space-3);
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
export class ContactPanel {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private timer?: ReturnType<typeof setTimeout>;

  readonly contact = input.required<Contact>();
  readonly state = input('');
  readonly changed = output<ContactChange>();
  readonly deleted = output<void>();
  readonly closed = output<void>();
  protected readonly statuses = STATUSES;

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  protected later(notes: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.changed.emit({ notes }), SAVE_AFTER_MS);
  }

  protected finish(notes: string) {
    clearTimeout(this.timer);
    if (notes !== this.contact().notes) this.changed.emit({ notes });
    this.closed.emit();
  }
}
