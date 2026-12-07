import { MODULES, MODULE_ACTIONS, type ActionId, type ModuleId, type PermissionMatrix } from './permissions.js';

export class MatrixError extends Error {
  constructor(readonly fields: string[]) {
    super(`unknown permissions: ${fields.join(', ')}`);
    this.name = 'MatrixError';
  }
}

type Input = Record<string, Record<string, boolean>>;

/** Matrice complète et cohérente : une écriture implique « view » ; « view: false » retire tout le module. */
export function normalizeMatrix(input: Input): PermissionMatrix {
  const unknown = Object.entries(input).flatMap(([module, actions]) => {
    const known = (MODULE_ACTIONS as Record<string, readonly string[] | undefined>)[module];
    if (!known) return [module];
    return Object.keys(actions)
      .filter((action) => !known.includes(action))
      .map((action) => `${module}.${action}`);
  });
  if (unknown.length > 0) throw new MatrixError(unknown);

  return Object.fromEntries(
    MODULES.map((module) => {
      const asked = input[module] ?? {};
      const hidden = asked.view === false;
      const writes = MODULE_ACTIONS[module].some((action) => action !== 'view' && asked[action]);
      const entries = MODULE_ACTIONS[module].map((action) => [
        action,
        !hidden && (action === 'view' ? Boolean(asked.view) || writes : Boolean(asked[action])),
      ]);
      return [module, Object.fromEntries(entries)];
    }),
  ) as PermissionMatrix;
}

export const canDo = (matrix: PermissionMatrix | undefined, module: ModuleId, action: ActionId): boolean =>
  matrix?.[module]?.[action] === true;

/** Vrai si `requested` contient au moins un droit que `held` n'a pas. */
export const exceeds = (requested: PermissionMatrix, held: PermissionMatrix): boolean =>
  MODULES.some((module) => MODULE_ACTIONS[module].some((a) => canDo(requested, module, a) && !canDo(held, module, a)));
