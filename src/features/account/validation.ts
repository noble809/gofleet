/** Account form validation. Errors are keys in the "account" namespace. */

export const PASSWORD_MIN = 8;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export type AccountFieldErrors = Partial<Record<'name' | 'email' | 'password' | 'confirm', string>>;

export function validateEmail(email: string): string | undefined {
  return EMAIL.test(email.trim()) ? undefined : 'errors.email';
}

export function validatePassword(password: string): string | undefined {
  return password.length >= PASSWORD_MIN ? undefined : 'errors.passwordLength';
}

export function validateSignUp(input: { name: string; email: string; password: string }): AccountFieldErrors {
  const errors: AccountFieldErrors = {};
  if (!input.name.trim()) errors.name = 'errors.required';
  const email = validateEmail(input.email);
  if (email) errors.email = email;
  const password = validatePassword(input.password);
  if (password) errors.password = password;
  return errors;
}

export function validateSignIn(input: { email: string; password: string }): AccountFieldErrors {
  const errors: AccountFieldErrors = {};
  const email = validateEmail(input.email);
  if (email) errors.email = email;
  if (!input.password) errors.password = 'errors.required';
  return errors;
}

export function validateNewPassword(password: string, confirm: string): AccountFieldErrors {
  const errors: AccountFieldErrors = {};
  const p = validatePassword(password);
  if (p) errors.password = p;
  else if (password !== confirm) errors.confirm = 'errors.passwordMatch';
  return errors;
}

/** Only follow in-site "next" links after signing in (no open redirects). */
export function safeNext(next: string | null, fallback: string): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : fallback;
}
