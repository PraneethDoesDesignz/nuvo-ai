import { Component } from '@angular/core';
import { Breadcrumbs, SampleNotice } from '../../../components';

@Component({
  selector: 'app-settings',
  imports: [Breadcrumbs, SampleNotice],
  template: `
    <div class="page wide">
      <app-breadcrumbs [trail]="[{ label: 'Settings' }]" />
      <h1>Settings</h1>
      <app-sample-notice />
      <p class="muted">Nothing here can be changed yet.</p>
      <div class="list">
        <section>
          <h2>Job preferences</h2>
          <fieldset disabled>
            <legend class="hidden">Job preferences</legend>
            <label>Roles <input value="Front-end developer, Product designer" /></label>
            <label>Places <input value="Remote, Hyderabad, Bengaluru" /></label>
            <label>Lowest salary <input value="₹6 lakh a year" /></label>
            <label>Most experience asked for <input value="2 years" /></label>
          </fieldset>
        </section>
        <section>
          <h2>Job sources</h2>
          <ul>
            <li>FreeHire <span class="muted">Working. Last checked today at 9 am.</span></li>
            <li>Job alert emails <span class="muted">Not set up</span></li>
          </ul>
        </section>
        <section>
          <h2>Your data</h2>
          <div class="choices">
            <button class="secondary" type="button" disabled>Export My Data</button>
            <button class="secondary" type="button" disabled>Delete My Data</button>
          </div>
        </section>
      </div>
    </div>
  `,
  styles: `
    fieldset {
      display: grid;
      gap: var(--space-2);
      max-width: 480px;
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    input:disabled {
      color: var(--text-muted);
    }
    .hidden {
      position: absolute;
      padding: 0;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    ul {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li span {
      display: block;
    }
  `,
})
export class SettingsScreen {}
