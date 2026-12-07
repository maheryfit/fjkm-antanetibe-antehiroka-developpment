import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { SignJWT, errors, jwtVerify } from 'jose';
import type { Config } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { newId } from '../../lib/ids.js';

const ALGORITHM = 'HS256';
const TYPE = 'at+jwt';
const OPAQUE_BYTES = 32;

export interface AccessIds {
  userId: string;
  sessionId: string;
}

const key = (secret: string) => new TextEncoder().encode(secret);
const seconds = (date: Date) => Math.floor(date.getTime() / 1000);

/** Le premier secret signe ; l'identifiant de clé est sa position. */
export function signAccess(config: Config, ids: AccessIds, now: Date): Promise<string> {
  const issued = seconds(now);
  return new SignJWT({ sid: ids.sessionId })
    .setProtectedHeader({ alg: ALGORITHM, typ: TYPE, kid: '0' })
    .setIssuer(config.security.jwtIssuer)
    .setAudience(config.security.jwtAudience)
    .setSubject(ids.userId)
    .setIssuedAt(issued)
    .setExpirationTime(issued + config.auth.accessTtlSeconds)
    .setJti(newId())
    .sign(key(config.security.jwtSecrets[0] ?? ''));
}

/** Tous les secrets vérifient (rotation sans coupure). `ignoreExpiry` ne sert qu'à la déconnexion. */
export async function verifyAccess(
  config: Config,
  token: string,
  now: Date,
  options: { ignoreExpiry?: boolean } = {},
): Promise<AccessIds> {
  for (const secret of config.security.jwtSecrets) {
    try {
      const { payload } = await jwtVerify(token, key(secret), {
        algorithms: [ALGORITHM],
        typ: TYPE,
        issuer: config.security.jwtIssuer,
        audience: config.security.jwtAudience,
        requiredClaims: ['sub', 'sid', 'exp'],
        currentDate: options.ignoreExpiry ? new Date(0) : now,
      });
      return { userId: String(payload.sub), sessionId: String(payload.sid) };
    } catch (error) {
      if (error instanceof errors.JWSSignatureVerificationFailed) continue;
      if (error instanceof errors.JWTExpired) throw new AppError('AUTH_TOKEN_EXPIRED');
      break;
    }
  }
  throw new AppError('AUTH_REQUIRED');
}

export const newOpaqueToken = (): string => randomBytes(OPAQUE_BYTES).toString('base64url');
export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');
export const csrfFor = (config: Config, sessionId: string): string =>
  createHmac('sha256', config.security.csrfSecret).update(sessionId).digest('base64url');

export function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
