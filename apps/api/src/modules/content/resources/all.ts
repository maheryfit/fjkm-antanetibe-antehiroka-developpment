import type { ResourceDef } from '../definition.js';
import { departmentsDef } from './departments.js';
import { jubileesDef } from './jubilees.js';
import { pastorsDef } from './pastors.js';
import { personsDef } from './persons.js';
import { entriesDef } from './timelines.js';

/** Toutes les ressources de contenu : routes, purge. */
export const RESOURCES: ResourceDef[] = [personsDef, pastorsDef, departmentsDef, jubileesDef, entriesDef('town-church'), entriesDef('building')];
