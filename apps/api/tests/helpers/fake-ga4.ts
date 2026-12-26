import { generateKeyPairSync } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { importSPKI, jwtVerify } from 'jose';

export interface FakeRequest {
  path: string;
  authorization: string | undefined;
  body: Record<string, unknown>;
}
type Report = { dimensions: string[]; metric: string | undefined; rows: [string[], number][] };

/** Métrique servie quand le test n'en nomme pas : celle que la synchronisation demandait avant d'en lire plusieurs par dimension. */
const defaultMetric = (dimensions: string[]): string =>
  dimensions.includes('pagePath')
    ? 'screenPageViews'
    : dimensions.some((name) => name.startsWith('customEvent:'))
      ? 'eventCount'
      : 'activeUsers';

/** Compte de service d'essai : une vraie paire de clés, pour que la signature soit vérifiée pour de bon. */
export function testServiceAccount(tokenUri: string) {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  return {
    privateKey,
    publicKey,
    account: { client_email: 'sync@project.iam.test', private_key: privateKey, token_uri: tokenUri },
  };
}

/** Faux GA4 : un vrai serveur HTTP local (jeton OAuth + `runReport`), jamais un objet simulé. */
export async function startFakeGa4(publicKeyPem: string) {
  const requests: FakeRequest[] = [];
  const tokens: string[] = [];
  const reports: Report[] = [];
  const state = {
    tokenStatus: 200,
    reportStatus: 200,
    expiresIn: 3600,
    delayMs: 0,
    pageSize: 10_000,
    garbage: false,
    failAfter: -1,
    noCustomDimension: false,
  };

  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json');
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
  const read = (req: IncomingMessage) =>
    new Promise<string>((resolve) => {
      let text = '';
      req.on('data', (chunk: Buffer) => (text += chunk.toString()));
      req.on('end', () => resolve(text));
    });

  const server: Server = createServer((req, res) => {
    void (async () => {
      const raw = await read(req);
      const url = new URL(req.url ?? '/', 'http://local');
      if (url.pathname === '/token') {
        requests.push({
          path: url.pathname,
          authorization: undefined,
          body: Object.fromEntries(new URLSearchParams(raw)),
        });
        if (state.tokenStatus !== 200)
          return send(res, state.tokenStatus, { error: 'invalid_grant', secret_hint: 'do-not-echo' });
        const assertion = new URLSearchParams(raw).get('assertion') ?? '';
        try {
          await jwtVerify(assertion, await importSPKI(publicKeyPem, 'RS256'), {
            audience: `http://127.0.0.1:${(server.address() as AddressInfo).port}/token`,
          });
        } catch {
          return send(res, 400, { error: 'invalid_grant' });
        }
        const token = `token-${tokens.length + 1}`;
        tokens.push(token);
        return send(res, 200, { access_token: token, expires_in: state.expiresIn, token_type: 'Bearer' });
      }
      const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      requests.push({ path: url.pathname, authorization: req.headers.authorization, body });
      if (state.delayMs) await new Promise((resolve) => setTimeout(resolve, state.delayMs));
      const calls = requests.filter((request) => request.path.endsWith(':runReport')).length;
      if (state.failAfter >= 0 && calls > state.failAfter)
        return send(res, 503, { error: { message: 'do-not-echo-this-body' } });
      if (state.reportStatus !== 200)
        return send(res, state.reportStatus, { error: { message: 'do-not-echo-this-body' } });
      if (state.garbage) return send(res, 200, '<html>not json</html>');
      // GA4 refuse une dimension personnalisée qui n'est pas déclarée dans la propriété (400).
      const asked = ((body.dimensions as { name: string }[] | undefined) ?? []).map((dimension) => dimension.name);
      if (state.noCustomDimension && asked.some((name) => name.startsWith('customEvent:')))
        return send(res, 400, { error: { message: 'Field customEvent:button_name is not a valid dimension.' } });
      const wanted = ((body.dimensions as { name: string }[] | undefined) ?? []).map((dimension) => dimension.name);
      const metric = ((body.metrics as { name: string }[] | undefined) ?? [])[0]?.name;
      const report = reports.find(
        (candidate) =>
          candidate.dimensions.join() === wanted.join() &&
          (candidate.metric ?? defaultMetric(candidate.dimensions)) === metric,
      );
      const rows = report?.rows ?? [];
      const offset = Number(body.offset ?? 0);
      const limit = Math.min(Number(body.limit ?? state.pageSize), state.pageSize);
      send(res, 200, {
        rows: rows
          .slice(offset, offset + limit)
          .map(([dimensions, value]) => ({
            dimensionValues: dimensions.map((v) => ({ value: v })),
            metricValues: [{ value: String(value) }],
          })),
        rowCount: rows.length,
      });
    })();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    url,
    requests,
    tokens,
    state,
    /** Lignes servies quand la requête demande ces dimensions, dans cet ordre, et cette métrique (sinon celle d'avant les durées). */
    serve: (dimensions: string[], rows: [string[], number][], metric?: string) =>
      void reports.push({ dimensions, metric, rows }),
    clear: () => void (reports.length = 0),
    stop: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}
