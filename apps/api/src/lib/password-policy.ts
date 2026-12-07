import { PASSWORD_MAX, type FieldError } from '@fjkm/contracts';
import { COMMON_BASES } from './common-passwords.js';

const MIN_IDENTITY_PART = 3;

const isGuessable = (password: string) => {
  const lower = password.toLowerCase();
  return /^\d+$/.test(lower) || new Set(lower).size === 1 || COMMON_BASES.has(lower.replace(/[^a-z]+$/, ''));
};

const containsIdentity = (password: string, who: { email: string; name: string }) => {
  const parts = [who.email.split('@')[0] ?? '', ...who.name.split(/\s+/), ...(who.email.split('@')[0] ?? '').split(/[._-]/)];
  const lower = password.toLowerCase();
  return parts.some((part) => part.length >= MIN_IDENTITY_PART && lower.includes(part.toLowerCase()));
};

/** AUTH §8 : longueur, mots devinables, identité. Pas de règle de composition arbitraire. */
export function checkPassword(password: string, who: { email: string; name: string }, min: number): FieldError | null {
  const fail = (code: string, message: string): FieldError => ({ field: 'password', code, message });
  if (password.length < min) return fail('too_short', `Password is too short (min ${min}).`);
  if (password.length > PASSWORD_MAX) return fail('too_long', `Password is too long (max ${PASSWORD_MAX}).`);
  if (isGuessable(password)) return fail('too_common', 'Password is too common.');
  if (containsIdentity(password, who)) return fail('contains_identity', 'Password contains your name or e-mail.');
  return null;
}
