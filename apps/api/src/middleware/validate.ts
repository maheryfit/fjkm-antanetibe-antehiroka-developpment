import type { FieldError } from '@fjkm/contracts';
import type { z } from 'zod';
import { AppError } from '../lib/errors.js';

function fieldErrors(issue: z.core.$ZodIssue, input: unknown): FieldError[] {
  const path = issue.path.map(String).join('.');
  if (issue.code === 'unrecognized_keys') {
    return issue.keys.map((key) => ({ field: path ? `${path}.${key}` : key, code: 'unknown_field', message: 'Unknown field.' }));
  }
  const missing = issue.path.reduce<unknown>((value, key) => (value as Record<PropertyKey, unknown> | undefined)?.[key], input) === undefined;
  const code = missing ? 'required' : issue.code === 'too_big' ? 'too_long' : issue.code === 'too_small' ? 'too_short' : 'invalid';
  return [{ field: path || '(root)', code, message: issue.message }];
}

/** Toute entrée passe par un schéma strict ; les erreurs sont rendues champ par champ. */
export function validate(schema: z.ZodType | undefined, input: unknown): unknown {
  if (!schema) return undefined;
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new AppError('VALIDATION_ERROR', { errors: parsed.error.issues.flatMap((issue) => fieldErrors(issue, input)) });
}
