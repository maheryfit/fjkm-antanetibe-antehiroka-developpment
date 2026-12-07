// Outil à usage unique : convertit le contenu du prototype (fjkm-backoffice/src/seed.json) en données de seed typées.
// Rien n'est inventé ni retouché : textes, ordre et statuts restent ceux du prototype.
// Lancer : node apps/api/scripts/convert-prototype-content.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = JSON.parse(readFileSync(fileURLToPath(new URL('../../../fjkm-backoffice/src/seed.json', import.meta.url)), 'utf8'));
const target = fileURLToPath(new URL('../src/db/seed/content-data.ts', import.meta.url));

const years = (label) => {
  const found = String(label ?? '').match(/[0-9]{4}/g) ?? [];
  return { startYear: found[0] ? Number(found[0]) : null, endYear: found[1] ? Number(found[1]) : null };
};
const text = (value) => (value === '' || value === undefined ? null : value);
const common = (row) => ({ status: row.status, updatedAt: row.updatedAt });

const content = {
  persons: source.olona.map((row) => ({
    slug: row.id,
    name: row.name,
    roleLabel: text(row.role),
    groupSlug: row.group,
    yearsLabel: text(row.when),
    note: text(row.note),
    ...common(row),
  })),
  pastors: source.mpitandrina.map((row) => ({
    name: row.name,
    yearsLabel: text(row.years),
    ...years(row.years),
    isCurrent: Boolean(row.current),
    ...common(row),
  })),
  fiainana: source.fiainana.map((row) => ({ label: row.label, categorySlug: text(row.category), text: row.text, personSlugs: row.people ?? [], ...common(row) })),
  fiangonana: source.fiangonana.map((row) => ({ label: row.label, categorySlug: text(row.stage), text: row.text, personSlugs: row.people ?? [], ...common(row) })),
  departments: source.sampana.map((row) => ({
    slug: row.id,
    code: row.code,
    name: text(row.name),
    title: row.title,
    foundedYear: row.year ?? null,
    foundedText: text(row.founded),
    info: text(row.info),
    verses: row.verse ? [{ text: row.verse, ...(row.verseRef && { ref: row.verseRef }) }] : [],
    ...common(row),
  })),
  jubilees: source.jobily.map((row) => ({
    n: row.n,
    title: row.title,
    whenLabel: text(row.when),
    leadText: text(row.lead),
    facts: String(row.facts ?? '').split('\n').map((line) => line.trim()).filter(Boolean),
    ...common(row),
  })),
};

const header = `// Généré par apps/api/scripts/convert-prototype-content.mjs d'après fjkm-backoffice/src/seed.json : ne pas éditer à la main.
// Contenu historique de l'église tel que le prototype le fournit ; un texte absent reste absent.

type Status = 'draft' | 'published';
interface Base {
  status: Status;
  updatedAt: string;
}
export interface SeedPerson extends Base { slug: string; name: string; roleLabel: string | null; groupSlug: string; yearsLabel: string | null; note: string | null }
export interface SeedPastor extends Base { name: string; yearsLabel: string | null; startYear: number | null; endYear: number | null; isCurrent: boolean }
export interface SeedEntry extends Base { label: string; categorySlug: string | null; text: string; personSlugs: string[] }
export interface SeedDepartment extends Base { slug: string; code: string; name: string | null; title: string; foundedYear: number | null; foundedText: string | null; info: string | null; verses: { text: string; ref?: string }[] }
export interface SeedJubilee extends Base { n: number; title: string; whenLabel: string | null; leadText: string | null; facts: string[] }
export interface SeedContent {
  persons: SeedPerson[];
  pastors: SeedPastor[];
  fiainana: SeedEntry[];
  fiangonana: SeedEntry[];
  departments: SeedDepartment[];
  jubilees: SeedJubilee[];
}

export const CONTENT: SeedContent = `;
writeFileSync(target, `${header}${JSON.stringify(content, null, 2)};\n`);
console.log(Object.entries(content).map(([key, rows]) => `${key}: ${rows.length}`).join(', '));
