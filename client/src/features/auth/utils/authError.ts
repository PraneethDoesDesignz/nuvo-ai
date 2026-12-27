export function authError(error: unknown): { message: string; invalid: boolean } {
  const { code, name, status } = (error ?? {}) as { code?: string; name?: string; status?: number };
  if (code === 'invalid_credentials')
    return {
      message: "That email and password don't match. Check both and try again.",
      invalid: true,
    };
  if (code === 'mfa_verification_failed')
    return { message: "That code didn't work. Enter the newest one from your app.", invalid: true };
  if (status === 429)
    return { message: 'Too many attempts. Wait a few minutes, then try again.', invalid: false };
  if (name === 'AuthRetryableFetchError')
    return { message: "Couldn't connect. Check your internet and try again.", invalid: false };
  return { message: 'Something went wrong. Try again.', invalid: false };
}
