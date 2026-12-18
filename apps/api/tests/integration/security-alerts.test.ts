import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { connectionLogs, settings } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { createLogger } from '../../src/lib/logger.js';
import { STATE_KEY, createSecurityAlerts } from '../../src/modules/security/alerts.js';
import { START } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { memoryMailer } from '../helpers/mailer.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

const GUARD = 'garde@example.test';
const MINUTE = 60_000;
/** Valeurs par défaut de la configuration : 10 minutes, 20 échecs au total, 10 depuis une adresse, 60 minutes de délai. */
const WINDOW = 10;
const SITE_THRESHOLD = 20;
const IP_THRESHOLD = 10;
const COOLDOWN = 60;

let t: TestDb;
let mailer: ReturnType<typeof memoryMailer>;
let clock: Date;

const config = (env: Record<string, string> = {}) => testConfig(env);
const alerts = (env?: Record<string, string>) =>
  createSecurityAlerts({ config: config(env), db: t.db, clock: () => clock, mailer, logger: createLogger(config()) });
const at = (minutes: number) => new Date(START.getTime() + minutes * MINUTE);
const log = (event: 'failed' | 'refresh_reuse', values: { email?: string; ip?: string | null; country?: string; ts?: Date } = {}) =>
  t.db.insert(connectionLogs).values({ event, email: values.email ?? 'victime@example.test', ip: values.ip === undefined ? '203.0.113.7' : values.ip, country: values.country ?? 'MG', ts: values.ts ?? clock });
const failures = async (count: number, ip: (index: number) => string, ts?: Date) => {
  for (let index = 0; index < count; index += 1) await log('failed', { email: `cible${index}@example.test`, ip: ip(index), ...(ts && { ts }) });
};
const recipients = (enabled: boolean, emails = [GUARD]) => t.db.insert(settings).values({ key: 'monitor.alerts', value: { enabled, emails } }).onDuplicateKeyUpdate({ set: { value: { enabled, emails } } });

beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => {
  await t?.stop();
});
beforeEach(async () => {
  clock = START;
  mailer = memoryMailer();
  await t.reset();
  await seedReference(t.db, config());
  await recipients(true);
});

describe('rejeu d’un jeton de refresh', () => {
  it('ne rejoue pas l’historique au premier passage', async () => {
    await log('refresh_reuse', { ts: at(-5) });
    expect(await alerts().run()).toEqual({ reuse: 0, failures: 0 });
    expect(mailer.sent).toHaveLength(0);
  });

  it('prévient les destinataires de la supervision, une seule fois', async () => {
    const run = alerts();
    await run.run();
    await log('refresh_reuse', { email: 'victime@example.test', ip: '198.51.100.9', country: 'FR' });
    expect(await run.run()).toEqual({ reuse: 1, failures: 0 });
    expect(mailer.sent.map((mail) => mail.to)).toEqual([GUARD]);
    const mail = mailer.sent[0];
    expect(mail?.subject).toContain('victime@example.test');
    expect(mail?.text).toContain('198.51.100.9');
    expect(mail?.text).toContain('FR');
    expect(mail?.text).toContain('#/logs');
    await run.run();
    expect(mailer.sent).toHaveLength(1);
  });

  it('n’alerte pas deux fois pour le même compte avant la fin du délai, puis reprend', async () => {
    const run = alerts();
    await run.run();
    await log('refresh_reuse');
    await run.run();
    clock = at(COOLDOWN - 1);
    await log('refresh_reuse');
    await run.run();
    expect(mailer.sent).toHaveLength(1);
    clock = at(COOLDOWN + 1);
    await log('refresh_reuse');
    await run.run();
    expect(mailer.sent).toHaveLength(2);
  });

  it('sans destinataire, rien n’est envoyé et l’évènement n’est pas rejoué plus tard', async () => {
    await recipients(false);
    const run = alerts();
    await run.run();
    await log('refresh_reuse');
    await run.run();
    expect(mailer.sent).toHaveLength(0);
    await recipients(true);
    await run.run();
    expect(mailer.sent).toHaveLength(0);
  });

  it('réessaie au passage suivant quand l’envoi échoue', async () => {
    const run = alerts();
    await run.run();
    await log('refresh_reuse');
    mailer.failWith(new Error('smtp'));
    expect(await run.run()).toEqual({ reuse: 0, failures: 0 });
    mailer.failWith(undefined as never);
    expect(await run.run()).toEqual({ reuse: 1, failures: 0 });
    expect(mailer.sent).toHaveLength(1);
  });
});

