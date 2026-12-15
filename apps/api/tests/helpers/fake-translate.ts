import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeTranslateRequest {
  from: string;
  to: string;
  text: string;
}

/**
 * Faux point d'accès de traduction : un vrai serveur HTTP local qui parle comme Google Traduction
 * (`POST /translate_a/single` → `[[[traduction, original, …]], null, langue]`). Aucun test n'appelle le vrai service.
 */
export async function startFakeTranslate() {
  const requests: FakeTranslateRequest[] = [];
  const state = {
    status: 200,
    /** Remplace la traduction : par défaut « <langue> : <texte> », qui garde les marqueurs et les nombres. */
    translate: (text: string, to: string): string => `${to}: ${text}`,
  };
  const server: Server = createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => (raw += chunk.toString()));
    req.on('end', () => {
      const url = new URL(req.url ?? '/', 'http://local');
      const text = new URLSearchParams(raw).get('q') ?? '';
      const to = url.searchParams.get('tl') ?? '';
      requests.push({ from: url.searchParams.get('sl') ?? '', to, text });
      res.statusCode = state.status;
      res.setHeader('content-type', 'application/json');
      res.end(state.status === 200 ? JSON.stringify([[[state.translate(text, to), text, null, null, 3]], null, 'mg']) : '{}');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    state,
    reset() {
      requests.length = 0;
      state.status = 200;
      state.translate = (text, to) => `${to}: ${text}`;
    },
    stop: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
