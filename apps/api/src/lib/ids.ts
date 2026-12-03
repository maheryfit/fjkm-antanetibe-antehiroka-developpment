import { ulid } from 'ulid';

export const newId = (): string => ulid();

const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
export const isId = (value: unknown): value is string => typeof value === 'string' && ULID.test(value);
