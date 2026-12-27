import { inject, Injectable } from '@angular/core';
import { SUPABASE } from '../../../core/network/supabase';

export type Step = 'password' | 'enroll' | 'code' | 'done';

function unwrap<T>({ data, error }: { data: T; error: Error | null }) {
  if (error) throw error;
  return data as NonNullable<T>;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = inject(SUPABASE).auth;

  /** What the user still has to do. The database enforces the same rule. */
  async nextStep(): Promise<Step> {
    const { currentLevel, nextLevel } = unwrap(
      await this.auth.mfa.getAuthenticatorAssuranceLevel(),
    );
    if (!currentLevel) return 'password';
    if (currentLevel === 'aal2') return 'done';
    return nextLevel === 'aal2' ? 'code' : 'enroll';
  }

  async signIn(email: string, password: string) {
    const { error } = await this.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async enroll() {
    // An abandoned setup leaves an unverified factor that would block a new one.
    const { all } = unwrap(await this.auth.mfa.listFactors());
    for (const factor of all.filter((f) => f.status === 'unverified')) {
      unwrap(await this.auth.mfa.unenroll({ factorId: factor.id }));
    }
    const { id, totp } = unwrap(
      await this.auth.mfa.enroll({ factorType: 'totp', issuer: 'NuvoAI' }),
    );
    return { factorId: id, qr: totp.qr_code, secret: totp.secret };
  }

  async verify(code: string, factorId?: string) {
    factorId ??= unwrap(await this.auth.mfa.listFactors()).totp[0].id;
    unwrap(await this.auth.mfa.challengeAndVerify({ factorId, code }));
  }

  async signOut() {
    const { error } = await this.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }
}
