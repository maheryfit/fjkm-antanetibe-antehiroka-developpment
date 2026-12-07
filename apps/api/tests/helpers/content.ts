import request from 'supertest';
import { newId } from '../../src/lib/ids.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { ORIGIN, apiServer, createUser, login, type ApiServer } from './api.js';
import { testConfig } from './config.js';
import type { TestDb } from './mysql.js';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** Base vidée, référentiel chargé, API neuve. */
export async function freshApi(t: TestDb): Promise<ApiServer> {
  await t.reset();
  await seedReference(t.db, testConfig(), newId);
  return apiServer(t);
}

/** Personne connectée avec un rôle par défaut ; `call` ajoute origine, cookie, jeton CSRF et version. */
export async function actorWith(t: TestDb, api: ApiServer, role: string) {
  const user = await createUser(t, api, { role });
  const session = await login(api, user.email);
  const call = (method: Method, path: string, body?: object, ifMatch?: number) => {
    const req = request(api.app)[method](`/api/v1${path}`).set('Origin', ORIGIN).set('Cookie', session.access).set('X-CSRF-Token', session.csrf);
    if (ifMatch !== undefined) req.set('If-Match', `"${ifMatch}"`);
    return body ? req.send(body) : req;
  };
  return { ...user, call };
}
export type ContentActor = Awaited<ReturnType<typeof actorWith>>;

export const errorOn = (res: request.Response, field: string): { code: string } | undefined =>
  res.body.errors?.find((e: { field: string }) => e.field === field);
