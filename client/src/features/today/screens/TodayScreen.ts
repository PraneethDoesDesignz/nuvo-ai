import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../auth';

@Component({
  selector: 'app-today',
  imports: [DatePipe],
  template: `
    <header>
      <span class="nuvo-logo" role="img" aria-label="NuvoAI"></span>
      <button class="secondary" type="button" (click)="signOut()">Sign out</button>
    </header>
    <main>
      <div class="title">
        <h1>Today</h1>
        <p class="muted">{{ today | date: 'EEEE, d MMMM' }}</p>
      </div>
      <p class="error" role="alert">{{ error() }}</p>
      <div class="list">
        <section>
          <h2>New matches</h2>
          <p class="muted">No jobs yet. Roles that fit your resume will show here.</p>
        </section>
        <section>
          <h2>Next interview</h2>
          <p class="muted">No interviews scheduled.</p>
        </section>
        <section>
          <h2>Resume</h2>
          <p class="muted">No resume yet. Its score and gaps will show here.</p>
        </section>
      </div>
    </main>
  `,
  styles: `
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--space-3) var(--space-4);
      border-bottom: 1px solid var(--border);
      background: var(--surface);
    }
    main {
      display: grid;
      gap: var(--space-5);
      max-width: 960px;
      margin: 0 auto;
      padding: var(--space-5) var(--space-4) var(--space-7);
    }
    .title {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--space-1) var(--space-4);
    }
    .list {
      border: 1px solid var(--border);
      border-radius: var(--radius-card);
      background: var(--surface);
    }
    section {
      display: grid;
      gap: var(--space-1);
      padding: var(--space-4);
    }
    section + section {
      border-top: 1px solid var(--border);
    }
    @media (min-width: 640px) {
      header {
        padding-inline: var(--space-6);
      }
      main {
        padding: var(--space-6);
      }
      section {
        grid-template-columns: 200px 1fr;
        align-items: baseline;
        padding: var(--space-5);
      }
    }
  `,
})
export class TodayScreen {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly today = new Date();
  protected readonly error = signal('');

  protected async signOut() {
    try {
      await this.auth.signOut();
      await this.router.navigateByUrl('/login');
    } catch {
      this.error.set('Could not sign out. Try again.');
    }
  }
}
