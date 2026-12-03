// Source unique des frises : données intégrées + ajouts faits depuis l'interface « Fitantanana ».
//
// Modèle commun à TOUTES les frises
//   Frise  : { id, title, back, layout:"stage"|"list", categoryLabel, categories:[{id,label}], intro?, maxText? (longueur max d'une description saisie), custom? }
//   Entrée : { id, label, category, text, people:[idOlona], images:[{src,alt?,cap?,w?,h?}], facts:[[clé,valeur]], stage? }
//   Olona  : { id, name, role, when, note?, photo?, group? }   (photo : {f,cap} intégrée, ou {src,cap} ajoutée)
//   Mpitandrina : { id, name, years, photo?: {src,cap?}, current? }
//   Sampana : { id (slug), code, name?, title, year, info, founded, blocks:[{h,p?,kv?,ul?,after?}], verses:[{text,ref?}], photos:[{src,cap?,w?,h?}] }
// Chaque élément intégré peut être corrigé : la correction est gardée à part (edits["genre:id"]) et ne remplace jamais la donnée d'origine.
import { stages, pastors as BASE_PASTORS, sampana as BASE_LEDGER } from "./content.js";
import { sampanaPages } from "./sampana-data.js";
import { BUILTIN_ENTRIES } from "./timelines-data.js";
import { olonaGroups, allPeople } from "./olona-data.js";
import { uid } from "./ids.js";

const TAGS = [
  { id: "tanana", label: "Tànana" },
  { id: "finoana", label: "Finoana" },
  { id: "mpitandrina", label: "Mpitandrina" },
  { id: "fiainam-piangonana", label: "Fiainam-piangonana" },
];

const BUILTIN_TIMELINES = [
  { id: "b", title: "Ny tantaran’ny fiangonana", back: "#frise", layout: "stage", categoryLabel: "Dingana", categories: stages.map((s, i) => ({ id: `s${i}`, label: s.label })) },
  { id: "h", title: "Ny fiainan’ny tanàna sy ny fiangonana", back: "#tantara", layout: "list", categoryLabel: "Sokajy", categories: TAGS, maxText: 300 },
];

/* ------------------------- ajouts de l'utilisateur ------------------------- */
const KEY = "fjkm.custom.v1";
const empty = () => ({ v: 1, timelines: [], entries: [], people: [], pastors: [], sampana: [], edits: {} });
let memory = null; // si le stockage du navigateur est indisponible, on garde les ajouts le temps de la session
let overlay = null;
let dirty = false;

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && o.v === 1) return { ...empty(), ...o };
    }
  } catch {
    /* stockage indisponible */
  }
  return memory || empty();
}
const ov = () => (overlay ||= read());

/** enregistre une modification ; renvoie {ok} ou {ok:false, reason} */
export function change(fn) {
  const next = JSON.parse(JSON.stringify(ov()));
  fn(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    memory = null;
  } catch (e) {
    const quota = e && (e.name === "QuotaExceededError" || e.code === 22);
    if (quota) return { ok: false, reason: "quota" };
    memory = next; // pas de stockage : mode session
  }
  overlay = next;
  dirty = true;
  merged = null;
  return { ok: true };
}
export const takeDirty = () => {
  const d = dirty;
  dirty = false;
  return d;
};
export const storageSize = () => JSON.stringify(ov()).length;
export const exportData = () => JSON.stringify(ov(), null, 1);
export function importData(text) {
  let o;
  try {
    o = JSON.parse(text);
  } catch {
    return { ok: false, reason: "json" };
  }
  if (!o || o.v !== 1 || !Array.isArray(o.timelines) || !Array.isArray(o.entries) || !Array.isArray(o.people)) return { ok: false, reason: "format" };
  return change((n) => Object.assign(n, { timelines: o.timelines, entries: o.entries, people: o.people, pastors: o.pastors || [], sampana: o.sampana || [], edits: o.edits || {} }));
}
export const resetData = () => change((n) => Object.assign(n, empty()));

/* ------------------------- vue fusionnée ------------------------- */
// insère les ajouts dans une liste déjà triée, d'après une clé numérique (sans clé : à la fin)
function sorted(base, extra, key) {
  const list = [...base];
  for (const x of extra) {
    const k = key(x);
    let at = list.length;
    if (k !== null && !Number.isNaN(k)) {
      at = 0;
      list.forEach((y, i) => {
        const ky = key(y);
        if (ky !== null && ky <= k) at = i + 1;
      });
    }
    list.splice(at, 0, x);
  }
  return list;
}
const withEdit = (kind, rec) => {
  const e = ov().edits[`${kind}:${rec.id}`];
  return e ? { ...rec, ...e, id: rec.id, edited: true } : rec;
};
const firstYear = (label) => {
  const m = String(label).match(/\d{4}/);
  return m ? Number(m[0]) : null;
};
let merged = null;

