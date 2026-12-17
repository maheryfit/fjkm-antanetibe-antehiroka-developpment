import { loadMessages, UI_LOCALES, type UiLocale } from '@fjkm/i18n';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { roles } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { ORIGIN, PASSWORD, apiServer, createUser, login, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: ApiServer;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig());
  api = apiServer(t);
});
afterAll(async () => t?.stop());

/** Premier mot d'accueil de chaque langue : écrit en dur, pour ne pas relire ce qu'on teste dans le même catalogue. */
const GREETING: Record<UiLocale, string> = { mg: 'Manao ahoana', fr: 'Bonjour', en: 'Hello' };
const subjectOf = (locale: UiLocale, kind: 'invite' | 'passwordChanged') => loadMessages(locale).common.email[kind].subject;
const mails = (count: number) => vi.waitFor(() => expect(api.mailer.sent).toHaveLength(count));

async function asAdmin() {
  const user = await createUser(t, api, { role: 'admin' });
  const session = await login(api, user.email);
  return (method: 'post', path: string, body: object) =>
    request(api.app)[method](`/api/v1${path}`).set('Origin', ORIGIN).set('Cookie', session.access).set('X-CSRF-Token', session.csrf).send(body);
}

describe('e-mails dans la langue du destinataire', () => {
  it.each(UI_LOCALES)('invitation : une personne dont la langue est « %s » reçoit un message dans cette langue', async (locale) => {
    const call = await asAdmin();
    const [role] = await t.db.select().from(roles).where(eq(roles.key, 'editor'));
    const res = await call('post', '/users', { name: 'Hery', email: `hery-${locale}@example.test`, roleId: role?.id, uiLocale: locale });
    expect(res.status).toBe(201);
    await mails(1);
    const mail = api.mailer.sent[0];
    expect(mail?.to).toBe(`hery-${locale}@example.test`);
    expect(mail?.subject).toBe(subjectOf(locale, 'invite'));
    expect(mail?.text.startsWith(`${GREETING[locale]} Hery`)).toBe(true);
    expect(mail?.text).toContain(`${api.config.urls.admin}/#/invitation?token=`);
  });

  it('invitation sans langue choisie : la langue par défaut', async () => {
    const call = await asAdmin();
    const [role] = await t.db.select().from(roles).where(eq(roles.key, 'editor'));
    await call('post', '/users', { name: 'Hery', email: 'hery@example.test', roleId: role?.id });
    await mails(1);
    expect(api.mailer.sent[0]?.subject).toBe(subjectOf('mg', 'invite'));
  });

  it.each(UI_LOCALES)('changement de mot de passe : la notification part dans la langue « %s » de la personne', async (locale) => {
    const user = await createUser(t, api, { user: { uiLocale: locale } });
    const session = await login(api, user.email);
    const res = await request(api.app)
      .post('/api/v1/auth/password/change')
      .set('Origin', ORIGIN)
      .set('Cookie', session.access)
      .set('X-CSRF-Token', session.csrf)
      .send({ currentPassword: PASSWORD, newPassword: 'nouveau-mot-de-passe-test-9' });
    expect(res.status).toBe(204);
    await mails(1);
    expect(api.mailer.sent[0]?.to).toBe(user.email);
    expect(api.mailer.sent[0]?.subject).toBe(subjectOf(locale, 'passwordChanged'));
    expect(api.mailer.sent[0]?.text.startsWith(GREETING[locale])).toBe(true);
  });
});
