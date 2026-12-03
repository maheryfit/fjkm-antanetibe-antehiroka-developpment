import { CONTENT_MODULES, MODULES, MODULE_ACTIONS, type ActionId, type ModuleId, type PermissionMatrix } from './permissions.js';

export interface DefaultRole {
  key: 'admin' | 'editor' | 'translator' | 'viewer';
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

const restricted = (module: ModuleId) => module === 'logs' || module === 'mpampiasa';

const editorAllows = (module: ModuleId, action: ActionId): boolean => {
  if (CONTENT_MODULES.includes(module)) return action !== 'delete';
  if (module === 'toerana') return action !== 'publish';
  return !restricted(module) && action === 'view';
};

const reads = (module: ModuleId, action: ActionId) => action === 'view' && !restricted(module);

export const DEFAULT_ROLES: readonly DefaultRole[] = [
  { key: 'admin', name: 'Administratera', locked: true, permissions: matrix(() => true) },
  { key: 'editor', name: 'Mpanova', locked: false, permissions: matrix(editorAllows) },
  {
    key: 'translator',
    name: 'Mpandika',
    locked: false,
    permissions: matrix((module, action) => reads(module, action) || action === 'translate'),
  },
  { key: 'viewer', name: 'Mpamaky', locked: false, permissions: matrix(reads) },
];
