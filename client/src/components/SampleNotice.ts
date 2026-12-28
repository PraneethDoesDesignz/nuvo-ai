import { Component } from '@angular/core';

/** Goes under the title of a screen that shows made-up content. Remove it when the screen uses real data. */
@Component({
  selector: 'app-sample-notice',
  template: `<p><span class="tag">Sample</span> A preview of this screen with made-up data.</p>`,
  styles: `
    p {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-1);
      color: var(--text-muted);
    }
  `,
})
export class SampleNotice {}
