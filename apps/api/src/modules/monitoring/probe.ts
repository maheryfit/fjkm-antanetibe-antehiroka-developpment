import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { connect } from 'node:tls';
import { MS_PER_DAY } from '@fjkm/contracts';

/** Accès réseau des vérifications. Les cibles viennent de la configuration, jamais d'une saisie. */
export interface Probes {
  http(url: string, timeoutMs: number): Promise<{ httpStatus: number; responseMs: number }>;
  dns(host: string, timeoutMs: number): Promise<{ responseMs: number }>;
  /** Jours avant expiration ; `null` si le certificat n'a pas pu être lu. */
  certificateDaysLeft(url: string, timeoutMs: number, now: Date): Promise<number | null>;
}

const since = (started: number) => Math.round(performance.now() - started);

export const networkProbes: Probes = {
  async http(url, timeoutMs) {
    const started = performance.now();
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' });
    const responseMs = since(started);
    await response.body?.cancel();
    return { httpStatus: response.status, responseMs };
  },

  async dns(host, timeoutMs) {
    const started = performance.now();
    const expired = delay(timeoutMs, undefined, { ref: false }).then(() => {
      throw new DOMException('DNS lookup timed out', 'TimeoutError');
    });
    await Promise.race([lookup(host), expired]);
    return { responseMs: since(started) };
  },

  // La vérification du certificat reste active : un certificat refusé se voit déjà comme une panne HTTP.
  certificateDaysLeft(url, timeoutMs, now) {
    const { hostname, port } = new URL(url);
    return new Promise((resolve) => {
      const socket = connect({ host: hostname, port: Number(port || 443), ...(isIP(hostname) === 0 && { servername: hostname }), timeout: timeoutMs }, () => {
        const validTo = Date.parse(socket.getPeerCertificate().valid_to);
        socket.destroy();
        resolve(Number.isNaN(validTo) ? null : Math.floor((validTo - now.getTime()) / MS_PER_DAY));
      });
      socket.on('timeout', () => {
        socket.destroy();
        resolve(null);
      });
      socket.on('error', () => resolve(null));
    });
  },
};
