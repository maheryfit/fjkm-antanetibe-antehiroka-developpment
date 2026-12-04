import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseAccountArgs } from '../../src/cli/args.js';

describe('arguments des commandes', () => {
  it('lit l’e-mail et le nom', () => {
    expect(parseAccountArgs(['--email', 'a@example.test', '--name', 'A B'])).toEqual({ email: 'a@example.test', name: 'A B' });
  });
  it('refuse un mot de passe en argument', () => {
    expect(() => parseAccountArgs(['--email', 'a@example.test', '--password', 'x'])).toThrow(/password/);
  });
});

describe('paquets partagés', () => {
  it('les messages s’importent avec Node seul, comme en production', () => {
    const script = "const m = await import('@fjkm/i18n'); console.log(m.loadMessages('fr').common.appName)";
    const out = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      encoding: 'utf8',
    });
    expect(out.trim()).toBe('FJKM Antanetibe Fitiavana');
  });
});
