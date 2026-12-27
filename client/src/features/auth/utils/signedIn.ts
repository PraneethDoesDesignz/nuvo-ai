import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const signedIn: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const step = await auth.nextStep().catch(() => 'password');
  return step === 'done' || router.parseUrl('/login');
};
