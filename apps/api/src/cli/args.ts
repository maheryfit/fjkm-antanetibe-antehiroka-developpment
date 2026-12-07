import { parseArgs } from 'node:util';

/** Un mot de passe n'est jamais un argument : toute option inconnue est refusée. */
export function parseAccountArgs(argv: string[]): { email: string; name: string } {
  const { values } = parseArgs({ args: argv, options: { email: { type: 'string' }, name: { type: 'string' } } });
  return { email: values.email ?? '', name: values.name ?? '' };
}
