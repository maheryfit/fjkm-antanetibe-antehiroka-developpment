import type { Mail, Mailer } from '../../src/lib/mailer.js';

/** Courrier gardé en mémoire ; `failWith` simule une panne SMTP. */
export function memoryMailer() {
  const sent: Mail[] = [];
  let failure: Error | undefined;
  return {
    sent,
    failWith: (error: Error) => void (failure = error),
    send: async (mail: Mail) => {
      if (failure) throw failure;
      sent.push(mail);
    },
  } satisfies Mailer & { sent: Mail[]; failWith: (error: Error) => void };
}
