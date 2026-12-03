import { describe, expect, it } from 'vitest';
import { DEFAULT_ROLES, ERROR_CODES, MODULE_ACTIONS, PERMISSION_CATALOG, problemSchema } from './index.js';

function granted(key: 'admin' | 'editor' | 'viewer'): string[] {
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
  it('catalogue : 42 permissions', () => {
    expect(PERMISSION_CATALOG).toHaveLength(42);
    expect(MODULE_ACTIONS.logs).toEqual(['view', 'edit']);
    expect(MODULE_ACTIONS.toerana).toEqual(['view', 'edit', 'publish']);
  });
  it('admin a tout et est verrouillé', () => {
    expect(granted('admin')).toHaveLength(42);
    expect(DEFAULT_ROLES.filter((r) => r.locked).map((r) => r.key)).toEqual(['admin']);
  });
  it('editor ne supprime pas', () => {
    expect(granted('editor')).toHaveLength(28);
    expect(granted('editor').some((p) => p.endsWith(':delete'))).toBe(false);
  });
  it('viewer lit seulement, sans logs ni utilisateurs', () => {
    expect(granted('viewer')).toHaveLength(9);
    expect(granted('viewer').every((p) => p.endsWith(':view') && !/^(logs|mpampiasa):/.test(p))).toBe(true);
  });
});

describe('erreurs', () => {
  it('associe chaque code à son statut', () => {
    expect(ERROR_CODES.CONFLICT_VERSION).toBe(412);
    expect(ERROR_CODES.NOT_READY).toBe(503);
    expect(Object.keys(ERROR_CODES)).toHaveLength(24);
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
