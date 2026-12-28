import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { LoadingSpinner } from '../../../components';
import { Resume, ResumeService } from '../services/resume.service';
import { openPdf } from '../utils/readResume';

/** Opens as soon as it is rendered. Remove it when `closed` fires. */
@Component({
  selector: 'app-document-preview',
  imports: [LoadingSpinner],
  template: `
    <dialog
      #dialog
      aria-labelledby="preview-title"
      (close)="closed.emit()"
      (click)="$event.target === dialog && dialog.close()"
    >
      <div class="box">
        <header>
          <h2 id="preview-title">{{ resume().file_name }}</h2>
          <button
            class="secondary"
            type="button"
            aria-label="Close preview"
            title="Close preview"
            (click)="dialog.close()"
          >
            <!-- Icon: Lucide, ISC License, https://lucide.dev/license -->
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </header>
        <div class="body" tabindex="0" role="region" aria-label="Document">
          @if (state() === 'loading') {
            <p class="loading muted" role="status">Opening your document<app-loading-spinner /></p>
          } @else if (state() === 'failed') {
            <p class="error" role="alert">Couldn't open this document. Try again.</p>
            <button class="secondary" type="button" (click)="load()">Try again</button>
          }
          @if (html()) {
            <p class="muted">Word layout can look a little different here than in your file.</p>
            <article data-theme="light" [innerHTML]="html()"></article>
          }
          <div #pages class="pages"></div>
        </div>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(896px, 100% - 2 * var(--space-2));
      max-width: none;
      height: calc(100dvh - 2 * var(--space-2));
      max-height: none;
      padding: 0;
      border: 1px solid var(--border);
      border-radius: var(--radius-card);
      background: var(--surface);
      color: var(--text);
    }
    dialog::backdrop {
      background: rgb(0 0 0 / 60%);
    }
    .box {
      display: flex;
      flex-direction: column;
      height: 100%;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
      padding: var(--space-1) var(--space-1) var(--space-1) var(--space-2);
      border-bottom: 1px solid var(--border);
    }
    h2 {
      overflow-wrap: anywhere;
    }
    header button {
      flex: none;
      width: var(--target);
      padding: 0;
      border-color: transparent;
    }
    svg {
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
    }
    .body {
      display: grid;
      flex: 1;
      align-content: start;
      justify-items: start;
      gap: var(--space-2);
      padding: var(--space-2);
      overflow: auto;
      scrollbar-width: none;
      background: var(--background);
      outline-offset: calc(-1 * var(--focus-width));
    }
    .pages {
      display: grid;
      gap: var(--space-2);
      width: 100%;
    }
    article {
      width: 100%;
      padding: clamp(var(--space-2), 6vw, 64px);
      background: var(--surface);
      color: var(--text);
      overflow-wrap: anywhere;
    }
    article ::ng-deep img {
      max-width: 100%;
    }
  `,
})
export class DocumentPreview {
  private readonly resumes = inject(ResumeService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly pages = viewChild.required<ElementRef<HTMLElement>>('pages');

  readonly resume = input.required<Resume>();
  readonly closed = output<void>();
  protected readonly state = signal<'loading' | 'ready' | 'failed'>('loading');
  protected readonly html = signal('');

  constructor() {
    afterNextRender(() => {
      this.dialog().nativeElement.showModal();
      void this.load();
    });
  }

  protected async load() {
    this.state.set('loading');
    this.pages().nativeElement.replaceChildren();
    try {
      const bytes = await this.resumes.original(this.resume());
      if (this.resume().file_path.endsWith('.pdf')) await this.showPdf(bytes);
      else await this.showDocx(bytes);
      this.state.set('ready');
    } catch {
      this.state.set('failed');
    }
  }

  private async showPdf(bytes: ArrayBuffer) {
    const container = this.pages().nativeElement;
    const width = container.clientWidth * Math.min(devicePixelRatio, 2);
    const task = await openPdf(bytes);
    try {
      const pdf = await task.promise;
      for (let number = 1; number <= pdf.numPages && container.isConnected; number++) {
        const page = await pdf.getPage(number);
        const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = '100%';
        canvas.role = 'img';
        canvas.ariaLabel = `Page ${number} of ${pdf.numPages}`;
        container.append(canvas);
        await page.render({ canvas, viewport }).promise;
      }
    } finally {
      await task.destroy();
    }
  }

  private async showDocx(bytes: ArrayBuffer) {
    const { default: mammoth } = await import('mammoth');
    // Angular sanitizes this when it is bound to innerHTML.
    this.html.set((await mammoth.convertToHtml({ arrayBuffer: bytes })).value);
  }
}
