import { newId } from '../../src/lib/ids.js';
import type { TestDb } from './mysql.js';

/** Insertions minimales ; chaque fonction renvoie l'identifiant créé. */
export function rows({ query }: TestDb) {
  const insert = async (table: string, values: Record<string, unknown>): Promise<string> => {
    const header = (await query(`INSERT INTO \`${table}\` SET ?`, [values])) as unknown as { insertId: number };
    return String(header.insertId);
  };
  const role = () => {
    const key = newId().toLowerCase();
    return insert('roles', { key, name: key });
  };
  const user = async (values: Record<string, unknown> = {}) =>
    insert('users', { name: 'Rasoa', email: `${newId().toLowerCase()}@example.test`, role_id: await role(), ...values });
  const group = () => insert('person_groups', { slug: newId(), title: 'Vondrona' });
  const person = async (values: Record<string, unknown> = {}) =>
    insert('persons', { slug: newId(), name: 'Rakoto', group_id: await group(), ...values });
  const timeline = () => insert('timelines', { key: newId(), title: 'Frise', module: 'fiainana', category_label: 'Sokajy' });
  return { insert, role, user, group, person, timeline };
}
