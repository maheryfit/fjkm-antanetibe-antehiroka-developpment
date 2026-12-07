import nodemailer from 'nodemailer';
import type { Config } from '../config/env.js';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

const TIMEOUT_MS = 10_000;

export function smtpOptions(config: Config) {
  const { host, port, secure, user, password } = config.mail;
  return {
    host,
    port,
    secure,
    connectionTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
    // Avec des identifiants, jamais en clair : sans TLS dès la connexion, STARTTLS devient obligatoire.
    ...(user && { auth: { user, pass: password ?? '' }, ...(!secure && { requireTLS: true }) }),
  };
}

export function smtpMailer(config: Config): Mailer {
  const transport = nodemailer.createTransport(smtpOptions(config));
  return {
    async send(mail) {
      await transport.sendMail({ from: config.mail.from, ...mail });
    },
  };
}
