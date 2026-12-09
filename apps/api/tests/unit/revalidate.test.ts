import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createLogger } from '../../src/lib/logger.js';
import { httpRevalidator } from '../../src/lib/revalidate.js';
import { testConfig } from '../helpers/config.js';

let server: Server | undefined;
afterEach(async () => {
  server?.closeAllConnections();
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = undefined;
});

async function target(handler: Parameters<typeof createServer>[1]) {
  server = createServer(handler);
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/revalidate`;
}
function revalidator(url: string, timeoutMs = 200) {
  const lines: string[] = [];
  const env = { REVALIDATE_URL: url, REVALIDATE_TIMEOUT_MS: String(timeoutMs), REVALIDATE_SECRET: 'test-only-revalidate-secret' };
  const config = testConfig({ ...env, LOG_LEVEL: 'info' });
  return { lines, revalidate: httpRevalidator(config, createLogger(config, { write: (line: string) => void lines.push(line) })).revalidate };
}

describe('revalidation de la landing', () => {
  it('envoie les étiquettes avec le secret, sans le journaliser', async () => {
    const seen: { body: string; secret: string | undefined; legacy: string | undefined }[] = [];
    const url = await target((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        seen.push({ body, secret: req.headers.authorization, legacy: req.headers['x-revalidate-secret'] as string | undefined });
        res.end('ok');
      });
    });
    const { lines, revalidate } = revalidator(url);
    await revalidate(['persons', 'timeline:town-church']);
    expect(seen).toEqual([{ body: JSON.stringify({ tags: ['persons', 'timeline:town-church'] }), secret: 'Bearer test-only-revalidate-secret', legacy: undefined }]);
    expect(lines.join('')).not.toContain('test-only-revalidate-secret');
  });
  it('journalise une réponse en erreur sans lever', async () => {
    const url = await target((_req, res) => void res.writeHead(500).end());
    const { lines, revalidate } = revalidator(url);
    await expect(revalidate(['persons'])).resolves.toBeUndefined();
    expect(lines.join('')).toContain('revalidation');
  });
  it('abandonne un serveur muet au délai de coupure', async () => {
    const url = await target(() => {});
    const { lines, revalidate } = revalidator(url, 150);
    const started = Date.now();
    await expect(revalidate(['persons'])).resolves.toBeUndefined();
    expect(Date.now() - started).toBeLessThan(1500);
    expect(lines.join('')).toContain('revalidation');
  });
  it('journalise une adresse injoignable sans lever', async () => {
    const { lines, revalidate } = revalidator('http://127.0.0.1:1/revalidate');
    await expect(revalidate(['persons'])).resolves.toBeUndefined();
    expect(lines.join('')).toContain('revalidation');
  });
});
