// Outil à usage unique : table des anciens identifiants `#taona-<id>` du prototype (fjkm-antanetibe/src/timelines-data.js).
// Lancer : node apps/web/scripts/legacy-table.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { BUILTIN_ENTRIES } = await import(pathToFileURL(fileURLToPath(new URL('../../../fjkm-antanetibe/src/timelines-data.js', import.meta.url))).href);
const timeline = { b: 'building', h: 'town-church' };
const rows = Object.entries(BUILTIN_ENTRIES).flatMap(([key, entries]) =>
  entries.map((entry) => `  '${entry.id}': ${JSON.stringify({ timeline: timeline[key], label: entry.label, start: entry.text.slice(0, 40) })},`),
);
mkdirSync(fileURLToPath(new URL('../src/legacy/', import.meta.url)), { recursive: true });
writeFileSync(
  fileURLToPath(new URL('../src/legacy/table.ts', import.meta.url)),
  `// Généré par apps/web/scripts/legacy-table.mjs : ne pas éditer à la main.
// Une entrée est retrouvée par son libellé et le début de son texte (les identifiants changent d'une base à l'autre).
export const LEGACY_ENTRIES: Readonly<Record<string, { timeline: 'town-church' | 'building'; label: string; start: string }>> = {
${rows.join('\n')}
};
`,
);
console.log(rows.length);
