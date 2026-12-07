import { describe, expect, it } from 'vitest';
import {
  MatrixError,
  canDo,
  changePasswordSchema,
  exceeds,
  forgotSchema,
  loginSchema,
  normalizeMatrix,
  permissionsSchema,
  preferencesSchema,
  resetSchema,
  roleCreateSchema,
  rolePatchSchema,
  userCreateSchema,
  userListQuerySchema,
  userPatchSchema,
} from './index.js';

const ID = '01M8XHV61861Q8P8TC4Y9XJM6N';
const credentials = { email: ' Rasoa@Example.TEST ', password: 'x' };

describe('schémas stricts', () => {
  it.each([
    ['login', loginSchema, credentials],
    ['forgot', forgotSchema, { email: 'a@example.test' }],
    ['reset', resetSchema, { token: 't'.repeat(43), password: 'x' }],
    ['change', changePasswordSchema, { currentPassword: 'a', newPassword: 'b' }],
    ['preferences', preferencesSchema, { uiLocale: 'fr' }],
    ['userCreate', userCreateSchema, { name: 'Rasoa', email: 'a@example.test', roleId: ID }],
    ['userPatch', userPatchSchema, { name: 'Rasoa' }],
    ['userList', userListQuerySchema, {}],
    ['roleCreate', roleCreateSchema, { name: 'Mpanampy' }],
    ['rolePatch', rolePatchSchema, { name: 'Mpanampy' }],
    ['permissions', permissionsSchema, { permissions: { olona: { view: true } } }],
  ] as const)('%s accepte une entrée valide et rejette un champ inconnu', (_name, schema, value) => {
    expect(schema.safeParse(value).success).toBe(true);
    expect(schema.safeParse({ ...value, isAdmin: true }).success).toBe(false);
  });
  it('rogne et met l’e-mail en minuscules', () => {
    expect(loginSchema.parse(credentials)).toEqual({ email: 'rasoa@example.test', password: 'x', remember: false });
  });
  it('borne les champs', () => {
    expect(userCreateSchema.safeParse({ name: 'a'.repeat(81), email: 'a@example.test', roleId: ID }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'a@example.test', password: 'x'.repeat(129) }).success).toBe(false);
    expect(userListQuerySchema.safeParse({ pageSize: '101' }).success).toBe(false);
    expect(userPatchSchema.safeParse({}).success).toBe(false);
  });
  it('lit la pagination et le filtre de rôle de la requête', () => {
    expect(userListQuerySchema.parse({ page: '2', 'filter[role]': ID })).toEqual({ page: 2, pageSize: 20, 'filter[role]': ID });
  });
});

describe('matrice de droits', () => {
  it('cocher une écriture coche « voir »', () => {
    expect(normalizeMatrix({ olona: { edit: true } }).olona).toMatchObject({ view: true, edit: true, delete: false });
  });
  it('décocher « voir » vide le module', () => {
    expect(Object.values(normalizeMatrix({ olona: { view: false, edit: true } }).olona)).not.toContain(true);
  });
  it('refuse un module ou une action inconnus', () => {
    expect(() => normalizeMatrix({ dashboard: { edit: true } })).toThrow(MatrixError);
    expect(() => normalizeMatrix({ finance: { view: true } })).toThrow(MatrixError);
  });
  it('canDo refuse un module absent', () => {
    expect(canDo(undefined, 'olona', 'view')).toBe(false);
    expect(canDo(normalizeMatrix({}), 'olona', 'view')).toBe(false);
    expect(canDo(normalizeMatrix({ olona: { view: true } }), 'olona', 'view')).toBe(true);
  });
  it('exceeds détecte un droit que l’acteur n’a pas', () => {
    const held = normalizeMatrix({ olona: { edit: true } });
    expect(exceeds(normalizeMatrix({ olona: { view: true } }), held)).toBe(false);
    expect(exceeds(normalizeMatrix({ olona: { delete: true } }), held)).toBe(true);
  });
});
