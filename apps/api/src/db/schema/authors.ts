import { foreignKey, type AnyMySqlColumn } from 'drizzle-orm/mysql-core';
import { users } from './users.js';

/** Clé étrangère vers users, vidée si le compte disparaît. */
export const userReference = (name: string, column: AnyMySqlColumn) =>
  foreignKey({ name, columns: [column], foreignColumns: [users.id] }).onDelete('set null');
