import { afterEach, describe, expect, it, vi } from 'vitest';
import { PublicApiError } from '../src/lib/api';

const connection = vi.fn(() => Promise.resolve());
vi.mock('next/server', () => ({ connection }));

afterEach(() => {
  vi.unstubAllEnvs();
  connection.mockClear();
});

const loadFrom = async (error: unknown) => {
  const { load } = await import('../src/lib/load');
  return load(() => Promise.reject(error));
};

describe('load', () => {
  it('rend la valeur reçue', async () => {
    const { load } = await import('../src/lib/load');
    await expect(load(() => Promise.resolve(42))).resolves.toBe(42);
  });
  it('transforme un 404 ou une langue refusée en page introuvable', async () => {
    await expect(loadFrom(new PublicApiError(404, 'NOT_FOUND'))).rejects.toMatchObject({ digest: expect.stringContaining('404') });
    await expect(loadFrom(new PublicApiError(422, 'LOCALE_NOT_ENABLED'))).rejects.toMatchObject({ digest: expect.stringContaining('404') });
    await expect(loadFrom(new PublicApiError(null, 'INVALID_PATH'))).rejects.toMatchObject({ digest: expect.stringContaining('404') });
  });
  it('laisse remonter une panne de l’API vers la page d’erreur', async () => {
    const down = new PublicApiError(null, 'UPSTREAM_UNAVAILABLE');
    await expect(loadFrom(down)).rejects.toBe(down);
    expect(connection).not.toHaveBeenCalled();
  });
  it('pendant le build, une panne rend la page dynamique au lieu de figer un état vide', async () => {
    vi.stubEnv('NEXT_PHASE', 'phase-production-build');
    await expect(loadFrom(new PublicApiError(null, 'UPSTREAM_UNAVAILABLE'))).rejects.toBeInstanceOf(PublicApiError);
    expect(connection).toHaveBeenCalledOnce();
  });
  it('ne masque pas une erreur de programmation', async () => {
    const bug = new TypeError('bug');
    await expect(loadFrom(bug)).rejects.toBe(bug);
  });
});
