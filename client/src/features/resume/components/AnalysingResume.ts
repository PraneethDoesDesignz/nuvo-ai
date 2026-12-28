import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';

const MESSAGES = [
  'Hmm… your resume looks quite quirky.',
  'Putting on my reading glasses…',
  'Following the bullet points. They went that way.',
  'Counting projects on my fingers…',
  'Looking for numbers. I love a good percentage.',
  'Peeking behind the education section…',
  'Admiring the commas…',
  'Still reading. This can take a minute.',
];
const MESSAGE_MS = 3000;
const TICK_MS = 250;
/** How quickly the estimate slows down. At this time the bar is about 60% full. */
const TYPICAL_MS = 8000;

/** The AI answers in one go, so the bar is an estimate from the time passed. It stops at 95% until `done`. */
@Component({
  selector: 'app-analysing-resume',
  template: `
    <svg viewBox="0 0 320 240" width="320" height="240" aria-hidden="true">
      <path
        class="backdrop"
        d="M40 128C28 74 72 26 134 24c40-2 60 10 96 14 48 6 74 44 66 92-8 50-46 82-104 84-30 1-46 6-78-2-40-8-66-40-74-84Z"
      />
      <g class="chalk">
        <path
          transform="translate(42 30) scale(.8)"
          d="M46 70c-8 0-12-12 0-14 0-12 18-14 22-4 10-4 18 8 10 16-8 4-22 3-32 2Z"
        />
        <path d="m236 52 4 12m12-14-1 13m16-8-7 10" />
        <g transform="translate(45 62) scale(.55)">
          <path class="trail" d="M30 186c18 12 38 10 44-2s-14-16-16-4 20 20 40 12" />
        </g>
      </g>
      <g class="ink character">
        <path class="leg" d="M140 184c0 8-1 14-2 20m34-18c1 8 2 12 4 18" />
        <path
          class="cream"
          d="M140 202c-8-2-20 4-20 12h24c2-4 0-10-4-12Zm34 0c8-3 22 2 23 10l-24 3c-3-4-3-10 1-13Z"
        />
        <path
          class="cream"
          d="M110 52c28-2 52-3 72-2l24 22c2 38 2 76-1 114-32 3-64 3-95 1-3-46-3-90 0-135Z"
        />
        <path class="lilac" d="M182 50c-1 9-1 16 1 23 8 1 15 0 23-1Z" />
        <g class="eyes">
          <circle cx="136" cy="82" r="3" />
          <circle cx="160" cy="82" r="3" />
        </g>
        <path d="M140 92c4 6 12 6 16 0" />
        <path
          class="text"
          d="M126 116c22-2 42 1 64-1m-64 20c18 1 34-2 52 0m-52 20c24-2 40 2 62 0m-62 16c12-1 22 1 34 0"
        />
      </g>
      <g class="glass">
        <path class="ink sage" d="m170 152 8-7 26 28c4 6-4 13-9 8Z" />
        <circle class="ink lens" cx="156" cy="130" r="26" />
        <path class="chalk" d="M140 126c2-8 7-12 14-13" />
      </g>
    </svg>

    <h1>Analysing your resume</h1>
    @for (text of [message()]; track text) {
      <p class="message" aria-hidden="true">{{ text }}</p>
    }
    <div class="progress">
      <div
        class="track"
        role="progressbar"
        aria-label="Estimated progress"
        aria-valuemin="0"
        aria-valuemax="100"
        [attr.aria-valuenow]="percent()"
      >
        <div class="bar" [style.width.%]="percent()"></div>
      </div>
      <span class="nuvo-figure" aria-hidden="true">{{ percent() }}%</span>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      place-content: center;
      justify-items: center;
      gap: var(--space-2);
      width: 100%;
      min-height: 64dvh;
      text-align: center;
    }
    svg {
      max-width: 100%;
      height: auto;
      --plum: #3b1636;
      --cream: #ffe9c7;
    }
    .backdrop {
      fill: var(--primary-600);
    }
    .ink {
      fill: none;
      stroke: var(--plum);
      stroke-width: 3;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .chalk {
      fill: none;
      stroke: var(--cream);
      stroke-width: 3;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .trail {
      stroke-dasharray: 6 8;
    }
    .cream {
      fill: var(--cream);
    }
    .lilac {
      fill: #cda3d6;
    }
    .sage {
      fill: var(--secondary);
    }
    .lens {
      fill: rgb(205 163 214 / 40%);
      stroke-width: 5;
    }
    .leg {
      stroke-width: 5;
    }
    .text {
      stroke: var(--primary);
      stroke-width: 4;
    }
    .eyes {
      fill: var(--plum);
    }
    .message {
      min-height: calc(var(--size-body) * var(--line) * 2);
      color: var(--text-muted);
    }
    .progress {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      width: min(320px, 100%);
    }
    .track {
      flex: 1;
      height: 8px;
      overflow: hidden;
      border-radius: var(--radius-tag);
      background: var(--primary-tint);
    }
    .bar {
      height: 100%;
      border-radius: inherit;
      background: var(--action);
      transition: width 250ms linear;
    }
    .progress span {
      min-width: 40px;
      text-align: right;
    }
    @media (prefers-reduced-motion: no-preference) {
      .glass {
        animation: read 6s ease-in-out infinite;
      }
      .eyes {
        animation: look 6s ease-in-out infinite;
      }
      .character {
        transform-origin: 158px 212px;
        animation: sway 3s ease-in-out infinite alternate;
      }
      .trail {
        animation: walk 1s linear infinite;
      }
      .message {
        animation: appear 400ms var(--ease);
      }
    }
    @keyframes read {
      0%,
      100% {
        transform: translate(-18px, -10px);
      }
      25% {
        transform: translate(28px, -10px);
      }
      50% {
        transform: translate(-18px, 26px);
      }
      75% {
        transform: translate(28px, 26px);
      }
    }
    @keyframes look {
      0%,
      100% {
        transform: translate(-2px, 1px);
      }
      25% {
        transform: translate(3px, 1px);
      }
      50% {
        transform: translate(-2px, 3px);
      }
      75% {
        transform: translate(3px, 3px);
      }
    }
    @keyframes sway {
      from {
        transform: rotate(-1.5deg);
      }
      to {
        transform: rotate(1.5deg);
      }
    }
    @keyframes walk {
      to {
        stroke-dashoffset: -14;
      }
    }
    @keyframes appear {
      from {
        opacity: 0;
      }
    }
  `,
})
export class AnalysingResume {
  readonly done = input(false);
  private readonly elapsed = signal(0);

  protected readonly percent = computed(() =>
    this.done() ? 100 : Math.floor(95 * (1 - Math.exp(-this.elapsed() / TYPICAL_MS))),
  );
  protected readonly message = computed(
    () => MESSAGES[Math.min(Math.floor(this.elapsed() / MESSAGE_MS), MESSAGES.length - 1)],
  );

  constructor() {
    const started = Date.now();
    const timer = setInterval(() => this.elapsed.set(Date.now() - started), TICK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
