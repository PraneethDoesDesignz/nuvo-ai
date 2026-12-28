import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '../../../navigation/AppNavigator';
import { ResumeService } from '../../resume';
import { SUPABASE } from '../../../core/network/supabase';
import { AuthService } from './auth.service';

function setup(currentLevel: string | null, nextLevel: string | null) {
  const ok = (data: unknown) => vi.fn().mockResolvedValue({ data, error: null });
  const mfa = {
    getAuthenticatorAssuranceLevel: ok({ currentLevel, nextLevel }),
    listFactors: ok({
      all: [
        { id: 'old', status: 'unverified' },
        { id: 'live', status: 'verified' },
      ],
      totp: [{ id: 'live' }],
    }),
    unenroll: ok({}),
    enroll: ok({ id: 'new', totp: { qr_code: 'data:image/svg+xml;utf-8,<svg/>', secret: 'KEY' } }),
    challengeAndVerify: ok({}),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: SUPABASE, useValue: { auth: { mfa } } },
      { provide: ResumeService, useValue: { current: async () => null } },
    ],
  });
  return mfa;
}

describe('AuthService', () => {
  it.each([
    [null, null, 'password'],
    ['aal1', 'aal1', 'enroll'],
    ['aal1', 'aal2', 'code'],
    ['aal2', 'aal2', 'done'],
  ])('level %s with %s available needs %s', async (current, next, step) => {
    setup(current, next);
    expect(await TestBed.inject(AuthService).nextStep()).toBe(step);
  });

  it('removes only abandoned factors before enrolling', async () => {
    const mfa = setup('aal1', 'aal1');
    expect((await TestBed.inject(AuthService).enroll()).factorId).toBe('new');
    expect(mfa.unenroll.mock.calls).toEqual([[{ factorId: 'old' }]]);
    expect(mfa.enroll).toHaveBeenCalledWith({ factorType: 'totp', issuer: 'NuvoAI' });
  });

  it('reports a rejected code', async () => {
    const mfa = setup('aal1', 'aal2');
    mfa.challengeAndVerify.mockResolvedValue({ data: null, error: new Error('Invalid code') });
    await expect(TestBed.inject(AuthService).verify('000000')).rejects.toThrow('Invalid code');
  });
});

describe('Routes', () => {
  it.each([
    ['aal1', '/login', '[name=code]'],
    [null, '/login', '[name=password]'],
    ['aal2', '/', 'app-home'],
  ])('level %s opening the app lands on %s', async (level, url, content) => {
    setup(level, level && 'aal2');
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe(url);
    expect(harness.fixture.nativeElement.querySelector(content)).toBeTruthy();
  });
});
