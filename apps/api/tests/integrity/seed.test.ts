import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { languages, monitorChecks, permissions, rolePermissions, roles, settings } from '../../src/db/schema/index.js';
import { seedReference } from '../../src/db/seed/reference.js';
import { assertSourceLanguage } from '../../src/db/source-language.js';
import { newId } from '../../src/lib/ids.js';
import { testConfig } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

const targets = { MONITOR_TARGET_WEB_URL: 'http://web.test', MONITOR_TARGET_API_URL: 'http://api.test/ready' };
const seed = (env: Record<string, string> = {}) => seedReference(t.db, testConfig({ ...targets, ...env }), newId);

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
beforeEach(async () => {
  await t.reset();
  await seed();
});
afterAll(async () => t?.stop());

const counts = async () => {
  const tables = ['permissions', 'roles', 'role_permissions', 'languages', 'glossary_terms', 'glossary_translations',
    'content_translations', 'timelines', 'timeline_categories', 'person_groups', 'settings', 'monitor_checks', 'users'];
  const entries = [];
  for (const table of tables) entries.push([table, Number((await t.query(`SELECT COUNT(*) AS n FROM ${table}`))[0]?.n)]);
  return Object.fromEntries(entries);
};

const expected = {
  permissions: 50, roles: 4, role_permissions: 111, languages: 3, glossary_terms: 7, glossary_translations: 8,
  content_translations: 0, timelines: 2, timeline_categories: 10, person_groups: 5, settings: 2, monitor_checks: 2, users: 0,
};

async function permissionOf(roleKey: string, module: string, action: string) {
  const [row] = await t.db
    .select({ roleId: roles.id, permissionId: permissions.id })
    .from(rolePermissions)
    .innerJoin(roles, eq(roles.id, rolePermissions.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(and(eq(roles.key, roleKey), eq(permissions.module, module), eq(permissions.action, action)));
  return row;
}

async function revoke(roleKey: string, module: string, action: string) {
  const row = await permissionOf(roleKey, module, action);
  if (!row) throw new Error('permission absente');
  await t.db
    .delete(rolePermissions)
    .where(and(eq(rolePermissions.roleId, row.roleId), eq(rolePermissions.permissionId, row.permissionId)));
}

describe('seed de référence', () => {
  it('charge le référentiel sans utilisateur ni traduction', async () => {
    expect(await counts()).toEqual(expected);
  });
  it('est idempotent', async () => {
    const before = await t.query('SELECT id FROM permissions ORDER BY id');
    await seed();
    expect(await counts()).toEqual(expected);
    expect(await t.query('SELECT id FROM permissions ORDER BY id')).toEqual(before);
  });
  it('conserve la matrice modifiée par l’équipe', async () => {
    await revoke('editor', 'olona', 'publish');
    await seed();
    expect(await permissionOf('editor', 'olona', 'publish')).toBeUndefined();
  });
  it('rétablit toutes les permissions d’admin', async () => {
    await revoke('admin', 'olona', 'publish');
    await seed();
    expect(await permissionOf('admin', 'olona', 'publish')).toBeDefined();
  });
  it('conserve les seuils et les langues réglés par l’équipe', async () => {
    const thresholds = { slowMs: 2500, uptimeMin: 98, sslDays: 7 };
    await t.db.update(settings).set({ value: thresholds }).where(eq(settings.key, 'monitor.thresholds'));
    await t.db.update(languages).set({ publicEnabled: true }).where(eq(languages.code, 'fr'));
    await seed();
    const [row] = await t.db.select().from(settings).where(eq(settings.key, 'monitor.thresholds'));
    expect(row?.value).toEqual(thresholds);
    const [french] = await t.db.select().from(languages).where(eq(languages.code, 'fr'));
    expect(french?.publicEnabled).toBe(true);
  });
  it('marque la langue source publique et les autres traduisibles mais privées', async () => {
    const found = await t.db.select().from(languages).orderBy(languages.sortOrder);
    expect(found.map((l) => [l.code, l.isSource, l.publicEnabled, l.translationEnabled])).toEqual([
      ['mg', true, true, false],
      ['fr', false, false, true],
      ['en', false, false, true],
    ]);
  });
  it('suit les cibles de la configuration sans réactiver une vérification coupée', async () => {
    await t.db.update(monitorChecks).set({ enabled: false }).where(eq(monitorChecks.key, 'web'));
    await seed({ MONITOR_TARGET_WEB_URL: 'http://new.test' });
    const [web] = await t.db.select().from(monitorChecks).where(eq(monitorChecks.key, 'web'));
    expect(web).toMatchObject({ target: 'http://new.test', enabled: false });
  });
  it('refuse une autre langue source que celle de la base', async () => {
    await expect(seed({ DEFAULT_LOCALE: 'fr' })).rejects.toThrow(/DEFAULT_LOCALE/);
    await expect(assertSourceLanguage(t.db, 'fr')).rejects.toThrow(/DEFAULT_LOCALE/);
    await expect(assertSourceLanguage(t.db, 'mg')).resolves.toBeUndefined();
  });
});
