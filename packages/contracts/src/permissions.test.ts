import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROLES,
  ERROR_CODES,
  MACHINE_FORBIDDEN_FIELDS,
  MODULE_ACTIONS,
  PERMISSION_CATALOG,
  TRANSLATABLE_FIELDS,
  UI_LOCALES,
  problemSchema,
} from './index.js';

function granted(key: 'admin' | 'editor' | 'translator' | 'viewer'): string[] {
  const role = DEFAULT_ROLES.find((r) => r.key === key);
  if (!role) throw new Error(`rôle absent : ${key}`);
  return Object.entries(role.permissions).flatMap(([module, actions]) =>
    Object.entries(actions)
      .filter(([, allowed]) => allowed)
      .map(([action]) => `${module}:${action}`),
  );
}

const validProblem = {
  type: 'https://example.test/problems/not-found',
  title: 'Ressource introuvable.',
  status: 404,
  code: 'NOT_FOUND',
  requestId: '01JEXAMPLEREQUESTIDXXXXXX0',
};

describe('permissions', () => {
  it('catalogue : 51 permissions', () => {
    expect(PERMISSION_CATALOG).toHaveLength(51);
    expect(MODULE_ACTIONS.logs).toEqual(['view', 'edit']);
    expect(MODULE_ACTIONS.toerana).toEqual(['view', 'edit', 'publish', 'translate']);
    expect(MODULE_ACTIONS.fiteny).toEqual(['view', 'edit']);
    expect(MODULE_ACTIONS.mpitandrina).not.toContain('translate');
  });
  it('admin a tout et est verrouillé', () => {
    expect(granted('admin')).toHaveLength(51);
    expect(DEFAULT_ROLES.filter((r) => r.locked).map((r) => r.key)).toEqual(['admin']);
  });
  it('editor ne supprime pas', () => {
    expect(granted('editor')).toHaveLength(35);
    expect(granted('editor').some((p) => p.endsWith(':delete'))).toBe(false);
  });
  it('translator traduit sans toucher à la source ni approuver', () => {
    expect(granted('translator')).toHaveLength(16);
    expect(granted('translator').filter((p) => /:(create|edit|delete|publish)$/.test(p))).toEqual([]);
    expect(granted('translator')).toContain('olona:translate');
  });
  it('viewer lit seulement, sans logs ni utilisateurs', () => {
    expect(granted('viewer')).toHaveLength(10);
    expect(granted('viewer').every((p) => p.endsWith(':view') && !/^(logs|mpampiasa):/.test(p))).toBe(true);
  });
});

describe('langues', () => {
  it('livre trois langues d’interface', () => {
    expect(UI_LOCALES).toEqual(['mg', 'fr', 'en']);
  });
  it('déclare les champs traduisibles et interdit les versets à la machine', () => {
    expect(Object.keys(TRANSLATABLE_FIELDS)).toHaveLength(9);
    expect(TRANSLATABLE_FIELDS.person).toEqual(['roleLabel', 'note']);
    expect(MACHINE_FORBIDDEN_FIELDS.department).toEqual(['verses']);
  });
});

describe('erreurs', () => {
  it('associe chaque code à son statut', () => {
    expect(ERROR_CODES.CONFLICT_VERSION).toBe(412);
    expect(ERROR_CODES.NOT_READY).toBe(503);
    expect(Object.keys(ERROR_CODES)).toHaveLength(38);
    expect(ERROR_CODES.CATEGORY_IN_USE).toBe(409);
    expect(ERROR_CODES.GROUP_IN_USE).toBe(409);
    expect(ERROR_CODES.TRANSLATION_INCOMPLETE).toBe(422);
    expect(ERROR_CODES.TRANSLATION_PROVIDER_UNAVAILABLE).toBe(503);
  });
  it('accepte un problème conforme, avec les champs optionnels', () => {
    expect(problemSchema.safeParse(validProblem).success).toBe(true);
    expect(
      problemSchema.safeParse({
        ...validProblem,
        errors: [{ field: 'name', code: 'required', message: 'Tsy maintsy fenoina ity saha ity.' }],
        retryAfterSeconds: 30,
        details: { required: 'olona:edit' },
      }).success,
    ).toBe(true);
  });
  it('rejette un champ inconnu', () => {
    expect(problemSchema.safeParse({ ...validProblem, extra: 1 }).success).toBe(false);
  });
});
