/** Chargé par `npm run dev:debug` : ouvre l'inspecteur Node sur API_DEBUG_PORT (local uniquement). */
import { open } from 'node:inspector';

const DEFAULT_PORT = 9229;
open(Number(process.env.API_DEBUG_PORT ?? DEFAULT_PORT));
