import { TRANSLATABLE_FIELDS, TRANSLATION_ENTITY_TYPES } from '@fjkm/contracts';
import { getTableColumns } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { sourceHash, tableOf } from '../../src/modules/translations/sources.js';

describe('registre des champs traduisibles', () => {
  it.each(TRANSLATION_ENTITY_TYPES)('chaque champ de « %s » existe sur la table de la fiche', (type) => {
    const columns = Object.keys(getTableColumns(tableOf(type)));
    for (const field of TRANSLATABLE_FIELDS[type]) expect(columns, field).toContain(field);
  });
});

describe('empreinte de la source', () => {
  it('ne dépend pas de l’ordre des clés, mais change avec le texte', () => {
    expect(sourceHash({ a: '1', b: ['x', { c: 2, d: 3 }] })).toBe(sourceHash({ b: ['x', { d: 3, c: 2 }], a: '1' }));
    expect(sourceHash({ a: '1' })).not.toBe(sourceHash({ a: '2' }));
    expect(sourceHash({ a: null })).toBe(sourceHash({ a: undefined }));
    expect(sourceHash({ a: '1' })).toMatch(/^[0-9a-f]{64}$/);
  });
});
