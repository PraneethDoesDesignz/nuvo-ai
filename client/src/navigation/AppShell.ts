import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../features/auth';
import { MENU_GROUPS } from './menuItems';

@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './AppShell.html',
  styleUrl: './AppShell.css',
  host: {
    '(document:keydown.escape)': 'closeMenu()',
    '(window:resize)': 'closeOnDesktop()',
  },
})
export class AppShell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toggle = viewChild.required<ElementRef<HTMLButtonElement>>('toggle');
  protected readonly error = signal('');
  protected readonly groups = MENU_GROUPS;
  protected readonly menuOpen = signal(false);

  protected closeMenu() {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    this.toggle().nativeElement.focus();
  }

  // The menu keeps the page inert, and desktop has no button to close it.
  protected closeOnDesktop() {
    if (matchMedia('(min-width: 900px)').matches) this.menuOpen.set(false);
  }

  protected async signOut() {
    this.menuOpen.set(false);
    this.error.set('');
    try {
      await this.auth.signOut();
      await this.router.navigateByUrl('/login');
    } catch {
      this.error.set("Couldn't sign out. Try again.");
    }
  }
}
