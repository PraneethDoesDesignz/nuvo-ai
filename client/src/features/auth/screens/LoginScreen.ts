import { Component, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { LoadingSpinner } from '../../../components';
import { AuthService, Step } from '../services/auth.service';
import { authError } from '../utils/authError';

@Component({
  selector: 'app-login',
  imports: [LoadingSpinner],
  templateUrl: './LoginScreen.html',
  styleUrl: './LoginScreen.css',
})
export class LoginScreen implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly step = signal<Step | 'loading'>('loading');
  protected readonly busy = signal(false);
  protected readonly error = signal<{ message: string; invalid: boolean } | null>(null);
  protected readonly showPassword = signal(false);
  protected readonly copied = signal(false);
  private readonly setupHeading = viewChild<ElementRef<HTMLElement>>('setupHeading');
  private readonly codeInput = viewChild<ElementRef<HTMLElement>>('code');
  protected readonly setup = signal<{ factorId: string; qr: string; secret: string } | null>(null);

  constructor() {
    // First-time setup starts at the heading, because the QR code comes before the field.
    effect(() => (this.setupHeading() ?? this.codeInput())?.nativeElement.focus());
  }

  ngOnInit() {
    return this.run(() => this.advance());
  }

  protected submitPassword(event: Event, email: string, password: string) {
    event.preventDefault();
    return this.run(async () => {
      await this.auth.signIn(email, password);
      await this.advance();
    });
  }

  protected submitCode(event: Event, code: string) {
    event.preventDefault();
    return this.run(async () => {
      await this.auth.verify(code.replace(/\s/g, ''), this.setup()?.factorId);
      await this.advance();
    });
  }

  protected async copyKey(secret: string) {
    try {
      await navigator.clipboard.writeText(secret);
      this.copied.set(true);
    } catch {
      this.error.set({ message: "Couldn't copy. Select the key and copy it.", invalid: false });
    }
  }

  protected startAgain() {
    return this.run(async () => {
      await this.auth.signOut();
      this.setup.set(null);
      await this.advance();
    });
  }

  private async advance() {
    const step = await this.auth.nextStep();
    if (step === 'done') {
      await this.router.navigateByUrl('/');
      return;
    }
    if (step === 'enroll') this.setup.set(await this.auth.enroll());
    this.step.set(step);
  }

  private async run(action: () => Promise<void>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(authError(e));
      if (this.step() === 'loading') this.step.set('password');
    } finally {
      this.busy.set(false);
    }
  }
}
