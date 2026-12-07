import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { isBuildPhase } from '../config/phase';
import { PublicApiError } from './api';

/**
 * Lecture d'une page : absent ⇒ 404 ; API en panne ⇒ page d'erreur (ou, pendant le build, page rendue à la demande :
 * on ne fige jamais un état vide dans le HTML). Toute autre erreur est un bogue et remonte telle quelle.
 */
export async function load<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof PublicApiError) {
      if (error.status === 404 || error.code === 'LOCALE_NOT_ENABLED' || error.code === 'INVALID_PATH') notFound();
      if (isBuildPhase()) await connection();
    }
    throw error;
  }
}
