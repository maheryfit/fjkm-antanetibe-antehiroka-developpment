import { foreignKey, mysqlTable, primaryKey } from 'drizzle-orm/mysql-core';
import { refId } from './columns.js';
import { permissions } from './permissions.js';
import { roles } from './roles.js';

export const rolePermissions = mysqlTable(
  'role_permissions',
  { roleId: refId('role_id').notNull(), permissionId: refId('permission_id').notNull() },
  (t) => [
    primaryKey({ columns: [t.roleId, t.permissionId] }),
    foreignKey({ name: 'fk_rp_role', columns: [t.roleId], foreignColumns: [roles.id] }).onDelete('cascade'),
    foreignKey({ name: 'fk_rp_perm', columns: [t.permissionId], foreignColumns: [permissions.id] }).onDelete('restrict'),
  ],
);
