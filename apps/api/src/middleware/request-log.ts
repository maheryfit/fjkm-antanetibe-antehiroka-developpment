import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';

/** Une ligne par requête, sans en-têtes ni chaîne de requête (ils peuvent porter des secrets). */
export const requestLog = (logger: Logger) =>
  pinoHttp({
    logger,
    genReqId: (_req: IncomingMessage, res: ServerResponse) => String(res.getHeader('x-request-id')),
    customAttributeKeys: { responseTime: 'durationMs' },
    customProps: (_req: IncomingMessage, res: ServerResponse) => ({ requestId: res.getHeader('x-request-id') }),
    serializers: {
      req: (req: { method: string; url: string }) => ({ method: req.method, path: req.url.split('?')[0] }),
      res: (res: { statusCode: number }) => ({ status: res.statusCode }),
    },
  });
