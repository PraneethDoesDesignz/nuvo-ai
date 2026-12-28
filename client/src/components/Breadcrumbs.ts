import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Give parents a `link`, or an `action` when they share the current route. The current screen has neither. */
export interface Crumb {
  label: string;
  link?: string;
  action?: () => void;
}

/** Goes above every screen title. Home is added for you, so the Home screen passes an empty trail. */
@Component({
  selector: 'app-breadcrumbs',
  imports: [RouterLink],
  template: `
    <nav aria-label="Breadcrumb">
      <ol>
        <li>
          @if (trail().length) {
            <a routerLink="/">Home</a>
          } @else {
            <span aria-current="page">Home</span>
          }
        </li>
        @for (crumb of trail(); track crumb.label) {
          <li>
            <!-- Icon: Lucide, ISC License, https://lucide.dev/license -->
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
            @if (crumb.link) {
              <a [routerLink]="crumb.link">{{ crumb.label }}</a>
            } @else if (crumb.action) {
              <button type="button" (click)="crumb.action()">{{ crumb.label }}</button>
            } @else {
              <span aria-current="page">{{ crumb.label }}</span>
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    :host {
      display: block;
      /* With the page gap and the link's overhang, the text sits at least 40px above the title. */
      margin: calc(-1 * var(--target-overhang)) 0 var(--space-1);
    }
    ol {
      display: flex;
      flex-wrap: wrap;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      color: var(--text-muted);
      font: var(--type-control);
    }
    a,
    button {
      display: inline-flex;
      align-items: center;
      min-height: var(--target);
      padding: 0;
      border: 0;
      background: none;
      color: var(--text-muted);
      font: inherit;
      text-decoration: none;
    }
    a:hover,
    button:hover {
      background: none;
      color: var(--action-hover);
      text-decoration: underline;
    }
    span {
      display: inline-flex;
      align-items: center;
      min-height: var(--target);
      color: var(--text);
    }
    svg {
      margin: 0 var(--space-1);
      transform: translateX(var(--optical-shift));
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class Breadcrumbs {
  readonly trail = input.required<Crumb[]>();
}
