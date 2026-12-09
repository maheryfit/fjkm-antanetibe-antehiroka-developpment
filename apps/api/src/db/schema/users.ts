import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, mysqlEnum, mysqlTable, primaryKey, smallint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { datetime3, localeCode, refId, serialId, timestamps, version } from './columns.js';
import { languages } from './languages.js';
import { roles } from './roles.js';

export const users = mysqlTable(
  'users',
  {
    id: serialId(),
    name: varchar('name', { length: 80 }).notNull(),
    email: varchar('email', { length: 190 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }),
    roleId: refId('role_id').notNull(),
    status: mysqlEnum('status', ['active', 'disabled']).notNull().default('active'),
    failedLoginCount: smallint('failed_login_count', { unsigned: true }).notNull().default(0),
    lockedUntil: datetime3('locked_until'),
    lastLoginAt: datetime3('last_login_at'),
    passwordChangedAt: datetime3('password_changed_at'),
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    uiLocale: localeCode('ui_locale'),
    version: version(),
    ...timestamps(),
    deletedAt: datetime3('deleted_at'),
    activeEmail: varchar('active_email', { length: 190 }).generatedAlwaysAs(sql`if(deleted_at is null, email, null)`, {
      mode: 'stored',
    }),
  },
  (t) => [
    primaryKey({ columns: [t.id] }),
    uniqueIndex('uq_users_active_email').on(t.activeEmail),
    index('ix_users_role').on(t.roleId),
    foreignKey({ name: 'fk_users_ui_locale', columns: [t.uiLocale], foreignColumns: [languages.code] }).onDelete('set null'),
    foreignKey({ name: 'fk_users_role', columns: [t.roleId], foreignColumns: [roles.id] }).onDelete('restrict'),
    // CAST AS BINARY : la collation ai_ci rendrait la comparaison simple toujours vraie.
    check('ck_users_email', sql`CAST(email AS BINARY) = CAST(LOWER(email) AS BINARY)`),
  ],
);
