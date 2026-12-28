import { afterNextRender, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { LoadingSpinner } from './LoadingSpinner';

/** For actions that cannot be undone. Opens when rendered; remove it when `closed` fires. Put the message inside. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [LoadingSpinner],
  template: `
    <dialog
      #dialog
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      (cancel)="busy() && $event.preventDefault()"
      (close)="closed.emit()"
    >
      <h2 id="confirm-title">{{ heading() }}</h2>
      <p id="confirm-message"><ng-content /></p>
      <p class="error" role="alert">{{ error() }}</p>
      <div>
        <button class="secondary" type="button" [disabled]="busy()" (click)="dialog.close()">
          Cancel
        </button>
        <button class="danger" type="button" [disabled]="busy()" (click)="confirmed.emit()">
          {{ busy() ? busyLabel() : confirmLabel() }}
          @if (busy()) {
            <app-loading-spinner />
          }
        </button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(480px, 100% - 2 * var(--space-2));
      padding: var(--space-3);
      border: 1px solid var(--border);
      border-radius: var(--radius-card);
      background: var(--surface);
      color: var(--text);
    }
    dialog::backdrop {
      background: rgb(0 0 0 / 60%);
    }
    p {
      margin-top: var(--space-2);
    }
    div {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: var(--space-1);
      margin-top: var(--space-3);
    }
    .danger:not(:disabled) {
      border-color: var(--error);
      background: var(--error);
      color: var(--surface);
    }
  `,
})
export class ConfirmDialog {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly heading = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly busyLabel = input.required<string>();
  readonly busy = input(false);
  readonly error = input('');
  readonly confirmed = output<void>();
  readonly closed = output<void>();

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }
}
