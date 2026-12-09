import { ulid } from 'ulid';

/** Chaîne aléatoire (ULID) : noms de fichiers, adresses sans titre, corrélation des requêtes. Les lignes sont numérotées par la base. */
export const newId = (): string => ulid();

const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
export const isRequestId = (value: unknown): value is string => typeof value === 'string' && ULID.test(value);
