import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { Registry, collectDefaultMetrics } from 'prom-client';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Métriques Prometheus (ADR-007) : seulement celles du paquet `prom-client` (boucle d'événements, mémoire, processus),
 * servies sur un port interne, jamais par l'API publique. Aucune mesure maison.
 */
export function createMetrics() {
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });
  return {
    server(token?: string): Server {
      return createServer((req, res) => {
        if (req.method !== 'GET' || req.url !== '/metrics') return void res.writeHead(404).end();
        // Comparaison en temps constant.
        if (token && !timingSafeEqual(digest(req.headers.authorization ?? ''), digest(`Bearer ${token}`))) return void res.writeHead(401).end();
        registry.metrics().then(
          (body) => res.writeHead(200, { 'content-type': registry.contentType }).end(body),
          () => res.writeHead(500).end(),
        );
      });
    },
  };
}