describe('pic d’échecs de connexion', () => {
  it('alerte quand le total dépasse le seuil, avec les adresses les plus actives', async () => {
    const busiest = 5;
    await failures(busiest, () => '198.51.100.50');
    await failures(SITE_THRESHOLD - busiest, (index) => `203.0.113.${index + 1}`);
    expect(await alerts().run()).toEqual({ reuse: 0, failures: 1 });
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]?.text).toContain(String(SITE_THRESHOLD));
    expect(mailer.sent[0]?.text).toContain(`198.51.100.50 (${busiest})`);
    expect(mailer.sent[0]?.text).toContain('#/logs');
  });

  it('alerte quand une seule adresse dépasse son seuil, sans alerte globale', async () => {
    await failures(IP_THRESHOLD, () => '198.51.100.20');
    expect(await alerts().run()).toEqual({ reuse: 0, failures: 1 });
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]?.subject).toContain('198.51.100.20');
    expect(mailer.sent[0]?.text).toContain(String(IP_THRESHOLD));
  });

  it('ne dit rien sous les seuils ni pour des échecs hors de la fenêtre', async () => {
    await failures(SITE_THRESHOLD - 1, (index) => `203.0.113.${index + 1}`);
    await failures(SITE_THRESHOLD + IP_THRESHOLD, () => '198.51.100.30', at(-(WINDOW + 1)));
    expect(await alerts().run()).toEqual({ reuse: 0, failures: 0 });
    expect(mailer.sent).toHaveLength(0);
  });

  it('ne renvoie pas la même alerte avant la fin du délai, puis la renvoie', async () => {
    const run = alerts();
    await failures(IP_THRESHOLD, () => '198.51.100.20');
    await run.run();
    clock = at(COOLDOWN - 1);
    await failures(IP_THRESHOLD, () => '198.51.100.20');
    await run.run();
    expect(mailer.sent).toHaveLength(1);
    clock = at(COOLDOWN + 1);
    await failures(IP_THRESHOLD, () => '198.51.100.20');
    await run.run();
    // À la 61e minute la fenêtre contient deux lots de la même adresse : l'alerte globale part aussi, on compte celles de l'adresse.
    expect(mailer.sent.filter((mail) => mail.subject.includes('198.51.100.20'))).toHaveLength(2);
  });

  it('ignore les échecs sans adresse pour l’alerte par adresse', async () => {
    for (let index = 0; index < IP_THRESHOLD; index += 1) await log('failed', { ip: null });
    expect(await alerts().run()).toEqual({ reuse: 0, failures: 0 });
  });
});

describe('réglages', () => {
  it('désactivées, les alertes ne font rien', async () => {
    await failures(SITE_THRESHOLD, (index) => `203.0.113.${index + 1}`);
    expect(await alerts({ SECURITY_ALERTS_ENABLED: 'false' }).run()).toEqual({ reuse: 0, failures: 0 });
    expect(mailer.sent).toHaveLength(0);
  });

  it('garde son état dans les réglages, sans table de plus', async () => {
    await alerts().run();
    const rows = await t.query('SELECT value FROM settings WHERE `key` = ?', [STATE_KEY]);
    expect(rows).toHaveLength(1);
    const state = typeof rows[0]?.value === 'string' ? JSON.parse(rows[0].value as string) : rows[0]?.value;
    expect(state).toMatchObject({ cursor: '0', sent: {} });
  });
});
