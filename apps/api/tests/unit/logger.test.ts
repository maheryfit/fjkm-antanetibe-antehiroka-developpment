import { describe, expect, it } from 'vitest';
import { createLogger } from '../../src/lib/logger.js';
import { testConfig } from '../helpers/config.js';

describe('journaux', () => {
  it('masque cookies, mots de passe et jetons', () => {
    const lines: string[] = [];
    const logger = createLogger(testConfig({ LOG_LEVEL: 'info' }), { write: (line: string) => void lines.push(line) });
    logger.info({
      req: { headers: { cookie: 'c=cookie-secret', authorization: 'Bearer bearer-secret' } },
      user: { password: 'p-secret', passwordHash: 'h-secret', token: 't-secret' },
      password: 'root-secret',
    });
    const output = lines.join('');
    for (const secret of ['cookie-secret', 'bearer-secret', 'p-secret', 'h-secret', 't-secret', 'root-secret']) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain('[masqué]');
  });
});
