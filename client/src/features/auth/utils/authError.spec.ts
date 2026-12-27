import { expect, it } from 'vitest';
import { authError } from './authError';

it.each([
  [{ code: 'invalid_credentials', status: 400 }, "don't match", true],
  [{ code: 'mfa_verification_failed', status: 422 }, 'newest one', true],
  [{ code: 'over_request_rate_limit', status: 429 }, 'Wait a few minutes', false],
  [{ name: 'AuthRetryableFetchError', status: 0 }, "Couldn't connect", false],
  [undefined, 'Something went wrong', false],
])('explains %o', (error, text, invalid) => {
  const result = authError(error);
  expect(result.message).toContain(text);
  expect(result.invalid).toBe(invalid);
});
