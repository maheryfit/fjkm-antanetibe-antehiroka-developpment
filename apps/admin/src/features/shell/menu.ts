import type { ActionId, ModuleId } from '@fjkm/contracts';

export interface Section {
  path: string;
  label: 'home' | 'persons' | 'pastors' | 'musicians' | 'fiainana' | 'fiangonana' | 'departments' | 'jubilees' | 'places' | 'translations' | 'languages' | 'glossary' | 'logs' | 'users' | 'roles' | 'monitor';
  permission: { module: ModuleId; action: ActionId };
}

/** Sections livrées ; chaque nouveau module ajoute sa ligne (et son chemin dans auth/next-path). */
export const SECTIONS: readonly Section[] = [
  { path: '/', label: 'home', permission: { module: 'dashboard', action: 'view' } },
  { path: '/persons', label: 'persons', permission: { module: 'olona', action: 'view' } },
  { path: '/pastors', label: 'pastors', permission: { module: 'mpitandrina', action: 'view' } },
  { path: '/musicians', label: 'musicians', permission: { module: 'olona', action: 'view' } },
  { path: '/fiainana', label: 'fiainana', permission: { module: 'fiainana', action: 'view' } },
  { path: '/fiangonana', label: 'fiangonana', permission: { module: 'fiangonana', action: 'view' } },
  { path: '/departments', label: 'departments', permission: { module: 'sampana', action: 'view' } },
  { path: '/jubilees', label: 'jubilees', permission: { module: 'jobily', action: 'view' } },
  { path: '/places', label: 'places', permission: { module: 'toerana', action: 'view' } },
  { path: '/translations', label: 'translations', permission: { module: 'fiteny', action: 'view' } },
  { path: '/languages', label: 'languages', permission: { module: 'fiteny', action: 'view' } },
  { path: '/glossary', label: 'glossary', permission: { module: 'fiteny', action: 'view' } },
  { path: '/logs', label: 'logs', permission: { module: 'logs', action: 'view' } },
  { path: '/users', label: 'users', permission: { module: 'mpampiasa', action: 'view' } },
  { path: '/roles', label: 'roles', permission: { module: 'mpampiasa', action: 'view' } },
  { path: '/monitor', label: 'monitor', permission: { module: 'monitor', action: 'view' } },
];
