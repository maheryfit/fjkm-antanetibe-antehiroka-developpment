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

export function smtpMailer(config: Config): Mailer {
  const { host, port, secure, user, password, from } = config.mail;
  const transport = nodemailer.createTransport({
    host,
    port,
    secure,
    connectionTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
    ...(user && { auth: { user, pass: password ?? '' } }),
  });
  return {
    async send(mail) {
      await transport.sendMail({ from, ...mail });
    },
  };
}
