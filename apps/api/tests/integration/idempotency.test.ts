import { randomUUID } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedReference } from '../../src/db/seed/reference.js';
import { START, apiServer, type ApiServer } from '../helpers/api.js';
import { testConfig } from '../helpers/config.js';
import { actorWith, type ContentActor } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';
import { rows } from '../helpers/rows.js';

let t: TestDb;
let api: ApiServer;
let admin: ContentActor;
let group: string;
let folder: string;

beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seedReference(t.db, testConfig());
  folder = mkdtempSync(join(tmpdir(), 'fjkm-idem-'));
  api = apiServer(t, { STORAGE_LOCAL_DIR: folder });
  admin = await actorWith(t, api, 'admin');
  group = await rows(t).group();
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));
afterAll(async () => t?.stop());

const KEY = 'Idempotency-Key';
const body = (name = 'Rakoto') => ({ name, groupId: group, roleLabel: 'Mpitandrina', note: 'Tantara fohy.' });
const create = (key: string | undefined, payload: object = body(), who: ContentActor = admin) => {
  const req = who.call('post', '/persons', payload);
  return key === undefined ? req : req.set(KEY, key);
};
const png = (width = 100) => sharp({ create: { width, height: 50, channels: 3, background: { r: 107, g: 74, b: 47 } } }).png().toBuffer();
/** Une photo peut légitimement exister en plusieurs exemplaires : elle sert à montrer qu'une création se répète vraiment. */
const upload = (key: string | undefined, owner: string, file: Buffer) => {
  const req = admin.call('post', '/media').field('ownerType', 'person').field('ownerId', owner).attach('file', file, { filename: 'sary.png', contentType: 'image/png' });
  return key === undefined ? req : req.set(KEY, key);
};
const count = async (from: string) => Number((await t.query(`SELECT COUNT(*) AS n FROM ${from}`))[0]?.n);
const stored = async () => (await t.query('SELECT state, response_status AS status FROM idempotency_keys')) as { state: string; status: number | null }[];

describe('clé d’idempotence sur les créations', () => {
  it('sans clé, rien ne change : deux envois identiques créent deux photos', async () => {
    const owner = await rows(t).person();
    const file = await png();
    await upload(undefined, owner, file).expect(201);
    await upload(undefined, owner, file).expect(201);
    expect(await count('media')).toBe(2);
    expect(await count('idempotency_keys')).toBe(0);
  });

  it('même clé, même contenu : une seule fiche, la même réponse rejouée et signalée', async () => {
    const key = randomUUID();
    const first = await create(key).expect(201);
    expect(first.headers['idempotent-replayed']).toBeUndefined();
    const again = await create(key).expect(201);
    expect(again.headers['idempotent-replayed']).toBe('true');
    expect(again.body).toEqual(first.body);
    expect(again.headers.etag).toBe(first.headers.etag);
    expect(await count('persons')).toBe(1);
    expect(await count("audit_log WHERE action = 'create' AND entity = 'persons'")).toBe(1);
    expect(await stored()).toEqual([{ state: 'done', status: 201 }]);
  });

  it('même clé avec un autre contenu : refusé, et rien n’est créé', async () => {
    const key = randomUUID();
    await create(key, body('Rakoto')).expect(201);
    const res = await create(key, body('Andria')).expect(422);
    expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(await count('persons')).toBe(1);
  });

  it('l’ordre des champs ne change pas ce qu’est « le même contenu »', async () => {
    const key = randomUUID();
    const first = await create(key, { name: 'Rakoto', groupId: group, roleLabel: 'Mpitandrina', note: 'Tantara fohy.' }).expect(201);
    const reordered = await create(key, { note: 'Tantara fohy.', roleLabel: 'Mpitandrina', groupId: group, name: 'Rakoto' }).expect(201);
    expect(reordered.body).toEqual(first.body);
    expect(await count('persons')).toBe(1);
  });

  it('même clé sur une autre route : refusé', async () => {
    const key = randomUUID();
    await create(key).expect(201);
    const res = await admin.call('post', '/roles', { name: 'Relais' }).set(KEY, key);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(await count("roles WHERE name = 'Relais'")).toBe(0);
  });

  it('une clé appartient à la personne qui l’a envoyée', async () => {
    const other = await actorWith(t, api, 'admin');
    const key = randomUUID();
    const mine = await create(key, body('Rakoto')).expect(201);
    const theirs = await create(key, body('Andria'), other).expect(201);
    expect(theirs.headers['idempotent-replayed']).toBeUndefined();
    expect(theirs.body.data.id).not.toBe(mine.body.data.id);
    expect(await count('persons')).toBe(2);
  });

  it.each([
    ['trop courte', 'abc'],
    ['trop longue', 'a'.repeat(65)],
    ['avec des caractères interdits', 'cle avec espaces et accents é!!'],
  ])('une clé %s est refusée, jamais ignorée', async (_label, key) => {
    const res = await create(key).expect(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.errors).toEqual([expect.objectContaining({ field: KEY, code: 'invalid' })]);
    expect(await count('persons')).toBe(0);
  });

  it('une erreur libère la clé : on corrige et on réessaie avec la même', async () => {
    const key = randomUUID();
    // Une personne sans nom est refusée par la validation, avant même la clé : rien n'est retenu.
    await create(key, { ...body(), name: '' }).expect(422);
    expect(await count('idempotency_keys')).toBe(0);
    await create(key, body('Rakoto')).expect(201);
    expect(await count('persons')).toBe(1);
  });

  it('une erreur du service libère la clé retenue pendant l’exécution', async () => {
    const key = randomUUID();
    // Un groupe qui n'existe pas : la validation passe, la création échoue dans le service, après que la clé a été posée.
    const refused = await create(key, { ...body(), groupId: '99999999' });
    expect(refused.status).toBeGreaterThanOrEqual(400);
    expect(await count('idempotency_keys')).toBe(0);
    await create(key, body('Rakoto')).expect(201);
    expect(await count('persons')).toBe(1);
  });

  it('deux envois simultanés avec la même clé ne créent qu’une fiche', async () => {
    const key = randomUUID();
    const [a, b] = await Promise.all([create(key), create(key)]);
    expect([a.status, b.status].every((status) => status === 201 || status === 409)).toBe(true);
    expect([a.status, b.status]).toContain(201);
    for (const res of [a, b]) if (res.status === 409) expect(res.body.code).toBe('IDEMPOTENCY_IN_PROGRESS');
    expect(await count('persons')).toBe(1);
    const later = await create(key).expect(201);
    expect(later.headers['idempotent-replayed']).toBe('true');
    expect(await count('persons')).toBe(1);
  });

  it('une clé expirée ne rejoue plus rien : l’envoi suivant est une nouvelle création', async () => {
    const owner = await rows(t).person();
    const file = await png();
    const key = randomUUID();
    await upload(key, owner, file).expect(201);
    await t.query("UPDATE idempotency_keys SET expires_at = '2000-01-01 00:00:00.000'");
    const again = await upload(key, owner, file).expect(201);
    expect(again.headers['idempotent-replayed']).toBeUndefined();
    expect(await count('media')).toBe(2);
  });

  it('une création restée « en cours » bloque la clé un moment, puis est reprise', async () => {
    const owner = await rows(t).person();
    const file = await png();
    const key = randomUUID();
    await upload(key, owner, file).expect(201);
    // Le processus s'est arrêté avant d'avoir écrit la réponse.
    await t.query("UPDATE idempotency_keys SET state = 'processing', response = NULL, response_status = NULL");
    const blocked = await upload(key, owner, file).expect(409);
    expect(blocked.body.code).toBe('IDEMPOTENCY_IN_PROGRESS');
    expect(blocked.headers['retry-after']).toBeDefined();
    expect(await count('media')).toBe(1);

    api.advance(api.config.idempotency.lockSeconds + 1);
    await upload(key, owner, file).expect(201);
    expect(await count('media')).toBe(2);
  });

  it('la purge supprime les clés expirées et garde les autres', async () => {
    const { purgeAll } = await import('../../src/jobs/purge.js');
    await create(randomUUID()).expect(201);
    await create(randomUUID(), body('Andria')).expect(201);
    await t.query("UPDATE idempotency_keys SET expires_at = '2000-01-01 00:00:00.000' ORDER BY id LIMIT 1");
    const removed = await purgeAll({ config: api.config, db: t.db, ids: () => randomUUID(), clock: () => START });
    expect(removed.idempotencyKeys).toBe(1);
    expect(await count('idempotency_keys')).toBe(1);
  });
});

