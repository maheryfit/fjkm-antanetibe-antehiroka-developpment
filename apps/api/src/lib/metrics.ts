import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { RequestHandler } from 'express';
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client';

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Métriques Prometheus (ADR-007), servies sur un port interne, jamais par l'API publique. */
export function createMetrics({ dbConnectionsInUse }: { dbConnectionsInUse?: () => number } = {}) {
  const registry = new Registry();
  const registers = [registry];
  collectDefaultMetrics({ register: registry });
  const requests = new Histogram({ name: 'fjkm_http_request_duration_seconds', help: 'Durée des requêtes HTTP', labelNames: ['method', 'route', 'status'], registers });
  const jobRuns = new Counter({ name: 'fjkm_job_runs_total', help: 'Tâches planifiées lancées', labelNames: ['job', 'status'], registers });
  const jobSeconds = new Histogram({ name: 'fjkm_job_duration_seconds', help: 'Durée des tâches planifiées', labelNames: ['job'], registers });
  if (dbConnectionsInUse) {
    new Gauge({
      name: 'fjkm_db_connections_in_use',
      help: 'Connexions MySQL prises dans le pool',
      registers,
      collect() {
        this.set(dbConnectionsInUse());
      },
    });
  }

  return {
    /** Le motif de la route, jamais l'adresse saisie : sans cela chaque identifiant créerait une série. */
    requests(basePath: string): RequestHandler {
      return (req, res, next) => {
        const stop = requests.startTimer();
        res.on('finish', () => {
          const pattern = (req.route as { path?: string } | undefined)?.path;
          stop({ method: req.method, route: pattern ? `${basePath}${pattern}` : 'unmatched', status: res.statusCode });
        });
        next();
      };
    },
    jobRun(job: string, status: 'ok' | 'failed', seconds: number): void {
      jobRuns.inc({ job, status });
      jobSeconds.observe({ job }, seconds);
    },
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
export type Metrics = ReturnType<typeof createMetrics>;
