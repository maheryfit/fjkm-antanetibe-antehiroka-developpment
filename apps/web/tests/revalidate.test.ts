import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubEnv, testEnv } from './helpers';

const revalidateTag = vi.fn();
vi.mock('next/cache', () => ({ revalidateTag }));

const SECRET = 'test-only-secret-value';
const post = async (body: unknown, authorization?: string) => {
  const { POST } = await import('../src/app/api/revalidate/route');
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (authorization !== undefined) headers.authorization = authorization;
  return POST(new Request('http://web.test/api/revalidate', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) }));
};

beforeEach(() => {
  revalidateTag.mockReset();
  stubEnv({ ...testEnv('http://api.test/api/v1'), REVALIDATE_SECRET: SECRET });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('webhook de revalidation', () => {
  it('invalide chaque étiquette avec le bon secret, sans rien renvoyer', async () => {
    const res = await post({ tags: ['persons', 'persons:fr', 'timeline:town-church'] }, `Bearer ${SECRET}`);
    expect([res.status, await res.text()]).toEqual([204, '']);
    expect(revalidateTag.mock.calls.map((call) => call[0])).toEqual(['persons', 'persons:fr', 'timeline:town-church']);
  });
  it.each([[undefined], ['Bearer faux'], [`Bearer ${SECRET.slice(0, 5)}`], [`Bearer ${SECRET}x`], [SECRET], ['Bearer '], ['Basic abc']])('refuse « %s » avec 401', async (header) => {
    const res = await post({ tags: ['persons'] }, header);
    expect(res.status).toBe(401);
    expect(await res.text()).toBe('');
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it.each([[{ tags: ['Persons'] }], [{ tags: ['a b'] }], [{ tags: ['x:'] }], [{ tags: [] }], [{ tags: 'persons' }], [{ tags: ['persons'], extra: 1 }], [{ tags: Array.from({ length: 51 }, () => 'persons') }]])('refuse un corps invalide avec 422', async (body) => {
    expect((await post(body, `Bearer ${SECRET}`)).status).toBe(422);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it('refuse un corps qui n’est pas du JSON', async () => {
    expect((await post('pas du json', `Bearer ${SECRET}`)).status).toBe(400);
  });
  it('ne dit jamais pourquoi il refuse', async () => {
    const wrong = await (await post({ tags: ['persons'] }, 'Bearer faux')).text();
    const missing = await (await post({ tags: ['persons'] })).text();
    expect([wrong, missing]).toEqual(['', '']);
  });
});
