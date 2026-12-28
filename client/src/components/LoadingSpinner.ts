import { Component } from '@angular/core';

/** Decorative: always place it to the right of text such as "Saving…". Set `font-size` to resize it. */
@Component({
  selector: 'app-loading-spinner',
  template: '',
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: inline-block;
      flex: none;
      width: 1.25em;
      height: 1.25em;
      border: 0.15em solid currentColor;
      border-right-color: transparent;
      border-radius: 50%;
      animation: spin 800ms linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(1turn);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host {
        animation: none;
      }
    }
  `,
})
export class LoadingSpinner {}