describe('autres créations couvertes', () => {
  it('une invitation envoyée deux fois avec la même clé ne crée qu’un compte et n’envoie qu’un e-mail', async () => {
    const [role] = (await t.query("SELECT id FROM roles WHERE `key` = 'editor'")) as { id: number }[];
    const key = randomUUID();
    const invite = () => admin.call('post', '/users', { name: 'Hery', email: 'hery@example.test', roleId: String(role?.id) }).set(KEY, key);
    const first = await invite().expect(201);
    const again = await invite().expect(201);
    expect(again.headers['idempotent-replayed']).toBe('true');
    expect(again.body).toEqual(first.body);
    await vi.waitFor(() => expect(api.mailer.sent).toHaveLength(1));
    expect(await count("users WHERE email = 'hery@example.test'")).toBe(1);
    expect(api.mailer.sent).toHaveLength(1);
  });

  it('un envoi de photo rejoué avec la même clé ne crée qu’une photo et ne réécrit aucun fichier', async () => {
    const owner = await rows(t).person();
    const file = await png();
    const key = randomUUID();
    const send = () => upload(key, owner, file);
    const first = await send().expect(201);
    const filesAfterFirst = readdirSync(folder).sort();
    const again = await send().expect(201);
    expect(again.headers['idempotent-replayed']).toBe('true');
    expect(again.body).toEqual(first.body);
    expect(await count('media')).toBe(1);
    expect(readdirSync(folder).sort()).toEqual(filesAfterFirst);
  });

  it('un autre fichier avec la même clé est refusé (le contenu du fichier compte dans l’empreinte)', async () => {
    const owner = await rows(t).person();
    const key = randomUUID();
    await upload(key, owner, await png(100)).expect(201);
    const res = await upload(key, owner, await png(120)).expect(422);
    expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(await count('media')).toBe(1);
  });

  it('l’accès est contrôlé avant la clé : sans droit, jamais de réponse rejouée', async () => {
    const viewer = await actorWith(t, api, 'viewer');
    const key = randomUUID();
    await create(key).expect(201);
    const res = await create(key, body(), viewer);
    expect(res.status).toBe(403);
    expect(res.headers['idempotent-replayed']).toBeUndefined();
  });
});
