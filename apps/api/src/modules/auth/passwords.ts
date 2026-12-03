import argon2 from 'argon2';
import type { Config } from '../../config/env.js';
import { newOpaqueToken } from './tokens.js';

const cost = (config: Config) => ({
  memoryCost: config.auth.argon2.memoryKib,
  timeCost: config.auth.argon2.timeCost,
  parallelism: config.auth.argon2.parallelism,
});

export const hashPassword = (config: Config, password: string): Promise<string> =>
  argon2.hash(password, { type: argon2.argon2id, ...cost(config) });
export const verifyPassword = (hash: string, password: string): Promise<boolean> => argon2.verify(hash, password);
export const needsRehash = (config: Config, hash: string): boolean => argon2.needsRehash(hash, cost(config));

const dummies = new WeakMap<Config, Promise<string>>();

/** Même coût qu'une vraie vérification : le temps de réponse ne révèle pas si le compte existe. */
export async function verifyDummy(config: Config, password: string): Promise<false> {
  let dummy = dummies.get(config);
  if (!dummy) {
    dummy = hashPassword(config, newOpaqueToken());
    dummies.set(config, dummy);
  }
  await verifyPassword(await dummy, password);
  return false;
}
