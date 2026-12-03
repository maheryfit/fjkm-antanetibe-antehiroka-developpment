import { pino, type DestinationStream, type Logger } from 'pino';
import type { Config } from '../config/env.js';

const SENSITIVE = ['password', 'passwordHash', 'token', 'refreshToken', 'csrfToken'];

const REDACTED = [
  'req.headers.cookie',
  'req.headers.authorization',
  'req.headers["set-cookie"]',
  'res.headers["set-cookie"]',
  ...SENSITIVE,
  ...SENSITIVE.map((key) => `*.${key}`),
];

export function createLogger(config: Config, destination?: DestinationStream): Logger {
  const options = {
    level: config.log.level,
    redact: { paths: REDACTED, censor: '[masqué]' },
    ...(config.log.pretty && !destination && { transport: { target: 'pino-pretty' } }),
  };
  return destination ? pino(options, destination) : pino(options);
}
