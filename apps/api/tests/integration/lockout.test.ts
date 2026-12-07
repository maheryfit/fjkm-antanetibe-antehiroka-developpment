import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedReference } from '../../src/db/seed/reference.js';
import { newId } from '../../src/lib/ids.js';
import { PASSWORD, apiServer, createUser, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: ApiServer;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig(), newId);
  api = apiServer(t);
});
afterAll(async () => t?.stop());

const attempt = (email: string, password = 'mauvais mot de passe') => api.post('/auth/login', { email, password });
const outcome = async (email: string) => {
  const res = await attempt(email);
  return `${res.status}:${res.body.retryAfterSeconds ?? ''}`;
};

describe('verrouillage sous attaque', () => {
  it.each(['compte', 'e-mail inconnu'])('ne vérifie que cinq mots de passe parmi vingt essais simultanés (%s)', async (kind) => {
    const email = kind === 'compte' ? (await createUser(t, api)).email : 'personne@example.test';
    const statuses = (await Promise.all(Array.from({ length: 20 }, () => attempt(email)))).map((res) => res.status);
    expect(statuses.filter((status) => status === 401)).toHaveLength(5);
    expect(statuses.filter((status) => status === 423)).toHaveLength(15);
  });
  it('laisse entrer le bon mot de passe au cinquième essai et lève le compte à rebours', async () => {
    const user = await createUser(t, api);
    for (let i = 0; i < 4; i += 1) await attempt(user.email);
    expect((await attempt(user.email, PASSWORD)).status).toBe(200);
    expect((await attempt(user.email)).status).toBe(401);
  });
  it('compte pareil pour un compte et un inconnu, même après des essais pendant le verrou', async () => {
    const user = await createUser(t, api);
    const emails = [user.email, 'personne@example.test'];
    const seen: Record<string, string[]> = { [user.email]: [], 'personne@example.test': [] };
    const round = async (times: number) => {
      for (let i = 0; i < times; i += 1) for (const email of emails) seen[email]?.push(await outcome(email));
    };
    await round(5);
    api.advance(29);
    await round(1);
    // plus d'une demi-heure après le dernier échec compté, mais moins après l'essai refusé
    api.advance(30 * 60 - 20);
    await round(6);
    expect(seen['personne@example.test']).toEqual(seen[user.email]);
  });
});
