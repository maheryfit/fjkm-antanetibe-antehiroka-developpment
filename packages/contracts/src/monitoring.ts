import { z } from 'zod';
import { dayRange } from './filters.js';
import { ERROR_STATUSES, LOG_RANGES } from './logs.js';

export const MONITOR_STATUSES = ['ok', 'degraded', 'down'] as const;
export type MonitorStatus = (typeof MONITOR_STATUSES)[number];
export const MONITOR_RANGES = ['24h', '7d', '30d'] as const;
export type MonitorRange = (typeof MONITOR_RANGES)[number];
/** Motifs enregistrés sous la forme `code` ou `code:valeur` ; le client les traduit. */
export const MONITOR_REASONS = ['timeout', 'unreachable', 'dns', 'status', 'slow', 'ssl'] as const;
export type MonitorReason = (typeof MONITOR_REASONS)[number];

export const monitorResponseTimesQuerySchema = z.strictObject({ range: z.enum(MONITOR_RANGES).default('24h') });
export const monitorIncidentQuerySchema = z.strictObject({
  range: z.enum(LOG_RANGES).default('30'),
  status: z.enum(ERROR_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  /** Début de l'incident entre deux jours. */
  ...dayRange,
  'filter[severity]': z.enum(['degraded', 'down']).optional(),
  'filter[check]': z.string().regex(/^[a-z0-9-]{1,40}$/).optional(),
});
export const monitorKeyParamsSchema = z.strictObject({ key: z.string().regex(/^[a-z0-9-]{1,40}$/) });

/** Bornes des seuils : les mêmes à la saisie et à la validation. */
export const MONITOR_BOUNDS = { slowMs: { min: 100, max: 10_000 }, uptimeMin: { min: 90, max: 100 }, sslDays: { min: 1, max: 90 } } as const;
const bounded = (schema: z.ZodNumber, { min, max }: { min: number; max: number }) => schema.min(min).max(max);
export const monitorThresholdsSchema = z.strictObject({
  slowMs: bounded(z.number().int(), MONITOR_BOUNDS.slowMs),
  uptimeMin: bounded(z.number(), MONITOR_BOUNDS.uptimeMin),
  sslDays: bounded(z.number().int(), MONITOR_BOUNDS.sslDays),
});
export const monitorAlertsSchema = z
  .strictObject({ enabled: z.boolean(), emails: z.array(z.email().max(255)).max(10) })
  .refine((alerts) => !alerts.enabled || alerts.emails.length > 0, { path: ['emails'], message: 'At least one recipient is required.' });
export const monitorSettingsSchema = z.strictObject({ thresholds: monitorThresholdsSchema, alerts: monitorAlertsSchema });
export type MonitorSettings = z.infer<typeof monitorSettingsSchema>;

export interface MonitorSummaryDto {
  /** `null` tant qu'aucune vérification n'a eu lieu. */
  status: MonitorStatus | null;
  uptime30d: number | null;
  previousUptime30d: number | null;
  avgMs: number | null;
  previousAvgMs: number | null;
  p95Ms: number | null;
  sslDaysLeft: number | null;
  downMinutes: number;
  lastCheckedAt: string | null;
}
export interface MonitorDayDto {
  date: string;
  status: MonitorStatus | null;
  downMinutes: number;
  avgMs: number | null;
}
export interface MonitorResponseTimesDto {
  slowMs: number;
  points: { ts: string; ms: number }[];
}
export interface MonitorCheckDto {
  key: string;
  name: string;
  kind: 'http' | 'dns' | 'ssl';
  target: string;
  enabled: boolean;
  uptime30d: number | null;
  last: { ts: string; status: MonitorStatus; responseMs: number | null; httpStatus: number | null; sslDaysLeft: number | null; error: string | null } | null;
}
export interface MonitorIncidentDto {
  id: string;
  checkKey: string;
  checkName: string;
  severity: 'degraded' | 'down';
  summary: string;
  startedAt: string;
  endedAt: string | null;
  alertedAt: string | null;
}
