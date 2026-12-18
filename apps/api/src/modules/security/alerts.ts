import { and, asc, count, desc, eq, gt, gte, inArray, sql } from 'drizzle-orm';
import type { Logger } from 'pino';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { connectionLogs, settings, users } from '../../db/schema/index.js';
import type { Clock } from '../../lib/clock.js';
import type { Mailer } from '../../lib/mailer.js';
import { emailLocale, renderEmail, type EmailKind } from '../auth/emails.js';
import { readSettings } from '../monitoring/settings.js';

export interface SecurityAlertDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  mailer: Mailer;
  logger: Logger;
}

/** Clé de `settings` : où l'on en est (aucune table de plus). */
export const STATE_KEY = 'security.alerts.state';

const MS_PER_MINUTE = 60_000;
/** Adresses citées dans l'e-mail d'un pic d'échecs. */
const TOP_ADDRESSES = 3;
/** Rejeux traités à chaque passage : le reste attend le passage suivant. */
const REUSE_BATCH = 100;
const UNKNOWN = '?';

interface State {
  /** Dernier rejeu de jeton traité (identifiant de `connection_logs`). */
  cursor: string;
  /** Dernier envoi de chaque alerte (`reuse:<e-mail>`, `spike:all`, `spike:ip:<adresse>`), en ISO. */
  sent: Record<string, string>;
}

export interface SecurityAlertResult {
  reuse: number;
  failures: number;
}

/**
 * Alertes de sécurité (API-21) : rejeu d'un jeton de refresh (vol de session probable) et pic d'échecs de connexion
 * (force brute). Elles lisent `connection_logs`, écrit par le service d'authentification, et partent par e-mail aux
 * destinataires des alertes de supervision. Une même alerte n'est pas renvoyée avant `cooldownMinutes`.
 */
export function createSecurityAlerts({ config, db, clock, mailer, logger }: SecurityAlertDependencies) {
  const rules = config.securityAlerts;
  const cooldownMs = rules.cooldownMinutes * MS_PER_MINUTE;
  const logUrl = `${config.urls.admin.replace(/[/]+$/, '')}/#/logs`;

  async function readState(): Promise<State | undefined> {
    const [row] = await db.select().from(settings).where(eq(settings.key, STATE_KEY));
    return row ? (row.value as State) : undefined;
  }

  async function writeState(state: State): Promise<void> {
    await db.insert(settings).values({ key: STATE_KEY, value: state }).onDuplicateKeyUpdate({ set: { value: state } });
  }

  /** Premier passage : on ne rejoue pas l'historique, seuls les rejeux à venir donneront lieu à une alerte. */
  async function initialState(): Promise<State> {
    const [last] = await db.select({ id: sql<string | number | null>`max(${connectionLogs.id})` }).from(connectionLogs);
    return { cursor: String(last?.id ?? 0), sent: {} };
  }

  /** Vrai si au moins un destinataire a reçu l'alerte. */
  async function notify(kind: EmailKind, recipients: string[], values: Record<string, string | number>): Promise<boolean> {
    const known = await db.select({ email: users.email, uiLocale: users.uiLocale }).from(users).where(inArray(users.email, recipients));
    const sent = await Promise.allSettled(
      recipients.map((to) => {
        const locale = emailLocale(config, known.find((user) => user.email === to)?.uiLocale ?? null);
        return mailer.send({ to, ...renderEmail(kind, locale, values) });
      }),
    );
    const failed = sent.filter((result) => result.status === 'rejected').length;
    if (failed > 0) logger.error({ failed, kind }, 'alerte de sécurité non envoyée');
    return failed < sent.length;
  }

  async function run(): Promise<SecurityAlertResult> {
    const result: SecurityAlertResult = { reuse: 0, failures: 0 };
    if (!rules.enabled) return result;
    const now = clock();
    const state = (await readState()) ?? (await initialState());
    // Un envoi plus ancien que le délai n'a plus de raison d'être gardé.
    state.sent = Object.fromEntries(Object.entries(state.sent).filter(([, at]) => now.getTime() - Date.parse(at) < cooldownMs));
    const cooling = (key: string) => state.sent[key] !== undefined;

    const { value: monitor } = await readSettings(db, config);
    const recipients = monitor.alerts.enabled ? monitor.alerts.emails : [];
    /** Envoie l'alerte, ou la signale seulement dans les journaux quand personne ne peut la recevoir. */
    async function raise(key: string, kind: EmailKind, values: Record<string, string | number>): Promise<boolean | undefined> {
      if (cooling(key)) return undefined;
      if (recipients.length === 0) {
        logger.warn({ kind }, 'alerte de sécurité sans destinataire : activer les alertes de supervision');
        return undefined;
      }
      if (!(await notify(kind, recipients, values))) return false;
      state.sent[key] = now.toISOString();
      return true;
    }

    // 1. Rejeux de jeton de refresh : une alerte par compte et par délai.
    const reuses = await db
      .select()
      .from(connectionLogs)
      .where(and(eq(connectionLogs.event, 'refresh_reuse'), gt(connectionLogs.id, state.cursor)))
      .orderBy(asc(connectionLogs.id))
      .limit(REUSE_BATCH);
    const byAccount = new Map<string, (typeof reuses)[number]>();
    for (const row of reuses) byAccount.set(row.email, row);
    let retry = false;
    for (const [email, row] of byAccount) {
      logger.warn({ userId: row.userId, ip: row.ip }, 'jeton de refresh rejoué : session probablement volée');
      const sent = await raise(`reuse:${email}`, 'securityRefreshReuse', {
        email,
        ip: row.ip ?? UNKNOWN,
        country: row.country ?? UNKNOWN,
        time: row.ts.toISOString(),
        url: logUrl,
      });
      if (sent === false) retry = true;
      if (sent === true) result.reuse += 1;
    }
    const lastReuse = reuses.at(-1);
    if (lastReuse && !retry) state.cursor = lastReuse.id;

    // 2. Pic d'échecs de connexion : sur tout le site, puis depuis une seule adresse.
    const since = new Date(now.getTime() - rules.failureWindowMinutes * MS_PER_MINUTE);
    const perAddress = await db
      .select({ ip: connectionLogs.ip, country: sql<string | null>`max(${connectionLogs.country})`, n: count() })
      .from(connectionLogs)
      .where(and(eq(connectionLogs.event, 'failed'), gte(connectionLogs.ts, since)))
      .groupBy(connectionLogs.ip)
      .orderBy(desc(count()));
    const total = perAddress.reduce((sum, row) => sum + row.n, 0);
    const window = rules.failureWindowMinutes;
    if (total >= rules.failureThreshold) {
      logger.warn({ total, window }, 'pic d’échecs de connexion');
      const ips = perAddress
        .filter((row) => row.ip !== null)
        .slice(0, TOP_ADDRESSES)
        .map((row) => `${row.ip} (${row.n})`)
        .join(', ');
      if (await raise('spike:all', 'securityFailureSpike', { count: total, minutes: window, ips: ips || UNKNOWN, url: logUrl })) result.failures += 1;
    }
    for (const row of perAddress) {
      if (row.ip === null || row.n < rules.ipFailureThreshold) continue;
      logger.warn({ ip: row.ip, count: row.n, window }, 'échecs de connexion répétés depuis une adresse');
      if (await raise(`spike:ip:${row.ip}`, 'securityIpFailures', { ip: row.ip, count: row.n, minutes: window, country: row.country ?? UNKNOWN, url: logUrl })) result.failures += 1;
    }

    await writeState(state);
    return result;
  }

  return { run };
}

export type SecurityAlerts = ReturnType<typeof createSecurityAlerts>;
