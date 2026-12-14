import { z } from 'zod';
import { dayRange, textFilter } from './filters.js';
import { idSchema } from './users.js';

export const CONNECTION_EVENTS = ['login', 'failed', 'logout', 'locked', 'refresh_reuse', 'password_reset', 'password_changed'] as const;
export const ERROR_LEVELS = ['warning', 'error', 'critical'] as const;
export const ERROR_SOURCES = ['api', 'web', 'admin'] as const;
export const ERROR_STATUSES = ['open', 'resolved'] as const;
/** Jours remontés ; 0 : tout. */
export const LOG_RANGES = ['1', '7', '30', '0'] as const;

const common = {
  range: z.enum(LOG_RANGES).default('30'),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};
export const connectionLogQuerySchema = z.strictObject({
  ...common,
  ...dayRange,
  event: z.enum(CONNECTION_EVENTS).optional(),
  'filter[account]': textFilter,
  'filter[ip]': textFilter,
  'filter[device]': textFilter,
});
export const errorLogQuerySchema = z.strictObject({
  ...common,
  ...dayRange,
  'filter[path]': textFilter,
  'filter[message]': textFilter,
  level: z.enum(ERROR_LEVELS).optional(),
  source: z.enum(ERROR_SOURCES).optional(),
  status: z.enum(ERROR_STATUSES).optional(),
});
export const errorResolveSchema = z.strictObject({ resolved: z.boolean() });
export const auditQuerySchema = z.strictObject({
  range: common.range,
  page: common.page,
  pageSize: common.pageSize,
  entity: z.string().trim().min(1).max(40).optional(),
  entityId: idSchema.optional(),
  userId: idSchema.optional(),
});

export interface AuditDto {
  id: string;
  ts: string;
  userId: string | null;
  userName: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  /** Différences `{ champ: [avant, après] }`, valeurs sensibles masquées à l'écriture. */
  changes: Record<string, unknown> | null;
  ip: string | null;
  requestId: string | null;
}

export interface ConnectionLogDto {
  id: string;
  ts: string;
  email: string;
  userName: string | null;
  event: (typeof CONNECTION_EVENTS)[number];
  ip: string | null;
  country: string | null;
  city: string | null;
  userAgent: string | null;
  reason: string | null;
}
export interface ErrorLogDto {
  id: string;
  source: (typeof ERROR_SOURCES)[number];
  level: (typeof ERROR_LEVELS)[number];
  code: number;
  path: string;
  message: string;
  stack: string | null;
  occurrences: number;
  firstSeenAt: string;
  lastSeenAt: string;
  resolvedAt: string | null;
}
