import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Écrit des fichiers neufs ; si l'un échoue, aucun ne reste. */
export async function saveFiles(folder: string, files: { name: string; data: Buffer }[]): Promise<void> {
  await mkdir(folder, { recursive: true });
  try {
    for (const file of files) await writeFile(join(folder, file.name), file.data, { flag: 'wx' });
  } catch (error) {
    await removeFiles(folder, files.map((file) => file.name));
    throw error;
  }
}

export async function removeFiles(folder: string, names: string[]): Promise<void> {
  await Promise.all(names.map((name) => rm(join(folder, name), { force: true })));
}

/** Supprime une photo et toutes ses variantes (`<nom>.webp`, `<nom>-<largeur>.webp`), quelle que soit la configuration d'origine. */
export async function removeMediaFiles(folder: string, id: string): Promise<number> {
  const names = (await readdir(folder).catch(() => [] as string[])).filter(
    (name) => name === `${id}.webp` || (name.startsWith(`${id}-`) && name.endsWith('.webp')),
  );
  await removeFiles(folder, names);
  return names.length;
}
