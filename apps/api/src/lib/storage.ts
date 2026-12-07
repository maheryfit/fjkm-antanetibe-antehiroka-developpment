import { mkdir, rm, writeFile } from 'node:fs/promises';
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