function build() {
  const o = ov();
  const timelines = [...BUILTIN_TIMELINES, ...o.timelines.map((t) => ({ layout: "list", categoryLabel: "Sokajy", categories: [], maxText: 300, ...t, back: `#tl-${t.id}`, custom: true }))];
  const entries = {};
  for (const tl of timelines) {
    const list = (BUILTIN_ENTRIES[tl.id] || []).map((e) => withEdit("entry", { ...e }));
    // clé de tri : première année du libellé, sinon celle de l'entrée précédente
    let key = -Infinity;
    const keys = list.map((e) => (key = firstYear(e.label) ?? key));
    for (const c of o.entries.filter((x) => x.tl === tl.id)) {
      const k = firstYear(c.label);
      let at = list.length;
      if (k !== null) {
        at = 0;
        keys.forEach((kk, i) => {
          if (kk <= k) at = i + 1;
        });
      }
      list.splice(at, 0, { facts: [], people: [], images: [], category: "", ...c, custom: true });
      keys.splice(at, 0, k ?? (keys[at - 1] ?? -Infinity));
    }
    if (tl.layout === "stage") {
      let st = -1;
      for (const e of list) {
        const m = /^s(\d+)$/.exec(e.category || "");
        if (m) e.stage = Number(m[1]);
        else if (e.stage === undefined) e.stage = st;
        st = e.stage;
      }
    }
    entries[tl.id] = list;
  }
  const customPeople = o.people.map((p) => ({ ...p, custom: true }));
  const basePeople = allPeople.map((p) => withEdit("person", p));
  const people = new Map([...basePeople, ...customPeople].map((p) => [p.id, p]));
  const groups = olonaGroups.map((g) =>
    g.kind === "list" ? g : { ...g, people: [...g.people.map((p) => withEdit("person", p)), ...customPeople.filter((c) => c.group === g.id)] }
  );
  const lone = customPeople.filter((c) => !olonaGroups.some((g) => g.id === c.group));
  if (lone.length) groups.push({ id: "nampiana", title: "Olona nampiana", lead: "Ireo olona nampidirina avy ao amin’ny Fitantanana.", people: lone });
  const pastors = sorted(
    BASE_PASTORS.map((p, i) => withEdit("pastor", { id: `m${i}`, name: p.name, years: p.years, current: !!p.current, photo: p.img ? { src: `images/${p.img}.jpg` } : null })),
    o.pastors.map((p) => ({ ...p, custom: true })),
    (p) => firstYear(p.years)
  );
  const lastCurrent = pastors.map((p) => !!p.current).lastIndexOf(true);
  pastors.forEach((p, i) => (p.current = i === lastCurrent));
  const sampana = sorted(
    BASE_LEDGER.map((m) => {
      const pg = sampanaPages.find((x) => x.code === m.code);
      return withEdit("sampana", {
        id: pg.slug, code: m.code, name: m.name, title: pg.title, year: m.year, info: m.info, founded: pg.founded, blocks: pg.blocks,
        verses: pg.verses || (pg.verse ? [pg.verse] : []),
        photos: pg.photos.map((ph) => ({ src: `images/sampana/${ph.f}.jpg`, cap: ph.cap || "" })),
      });
    }).sort((a, b) => a.year - b.year),
    o.sampana.map((x) => ({ ...x, custom: true })),
    (x) => Number(x.year)
  );
  const where = new Map(); // id entrée -> { tl, index }
  Object.entries(entries).forEach(([tl, list]) => list.forEach((e, index) => where.set(e.id, { tl, index })));
  return { timelines, entries, customPeople, people, groups, pastors, sampana, where };
}
const view = () => (merged ||= build());

export const getTimelines = () => view().timelines;
export const getTimeline = (id) => view().timelines.find((t) => t.id === id);
export const getEntries = (tlId) => view().entries[tlId] || [];
export const getCustomPeople = () => view().customPeople;
export const getOlonaGroups = () => view().groups;
export const getPastors = () => view().pastors;
export const getSampana = () => view().sampana;
export const getSampanaBySlug = (slug) => view().sampana.find((x) => x.id === slug);
export const getPerson = (id) => view().people.get(id);
export const allPersons = () => [...view().people.values()];

/** { tl, entry, index, list } pour un id d'entrée, ou null */
// anciens identifiants fusionnés dans une autre entrée (les liens déjà partagés continuent de marcher)
const ALIASES = { h24: "h25" };
export function findEntry(id) {
  id = ALIASES[id] || id;
  const w = view().where.get(id);
  if (!w) return null;
  const list = getEntries(w.tl);
  return { tl: getTimeline(w.tl), entry: list[w.index], index: w.index, list };
}

/** photo d'une personne : { src, cap } (intégrée ou ajoutée) */
export const personPhoto = (p) => (p.photo ? (p.photo.src ? { src: p.photo.src, cap: p.photo.cap || p.name } : { src: `images/olona/${p.photo.f}.jpg`, cap: p.photo.cap }) : null);

export const categoryLabel = (tl, id) => tl.categories.find((c) => c.id === id)?.label || "";

/** entrées (toutes frises) qui citent une personne */
export function entriesOfPerson(id) {
  const out = [];
  for (const tl of getTimelines()) getEntries(tl.id).forEach((e) => e.people.includes(id) && out.push({ tl, entry: e }));
  return out;
}

/** page-année pour un millésime : frise de la construction d'abord, puis les autres */
export function entryForYear(token) {
  for (const tl of getTimelines()) {
    const e = getEntries(tl.id).find((x) => (String(x.label).match(/\d{4}/g) || []).includes(token));
    if (e) return { tl, entry: e };
  }
  return null;
}

export { olonaGroups, uid };
