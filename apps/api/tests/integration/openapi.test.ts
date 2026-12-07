import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, apiServer, type ApiServer } from '../helpers/api.js';
import { testConfig, validEnv } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: ApiServer;
let doc: { openapi: string; info: { title: string; version: string }; paths: Record<string, Record<string, Record<string, unknown>>>; components: Record<string, unknown> };
beforeAll(async () => {
  t = await startTestDb();
  api = apiServer(t, { API_DOCS_ENABLED: 'true' });
  doc = (await request(api.app).get('/api/v1/openapi.json')).body;
});
afterAll(async () => t?.stop());

const openApiPath = (path: string) => path.replace(/:([A-Za-z]+)/g, '{$1}');
interface Schema {
  additionalProperties?: boolean;
  required?: string[];
  properties: Record<string, { maxLength?: number; type?: string; format?: string }>;
}
interface Operation {
  'x-permission'?: string;
  security: unknown;
  requestBody: { content: Record<string, { schema: Schema }> };
  parameters: { name: string; in: string }[];
}
const operation = (method: string, path: string) => doc.paths[path]?.[method] as unknown as Operation;
const bodySchema = (method: string, path: string, type: string) => operation(method, path).requestBody.content[type]?.schema as Schema;

describe('document OpenAPI', () => {
  it('décrit chaque route de l’API, et la route elle-même est publique', async () => {
    expect(doc.openapi).toBe('3.1.0');
    expect(doc.info.title).toBeTruthy();
    const missing = api.definitions.filter((d) => doc.paths[openApiPath(d.path)]?.[d.method] === undefined).map((d) => `${d.method} ${d.path}`);
    expect(missing).toEqual([]);
    const res = await request(api.app).get('/api/v1/openapi.json');
    expect([res.status, res.headers['content-type']]).toEqual([200, expect.stringContaining('application/json')]);
  });
  it('annonce le droit de chaque route et laisse les routes publiques sans sécurité', () => {
    expect(operation('get', '/users')['x-permission']).toBe('mpampiasa:view');
    expect(operation('patch', '/users/{id}')['x-permission']).toBe('mpampiasa:edit');
    expect(operation('post', '/media')['x-permission']).toContain('olona');
    expect(operation('post', '/auth/login').security).toEqual([]);
    expect(operation('get', '/users').security).toEqual([{ cookieAuth: [] }]);
    expect(operation('get', '/auth/me')['x-permission']).toBeUndefined();
  });
  it('décrit les corps avec leurs champs et refuse les champs inconnus', () => {
    const schema = bodySchema('post', '/users', 'application/json');
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(expect.arrayContaining(['name', 'email', 'roleId']));
    expect(bodySchema('post', '/persons', 'application/json').properties.name?.maxLength).toBe(80);
  });
  it('décrit l’envoi de photo en formulaire avec un fichier binaire', () => {
    const schema = bodySchema('post', '/media', 'multipart/form-data');
    expect(schema.properties.file).toEqual({ type: 'string', format: 'binary' });
    expect(schema.required).toEqual(expect.arrayContaining(['file', 'ownerType', 'ownerId']));
  });
  it('décrit la requête, les paramètres de chemin et le jeton CSRF des écritures', () => {
    const list = operation('get', '/persons').parameters;
    expect(list.filter((p) => p.in === 'query').map((p) => p.name)).toEqual(expect.arrayContaining(['page', 'pageSize', 'q', 'status', 'sort', 'deleted', 'filter[group]']));
    const one = operation('delete', '/persons/{id}').parameters;
    expect(one).toEqual(expect.arrayContaining([{ name: 'id', in: 'path', required: true, schema: expect.any(Object) }, expect.objectContaining({ name: 'X-CSRF-Token', in: 'header' })]));
    expect(operation('get', '/persons').parameters.some((p) => p.name === 'X-CSRF-Token')).toBe(false);
  });
  it('ne contient aucune valeur de configuration ni secret', () => {
    const text = JSON.stringify(doc);
    for (const secret of [PASSWORD, validEnv.JWT_SECRETS, validEnv.CSRF_SECRET, validEnv.DB_PASSWORD, validEnv.REVALIDATE_SECRET]) {
      expect(text).not.toContain(secret ?? '∅');
    }
  });
});

describe('exposition', () => {
  it('répond 404 quand la documentation est désactivée', async () => {
    const closed = apiServer(t);
    expect((await request(closed.app).get('/api/v1/openapi.json')).status).toBe(404);
    expect(closed.definitions.some((d) => d.path === '/openapi.json')).toBe(false);
  });
  it('refuse une configuration de production qui l’active', () => {
    const production = { APP_ENV: 'production', COOKIE_ACCESS_NAME: '__Host-fjkm_at', COOKIE_REFRESH_NAME: '__Secure-fjkm_rt', COOKIE_SECURE: 'true', COOKIE_SAMESITE: 'strict', DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'false' };
    expect(() => testConfig({ ...production, API_DOCS_ENABLED: 'true' })).toThrow(/API_DOCS_ENABLED/);
    expect(testConfig({ ...production, API_DOCS_ENABLED: 'false' }).docs.enabled).toBe(false);
  });
});
