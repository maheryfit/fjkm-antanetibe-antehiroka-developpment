import type { ActionId, ModuleId } from '@fjkm/contracts';
import type { Request, Response } from 'express';
import type { z } from 'zod';

/** Qui peut appeler la route. Obligatoire : une route sans déclaration n'existe pas. */
export type Access =
  | 'public'
  | 'session'
  | { module: ModuleId; action: ActionId }
  /** Le module exact dépend du contenu envoyé : le service le vérifie ensuite. */
  | { anyModule: readonly ModuleId[]; action: ActionId };

export interface Auth {
  userId: string;
  sessionId: string;
  roleId: string;
}

export interface Context<B = unknown, Q = unknown, P = unknown> {
  body: B;
  query: Q;
  params: P;
  /** Présent sur toute route non publique. */
  auth: Auth;
  req: Request;
  res: Response;
  ip: string;
  userAgent: string | null;
  requestId: string;
}

export interface Reply {
  status?: number;
  data?: unknown;
  meta?: unknown;
  etag?: string | number;
  /** Lecture publique : en-têtes de cache et langue servie (`Content-Language`). */
  cache?: { maxAge: number; stale: number };
  language?: string;
  /** Corps JSON envoyé tel quel, sans l'enveloppe `{ data }` (document OpenAPI). */
  raw?: unknown;
  /** Fichier produit à la demande (export), proposé en téléchargement. */
  text?: { body: string; contentType: string; filename: string };
  /** Fichier à envoyer à la place d'un corps JSON ; `headers` ne s'appliquent que s'il existe. */
  file?: { root: string; name: string; headers: Record<string, string> };
}

export interface RouteDef {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  access: Access;
  /** `origin-only` : pas de jeton CSRF (rafraîchissement et déconnexion). */
  csrf?: 'origin-only';
  limit?: 'auth' | 'private' | 'upload' | 'public' | 'actions';
  /** Création rejouable : honore l'en-tête `Idempotency-Key` (API.md §1.6). Sans l'en-tête, la route se comporte comme avant. */
  idempotent?: boolean;
  /** Corps `multipart/form-data`, lu après les contrôles d'accès. */
  multipart?: boolean;
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
  handler: (context: Context) => Promise<Reply | undefined>;
}

type Parsed<S> = S extends z.ZodType ? z.output<S> : undefined;
type TypedRoute<B, Q, P> = Omit<RouteDef, 'body' | 'query' | 'params' | 'handler'> & {
  body?: B;
  query?: Q;
  params?: P;
  handler: (context: Context<Parsed<B>, Parsed<Q>, Parsed<P>>) => Promise<Reply | undefined>;
};

/** Donne au gestionnaire les types issus de ses schémas. */
export const route = <
  B extends z.ZodType | undefined = undefined,
  Q extends z.ZodType | undefined = undefined,
  P extends z.ZodType | undefined = undefined,
>(
  definition: TypedRoute<B, Q, P>,
): RouteDef => definition as unknown as RouteDef;
