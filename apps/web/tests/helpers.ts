import { vi } from 'vitest';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeApi {
  url: string;
  hits: string[];
  /** Remplace les réponses : chemin (sans requête) ⇒ { status, body }. */
  routes: Map<string, { status?: number; body: unknown; delayMs?: number }>;
  stop: () => Promise<void>;
}

/** Vrai serveur HTTP local : la landing parle à une vraie API, pas à un objet simulé. */
export async function startFakeApi(): Promise<FakeApi> {
  const routes: FakeApi['routes'] = new Map();
  const hits: string[] = [];
  const handler = (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://local');
    hits.push(`${url.pathname}${url.search}`);
    const route = routes.get(url.pathname);
    const send = () => {
      res.statusCode = route?.status ?? (route ? 200 : 404);
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(route?.body ?? { code: 'NOT_FOUND' }));
    };
    if (route?.delayMs) setTimeout(send, route.delayMs);
    else send();
  };
  const server: Server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/api/v1`,
    hits,
    routes,
    stop: () => new Promise((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }),
  };
}

export const stubEnv = (values: Record<string, string>): void => {
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
};

export const meta = (locale = 'mg') => ({ requestedLocale: locale, locale, fallback: false, availableLocales: ['mg', 'fr'] });
export const language = (code: string, extra: Record<string, unknown> = {}) => ({ code, nameNative: code, direction: 'ltr', isSource: code === 'mg', fallbackCode: null, ...extra });

/** Environnement de test de la landing : une seule définition, jamais de valeurs répétées. */
export const testEnv = (apiUrl: string) => ({
  API_INTERNAL_URL: apiUrl,
  REVALIDATE_SECRET: 'test-only-secret-value',
  NEXT_PUBLIC_SITE_URL: 'http://web.test',
  NEXT_PUBLIC_DEFAULT_LOCALE: 'mg',
  // Large : sous charge, la première requête d'un test peut prendre plusieurs centaines de millisecondes.
  API_TIMEOUT_MS: '5000',
});
