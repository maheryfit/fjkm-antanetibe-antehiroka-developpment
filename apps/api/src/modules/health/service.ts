import { AppError } from '../../lib/errors.js';

/** Échoue en NOT_READY si la base refuse ou ne répond pas dans le délai. */
export async function assertReady(checkDb: () => Promise<void>, timeoutMs: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const expired = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('délai dépassé')), timeoutMs);
  });
  try {
    await Promise.race([checkDb(), expired]);
  } catch (cause) {
    throw new AppError('NOT_READY', { cause });
  } finally {
    clearTimeout(timer);
  }
}
