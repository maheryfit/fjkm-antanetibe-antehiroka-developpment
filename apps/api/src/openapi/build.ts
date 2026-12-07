import { z } from 'zod';
import { problemSchema } from '@fjkm/contracts';
import type { RouteDef } from '../http/routes.js';

interface Info {
  title: string;
  version: string;
  cookieName: string;
}

type Json = Record<string, unknown>;

const toPath = (path: string) => path.replace(/:([A-Za-z]+)/g, '{$1}');
/** Schéma JSON de ce que le client envoie ; ce que Zod ne sait pas décrire (un fichier) reste libre. */
const inputSchema = (schema: z.ZodType): Json => {
  const json = z.toJSONSchema(schema, { unrepresentable: 'any', io: 'input' }) as Json;
  delete json.$schema;
  return json;
};

function parametersOf(def: RouteDef): Json[] {
  const fromSchema = (schema: z.ZodType | undefined, where: 'query' | 'path') => {
    if (!schema) return [];
    const { properties = {}, required = [] } = inputSchema(schema) as { properties?: Record<string, Json>; required?: string[] };
    return Object.entries(properties).map(([name, property]) => ({ name, in: where, ...((where === 'path' || required.includes(name)) && { required: true }), schema: property }));
  };
  const writes = def.method !== 'get' && def.access !== 'public' && def.csrf !== 'origin-only';
  return [
    ...fromSchema(def.params, 'path'),
    ...fromSchema(def.query, 'query'),
    ...(writes ? [{ name: 'X-CSRF-Token', in: 'header', required: true, schema: { type: 'string' } }] : []),
  ];
}

function requestBodyOf(def: RouteDef): Json | undefined {
  if (!def.body) return undefined;
  const schema = inputSchema(def.body) as { properties?: Json; required?: string[] };
  if (!def.multipart) return { required: true, content: { 'application/json': { schema } } };
  return {
    required: true,
    content: {
      'multipart/form-data': {
        schema: {
          ...schema,
          properties: { ...schema.properties, file: { type: 'string', format: 'binary' } },
          required: [...new Set([...(schema.required ?? []), 'file'])],
        },
      },
    },
  };
}

const permissionOf = (access: RouteDef['access']): string | undefined => {
  if (access === 'public' || access === 'session') return undefined;
  return 'module' in access ? `${access.module}:${access.action}` : `${access.anyModule.join('|')}:${access.action}`;
};

/** Document OpenAPI 3.1 déduit des définitions de routes : les schémas de `contracts` sont la seule source. */
export function buildOpenApi(definitions: readonly RouteDef[], info: Info): Json {
  const paths: Record<string, Record<string, Json>> = {};
  for (const def of definitions) {
    const parameters = parametersOf(def);
    const body = requestBodyOf(def);
    const permission = permissionOf(def.access);
    (paths[toPath(def.path)] ??= {})[def.method] = {
      operationId: `${def.method}${toPath(def.path).replace(/[^A-Za-z0-9]+(.)?/g, (_m, next: string | undefined) => (next ?? '').toUpperCase())}`,
      security: def.access === 'public' ? [] : [{ cookieAuth: [] }],
      ...(permission && { 'x-permission': permission }),
      ...(parameters.length > 0 && { parameters }),
      ...(body && { requestBody: body }),
      responses: { '2XX': { description: 'Success' }, default: { $ref: '#/components/responses/Problem' } },
    };
  }
  return {
    openapi: '3.1.0',
    info: { title: info.title, version: info.version },
    paths,
    components: {
      securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: info.cookieName } },
      responses: {
        Problem: { description: 'Error (RFC 9457)', content: { 'application/problem+json': { schema: inputSchema(problemSchema) } } },
      },
    },
  };
}
