import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import * as Sentry from '@sentry/node';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createMetrics } from '../../src/lib/metrics.js';
import { captureFailure, sentryOptions } from '../../src/lib/sentry.js';
import { testApp } from '../helpers/app.js';
import { testConfig } from '../helpers/config.js';

describe('Sentry', () => {
  it('reste inactif sans DSN', () => {
    expect(sentryOptions(testConfig())).toBeUndefined();
  });

  it('n’envoie aucune donnée personnelle et nettoie les événements', () => {
    const options = sentryOptions(testConfig({ SENTRY_DSN: 'https://public@sentry.example.org/1', SENTRY_ENVIRONMENT: 'staging', SENTRY_RELEASE: 'v1' }));
    expect(options).toMatchObject({ dsn: 'https://public@sentry.example.org/1', environment: 'staging', release: 'v1', tracesSampleRate: 0 });
    // Le SDK collecte tout par défaut : chaque catégorie doit être coupée.
    expect(options?.dataCollection).toMatchObject({ userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, databaseQueryData: false, stackFrameVariables: false });
    const sent = options?.beforeSend?.({ type: undefined, request: { url: 'http://api.test/x?token=abc', headers: { cookie: 'x' } } }, {});
    expect(sent).toMatchObject({ request: { url: 'http://api.test/x' } });
    expect(JSON.stringify(sent)).not.toContain('cookie');
  });
});

describe('envoi réel du SDK à un serveur Sentry factice', () => {
  it('transmet l’erreur et sa référence sans donnée personnelle', async () => {
    let received = '';
    const server = createServer((req, res) => {
      req.on('data', (chunk: Buffer) => (received += chunk.toString('utf8')));
      req.on('end', () => res.writeHead(200).end('{}'));
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const dsn = `http://public@127.0.0.1:${(server.address() as AddressInfo).port}/1`;
    Sentry.init({ ...sentryOptions(testConfig({ SENTRY_DSN: dsn, SENTRY_TRACES_SAMPLE_RATE: '1' })), integrations: [], defaultIntegrations: false });
    const secretName = 'Rakoto';
    captureFailure(new Error(`Duplicate entry '${secretName}' de rasoa@example.test, voir /#/reset?token=abc123`), { request_id: '01ABC' });
    // Une trace passe par un autre filtre que les erreurs.
    Sentry.startSpan({ name: 'GET /trace?token=abc123', attributes: { 'url.full': 'http://admin.test/#/invitation?token=abc123' } }, () => {});
    await Sentry.close(5000);
    server.close();
    expect(received).toContain('01ABC');
    expect(received).toContain('Duplicate entry ?');
    expect(received).toContain('GET /trace');
    expect(received).not.toMatch(/Rakoto|rasoa@|abc123/);
  });
});

describe('port des métriques', () => {
  const token = 'jeton-de-test-0123456789';

  it('n’écoute que sur la machine par défaut', () => {
    expect(testConfig().metrics.host).toBe('127.0.0.1');
  });

  it('refuse de s’ouvrir au réseau sans jeton', () => {
    expect(() => testConfig({ METRICS_HOST: '0.0.0.0' })).toThrow(/METRICS_BEARER_TOKEN/);
    expect(testConfig({ METRICS_HOST: '0.0.0.0', METRICS_BEARER_TOKEN: token }).metrics.host).toBe('0.0.0.0');
    // Désactivé, rien n'écoute : pas de jeton à exiger.
    expect(testConfig({ METRICS_HOST: '0.0.0.0', METRICS_ENABLED: 'false' }).metrics.enabled).toBe(false);
  });
});

describe('métriques Prometheus', () => {
  const open: { close: () => void }[] = [];
  afterEach(() => open.splice(0).forEach((server) => server.close()));
  const listening = async (token?: string, metrics = createMetrics()) => {
    const server = metrics.server(token);
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    open.push(server);
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  };

  it('compte les requêtes par motif de route, jamais par adresse saisie, et les tâches planifiées', async () => {
    const metrics = createMetrics({ dbConnectionsInUse: () => 3 });
    const { app } = testApp({ observe: metrics.requests('/api/v1'), routes: (router) => void router.get('/things/:id', (_req, res) => void res.json({})) });
    await request(app).get('/api/v1/things/42').expect(200);
    await request(app).get('/api/v1/inconnu-77').expect(404);
    metrics.jobRun('purge', 'ok', 1.5);
    const { text } = await request(await listening(undefined, metrics)).get('/metrics').expect(200);
    expect(text).toContain('route="/api/v1/things/:id"');
    expect(text).toContain('route="unmatched"');
    expect(text).not.toMatch(/things\/42|inconnu-77/);
    expect(text).toContain('fjkm_job_runs_total{job="purge",status="ok"} 1');
    expect(text).toContain('fjkm_db_connections_in_use 3');
    expect(text).toContain('nodejs_eventloop_lag_seconds');
  });

  it('exige le jeton quand il est configuré, et ne sert rien d’autre', async () => {
    const url = await listening('jeton-de-test-0123456789');
    await request(url).get('/metrics').expect(401);
    await request(url).get('/metrics').set('Authorization', 'Bearer faux').expect(401);
    await request(url).get('/metrics').set('Authorization', 'Bearer jeton-de-test-0123456789').expect(200);
    await request(url).get('/autre').expect(404);
  });
});
