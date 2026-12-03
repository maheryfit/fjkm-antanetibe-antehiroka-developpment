/** Seul accès à l'environnement dans l'API. */
import { loadConfig } from './env.js';

export type { Config } from './env.js';
export const config = loadConfig(process.env);
