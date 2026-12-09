// Outil à usage unique : copie les textes éditoriaux fixes du prototype (fjkm-antanetibe/src/content.js) en données de seed.
// Textes inchangés, malgaches seulement. Les références à des fichiers d'image du prototype (img, img2, src, photos) sont écartées :
// ces fichiers n'existent pas dans le stockage de l'API. Lancer : node apps/api/scripts/convert-prototype-site.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';

const source = await import(pathToFileURL(fileURLToPath(new URL('../../../fjkm-antanetibe/src/content.js', import.meta.url))).href);
const isImageKey = (key) => /^img[0-9]*$/.test(key) || key === 'src' || key === 'photos';
const clean = (value) =>
  Array.isArray(value)
    ? value.map(clean)
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).filter(([key]) => !isImageKey(key)).map(([key, inner]) => [key, clean(inner)]))
      : value;

// Chapeau écrit directement dans la page du prototype (index.html) : repris tel quel, et vérifié.
const daughtersLead = '“Rehefa tsy manorina isika FJKM dia manorina ny hafa.” Tsy fisaraham-bazana fa fitomboan’ny sehatry ny fitoriana ny filazantsara.';
const page = readFileSync(fileURLToPath(new URL('../../../fjkm-antanetibe/index.html', import.meta.url)), 'utf8');
if (!page.includes(daughtersLead)) throw new Error('le chapeau des églises filles a changé dans index.html');

const data = {
  profile: clean(source.site),
  narrative: clean({ village: source.village, stages: source.stages, chantier: source.chantier, daughters: { lead: daughtersLead, ...source.daughters }, jubilee: source.jubilee }),
};
const header = `// Généré par apps/api/scripts/convert-prototype-site.mjs d'après fjkm-antanetibe/src/content.js : ne pas éditer à la main.
// Textes fixes de la landing, en malgache seulement (ni éditables ni traduits en v1).

export const SITE = `;
writeFileSync(fileURLToPath(new URL('../src/db/seed/site-data.ts', import.meta.url)), `${header}${JSON.stringify(data, null, 2)} as const;\n`);
console.log(Object.keys(data.narrative).join(', '));
