import { CONTENT_MODULES, MODULES, MODULE_ACTIONS, type ActionId, type ModuleId, type PermissionMatrix } from './permissions.js';

export interface DefaultRole {
  key: 'admin' | 'editor' | 'viewer';
  name: string;
  locked: boolean;
  permissions: PermissionMatrix;
}

function matrix(allows: (module: ModuleId, action: ActionId) => boolean): PermissionMatrix {
  return Object.fromEntries(
    MODULES.map((module) => [
      module,
      Object.fromEntries(MODULE_ACTIONS[module].map((action) => [action, allows(module, action)])),
    ]),
  ) as PermissionMatrix;
}

const editorAllows = (module: ModuleId, action: ActionId): boolean => {
  if (CONTENT_MODULES.includes(module)) return action !== 'delete';
  if (module === 'toerana') return action === 'view' || action === 'edit';
  return (module === 'dashboard' || module === 'monitor') && action === 'view';
};

export const DEFAULT_ROLES: readonly DefaultRole[] = [
  { key: 'admin', name: 'Administratera', locked: true, permissions: matrix(() => true) },
  { key: 'editor', name: 'Mpanova', locked: false, permissions: matrix(editorAllows) },
  {
    key: 'viewer',
    name: 'Mpamaky',
    locked: false,
    permissions: matrix((module, action) => action === 'view' && module !== 'logs' && module !== 'mpampiasa'),
  },
];
