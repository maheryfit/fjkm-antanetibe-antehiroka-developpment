import type { ResourceDef } from '../definition.js';
import { departmentsDef } from './departments.js';
import { jubileesDef } from './jubilees.js';
import { musiciansDef } from './musicians.js';
import { pastorsDef } from './pastors.js';
import { personsDef } from './persons.js';
import { placesDef } from './places.js';
import { entriesDef } from './timelines.js';

/** Toutes les ressources de contenu : routes, purge. */
export const RESOURCES: ResourceDef[] = [personsDef, pastorsDef, musiciansDef, departmentsDef, jubileesDef, placesDef, entriesDef('town-church'), entriesDef('building')];
