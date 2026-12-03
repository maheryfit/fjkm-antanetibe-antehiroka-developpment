// Exporte les données réelles du site public (olona, mpitandrina, frises, sampana, jobily) vers src/seed.json.
// Usage : node scripts/export-seed.mjs ../fjkm-antanetibe
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const root = resolve(process.argv[2] || "../fjkm-antanetibe");
const imp = (f) => import(pathToFileURL(resolve(root, "src", f)).href);
const store = await imp("store.js");
const { jobilee } = await imp("jobily-data.js");
const { stages } = await imp("content.js");
const now = Date.now();
const day = 86400000;
const stamp = (i) => new Date(now - (3 + ((i * 37) % 120)) * day).toISOString();
const sts = (i) => (i % 11 === 7 ? "draft" : "published");
const groups = store.getOlonaGroups().filter((g) => g.kind !== "list");
const groupTitle = Object.fromEntries(groups.map((g) => [g.id, g.title]));
const seed = {
  groups: groups.map((g) => ({ id: g.id, title: g.title })),
  stages: stages.map((s, i) => ({ id: `s${i}`, label: s.label })),
  olona: groups.flatMap((g) => g.people).map((p, i) => ({
    id: p.id, name: p.name, role: p.role, group: store.getPerson(p.id)?.group || "", when: p.when || "", note: p.note || "", images: p.photo ? 1 : 0, status: sts(i), updatedAt: stamp(i), author: i % 3 ? "Fitahiana Mahery" : "Rasoa Hanitra",
  })),
  mpitandrina: store.getPastors().map((p, i) => ({ id: p.id, name: p.name, years: p.years, current: !!p.current, images: p.photo ? 1 : 0, status: "published", updatedAt: stamp(i + 3), author: "Fitahiana Mahery" })),
  fiainana: store.getEntries("h").map((e, i) => ({ id: e.id, label: e.label, category: e.category, text: e.text, people: e.people, images: e.images.length, status: sts(i + 2), updatedAt: stamp(i + 5), author: i % 4 ? "Fitahiana Mahery" : "Rasoa Hanitra" })),
  fiangonana: store.getEntries("b").map((e, i) => ({ id: e.id, label: e.label, stage: e.category, text: e.text, people: e.people, images: e.images.length, status: sts(i + 4), updatedAt: stamp(i + 9), author: "Fitahiana Mahery" })),
  sampana: store.getSampana().map((m, i) => ({ id: m.id, code: m.code, name: m.name || "", title: m.title || m.code, year: m.year, founded: m.founded || "", info: m.info || "", verse: (m.verses[0]?.text || ""), verseRef: m.verses[0]?.ref || "", images: m.photos.length, status: "published", updatedAt: stamp(i + 1), author: "Rasoa Hanitra" })),
  jobily: jobilee.map((j, i) => ({ id: `j${j.id}`, n: j.n, title: j.title, when: j.when, lead: j.lead, facts: (j.facts || []).join("\n"), images: Object.values(j.gallery || {}).flat?.().length || 0, status: "published", updatedAt: stamp(i + 2), author: "Fitahiana Mahery" })),
};
writeFileSync(resolve("src/seed.json"), JSON.stringify(seed));
console.log(Object.fromEntries(Object.entries(seed).map(([k, v]) => [k, v.length])));
