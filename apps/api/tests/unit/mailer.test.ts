import { describe, expect, it } from 'vitest';
import { smtpOptions } from '../../src/lib/mailer.js';
import { testConfig } from '../helpers/config.js';

describe('transport SMTP', () => {
  const relay = { SMTP_HOST: 'smtp.relay.test', SMTP_PORT: '587', SMTP_USER: 'login', SMTP_PASSWORD: 'test-only-key' };

  it('exige le chiffrement avant d’envoyer des identifiants', () => {
    expect(smtpOptions(testConfig(relay))).toMatchObject({ secure: false, requireTLS: true, auth: { user: 'login' } });
  });
  it('laisse un serveur local sans identifiants tel quel', () => {
    const options = smtpOptions(testConfig());
    expect(options).not.toHaveProperty('requireTLS');
    expect(options).not.toHaveProperty('auth');
  });
});
