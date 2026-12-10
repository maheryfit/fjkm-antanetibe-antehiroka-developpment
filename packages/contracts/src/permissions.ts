export const ACTIONS = ['view', 'create', 'edit', 'delete', 'publish', 'translate'] as const;
export type ActionId = (typeof ACTIONS)[number];

export const MODULES = [
  'dashboard',
  'olona',
  'mpitandrina',
  'fiainana',
  'fiangonana',
  'sampana',
  'jobily',
  'logs',
  'mpampiasa',
  'monitor',
  'toerana',
  'fiteny',
] as const;
export type ModuleId = (typeof MODULES)[number];

export const CONTENT_MODULES: readonly ModuleId[] = [
  'olona',
  'mpitandrina',
  'fiainana',
  'fiangonana',
  'sampana',
  'jobily',
];

/** `translate` n'existe que sur les modules qui ont des champs traduisibles. */
export const MODULE_ACTIONS: Record<ModuleId, readonly ActionId[]> = {
  // `edit` : lancer la synchronisation des mesures (accordé au seul rôle admin par défaut).
  dashboard: ['view', 'edit'],
  olona: ACTIONS,
  mpitandrina: ['view', 'create', 'edit', 'delete', 'publish'],
  fiainana: ACTIONS,
  fiangonana: ACTIONS,
  sampana: ACTIONS,
  jobily: ACTIONS,
  logs: ['view', 'edit'],
  mpampiasa: ['view', 'create', 'edit', 'delete'],
  monitor: ['view', 'edit'],
  toerana: ['view', 'edit', 'publish', 'translate'],
  fiteny: ['view', 'edit'],
};

export interface Permission {
  module: ModuleId;
  action: ActionId;
}

export const PERMISSION_CATALOG: readonly Permission[] = MODULES.flatMap((module) =>
  MODULE_ACTIONS[module].map((action) => ({ module, action })),
);

export type PermissionMatrix = Record<ModuleId, Partial<Record<ActionId, boolean>>>;
