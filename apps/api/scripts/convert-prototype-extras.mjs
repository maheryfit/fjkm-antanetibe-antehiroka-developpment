// Outil à usage unique : reprend du prototype de la landing (fjkm-antanetibe/src) ce que le contenu de seed du back office
// ne contenait pas : pages détaillées des sampana (blocs), photos (sampana, frises, olona, mpitandrina, jobily), textes
// des groupes d'olona et compléments des jobily. Textes inchangés, malgaches seulement. Les photos sont référencées par
// leur chemin dans fjkm-antanetibe/public (vérifié ici : un fichier manquant arrête l'outil).
// Lancer : node apps/api/scripts/convert-prototype-extras.mjs
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../../../fjkm-antanetibe/', import.meta.url);
const load = (path) => import(pathToFileURL(fileURLToPath(new URL(path, root))).href);
const { sampanaPages } = await load('src/sampana-data.js');
const { BUILTIN_ENTRIES } = await load('src/timelines-data.js');
const { olonaGroups } = await load('src/olona-data.js');
const { jobilee } = await load('src/jobily-data.js');
const { pastors, jubilee } = await load('src/content.js');

const photos = [];
const add = (owner, file, alt, caption) => {
  if (!existsSync(fileURLToPath(new URL(`public/${file}`, root)))) throw new Error(`photo absente : ${file}`);
  photos.push({ owner, file, alt, caption: caption || null });
};
const ext = (name) => (/[.][a-z]+$/.test(name) ? name : `${name}.jpg`);
const lines = (value) => (Array.isArray(value) ? value.join('\n') : value);

// Sampana : blocs (p et after deviennent des textes à lignes) et photos.
const departmentBlocks = {};
for (const page of sampanaPages) {
  departmentBlocks[page.slug] = page.blocks.map((block) => ({
    h: block.h,
    ...(block.p && { p: lines(block.p) }),
    ...(block.kv && { kv: block.kv }),
    ...(block.ul && { ul: block.ul }),
    ...(block.after && { after: lines(block.after) }),
  }));
  for (const photo of page.photos ?? []) {
    add({ type: 'department', key: page.slug }, `images/sampana/${ext(photo.f)}`, `Sary avy amin’ny sampana ${page.code}${photo.cap ? `: ${photo.cap}` : ''}`, photo.cap);
  }
}

// Frises : « b » est la frise du bâtiment, « h » celle de la ville et de l'église.
const timelineOf = { b: 'building', h: 'town-church' };
for (const [key, entries] of Object.entries(BUILTIN_ENTRIES)) {
  for (const entry of entries) {
    for (const image of entry.images) add({ type: 'timeline_entry', key: entry.text, timeline: timelineOf[key] }, image.src, image.alt || image.cap || entry.label, image.cap);
  }
}

// Olona (photos) et textes des groupes ; mpitandrina (photos).
for (const group of olonaGroups) for (const person of group.people ?? []) if (person.photo) add({ type: 'person', key: person.name }, `images/olona/${ext(person.photo.f)}`, person.photo.cap, person.photo.cap);
for (const pastor of pastors) if (pastor.img) add({ type: 'pastor', key: pastor.name }, `images/${ext(pastor.img)}`, pastor.name, null);
const olona = olonaGroups.map(({ id, title, lead, kind, items }) => ({ id, title, ...(lead && { lead }), ...(kind && { kind }), ...(items && { items }) }));

// Jobily : photos (celles du jubilé 150 de la page d'accueil d'abord, puis la galerie) et compléments.
const jubilees = {};
for (const item of jobilee) {
  const extra = {};
  if (item.committee?.length) extra.committee = item.committee;
  if (item.message) extra.message = item.message;
  if (item.verse) extra.verse = item.verse;
  if (item.n === 150) for (const photo of jubilee.photos) add({ type: 'jubilee', key: 150 }, `images/${ext(photo.src)}`, photo.alt, photo.cap);
  const galleries = [];
  for (const group of item.gallery ?? []) {
    for (const photo of group.photos) add({ type: 'jubilee', key: item.n }, `images/jobily/${ext(photo.f)}`, photo.cap || group.h, photo.cap);
    galleries.push({ h: group.h, photos: group.photos.length });
  }
  if (galleries.length) extra.galleries = item.n === 150 ? [{ h: '', photos: jubilee.photos.length }, ...galleries] : galleries;
  if (Object.keys(extra).length) jubilees[item.n] = extra;
}

const header = `// Généré par apps/api/scripts/convert-prototype-extras.mjs d'après fjkm-antanetibe/src : ne pas éditer à la main.
// Compléments du contenu historique (pages des sampana, photos, textes des groupes d'olona, compléments des jobily), en malgache seulement.

export const EXTRAS = `;
const data = { departmentBlocks, photos, olona, jubilees };
writeFileSync(fileURLToPath(new URL('../src/db/seed/extras-data.ts', import.meta.url)), `${header}${JSON.stringify(data, null, 2)} as const;\n`);
console.log(`blocs ${Object.values(departmentBlocks).flat().length} · photos ${photos.length} · groupes ${olona.length} · jobily ${Object.keys(jubilees).join(',')}`);
