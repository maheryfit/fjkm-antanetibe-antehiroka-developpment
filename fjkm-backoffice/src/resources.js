import seed from "./seed.json";
import { esc, h, $, $$, fmtDate, slug, toast, confirmDialog, nf } from "./util.js";
import { DEFAULT_ROLES } from "./modules.js";

const KEY = "fjkm.bo.v1";
export let USER = "Fitahiana Mahery";
export let USER_EMAIL = "fitahiana@fjkm-antanetibe.mg";
export function setCurrentUser(u) { USER = u.name; USER_EMAIL = u.email; }
const SL_DEFAULT = { published: "Navoaka", draft: "Volavolana" };
const SEED_USERS = [
  { id: "u1", name: "Fitahiana Mahery", email: "fitahiana@fjkm-antanetibe.mg", role: "admin", lastLogin: "2026-12-02T08:41:00", status: "published", updatedAt: "2026-09-02T09:00:00", author: "Fitahiana Mahery" },
  { id: "u2", name: "Rasoa Hanitra", email: "rasoa@fjkm-antanetibe.mg", role: "editor", lastLogin: "2026-12-01T17:12:00", status: "published", updatedAt: "2026-09-04T10:00:00", author: "Fitahiana Mahery" },
  { id: "u3", name: "Tsiory Andry", email: "tsiory@fjkm-antanetibe.mg", role: "editor", lastLogin: "2026-11-27T19:03:00", status: "published", updatedAt: "2026-10-11T10:00:00", author: "Fitahiana Mahery" },
  { id: "u4", name: "Miora Rakoto", email: "miora.rakoto@fjkm-antanetibe.mg", role: "viewer", lastLogin: "2026-11-15T07:30:00", status: "published", updatedAt: "2026-10-20T10:00:00", author: "Fitahiana Mahery" },
  { id: "u5", name: "Naivo Rabe", email: "naivo.rabe@example.org", role: "viewer", lastLogin: "", status: "draft", updatedAt: "2026-11-25T10:00:00", author: "Fitahiana Mahery" },
];
export const SEED_PLACES = [
  { id: "p-fiangonana", name: "FJKM Antanetibe Fitiavana", type: "church", address: "Antehiroka, Antananarivo, Madagasikara", lat: -18.85, lng: 47.483, hours: "Alahady 08:00 · Alakamisy 18:00", notes: "Toerana ohatra (ivon’ny kaominina Antehiroka). Ovay araka ny tena toerana.", main: true, status: "draft" },
  { id: "p-parking", name: "Fiantsonana fiara", type: "parking", address: "Eo akaikin’ny fiangonana", lat: -18.8503, lng: 47.4836, hours: "", notes: "", main: false, status: "draft" },
];
const roleName = (id) => (load().roles.find((r) => r.id === id)?.name) || id;
const activeAdmins = () => load().mpampiasa.filter((u) => u.role === "admin" && u.status === "published").length;
const CATS = { tanana: "Tanàna", finoana: "Finoana", "fiainam-piangonana": "Fiainam-piangonana", mpitandrina: "Mpitandrina" };
const opt = (o) => Object.entries(o).map(([value, label]) => ({ value, label }));
const GROUPS = seed.groups.map((g) => ({ value: g.id, label: g.title }));
const STAGES = [{ value: "", label: "— Tsy misy" }, ...seed.stages.map((s) => ({ value: s.id, label: s.label }))];
const label = (list, v) => list.find((o) => o.value === v)?.label || "—";
const clip = (s, n = 90) => (s && s.length > n ? s.slice(0, n).trimEnd() + "…" : s || "—");
const imgs = (r) => (r.photos?.length || 0) + (typeof r.images === "number" ? r.images : 0);

export const RESOURCES = {
  olona: {
    title: "Olona", singular: "olona", add: "Ampio olona", hint: "Olona voalaza ao amin’ny tantaran’ny fiangonana.", filter: { key: "group", label: "Vondrona", options: GROUPS },
    titleOf: (r) => r.name,
    cols: [
      { key: "name", label: "Anarana", render: (r) => `<b>${esc(r.name)}</b><small>${esc(r.role || "")}</small>` },
      { key: "group", label: "Vondrona", render: (r) => esc(label(GROUPS, r.group)) },
      { key: "when", label: "Taona", render: (r) => esc(r.when || "—") },
      { key: "photos", label: "Sary", num: true, sort: imgs, render: (r) => imgs(r) || "—" },
    ],
    fields: [
      { key: "name", label: "Anarana", type: "text", required: true, max: 80 },
      { key: "role", label: "Andraikitra", type: "text", max: 120, help: "Ohatra : Dadabe · Raiamandreny namela tantara" },
      { key: "group", label: "Vondrona", type: "select", options: GROUPS, required: true },
      { key: "when", label: "Taona", type: "text", max: 40, help: "Ohatra : 1879 – 1975" },
      { key: "note", label: "Fanamarihana", type: "textarea", max: 300 },
      { key: "photos", label: "Sary", type: "images" },
    ],
    blank: () => ({ name: "", role: "", group: GROUPS[0].value, when: "", note: "", photos: [] }),
  },
  mpitandrina: {
    title: "Mpitandrina", singular: "mpitandrina", add: "Ampio mpitandrina", hint: "Lisitry ny mpitandrina nifandimby teto Antanetibe.",
    titleOf: (r) => r.name,
    cols: [
      { key: "name", label: "Anarana", render: (r) => `<b>${esc(r.name)}</b>` },
      { key: "years", label: "Taona", render: (r) => esc(r.years || "—") },
      { key: "current", label: "Toerana", sort: (r) => (r.current ? 1 : 0), render: (r) => (r.current ? `<span class="badge badge--teal">Ankehitriny</span>` : "—") },
      { key: "photos", label: "Sary", num: true, sort: imgs, render: (r) => imgs(r) || "—" },
    ],
    fields: [
      { key: "name", label: "Anarana", type: "text", required: true, max: 80 },
      { key: "years", label: "Taona fanompoana", type: "text", max: 40, help: "Ohatra : 1886 – 1888" },
      { key: "current", label: "Mpitandrina ankehitriny", type: "checkbox" },
      { key: "photos", label: "Sary", type: "images" },
    ],
    blank: () => ({ name: "", years: "", current: false, photos: [] }),
  },
  fiainana: {
    title: "Ny fiainan’ny tanàna sy ny fiangonana", singular: "fisehoan-javatra", add: "Ampio fisehoan-javatra", hint: "Frise chronologique : ny tanàna, ny finoana ary ny fiainam-piangonana.", filter: { key: "category", label: "Sokajy", options: opt(CATS) },
    titleOf: (r) => r.label,
    cols: [
      { key: "label", label: "Taona", render: (r) => `<b>${esc(r.label)}</b>` },
      { key: "category", label: "Sokajy", render: (r) => `<span class="badge">${esc(CATS[r.category] || r.category)}</span>` },
      { key: "text", label: "Famaritana", wide: true, render: (r) => esc(clip(r.text)) },
      { key: "photos", label: "Sary", num: true, sort: imgs, render: (r) => imgs(r) || "—" },
    ],
    fields: [
      { key: "label", label: "Taona na vanim-potoana", type: "text", required: true, max: 30, help: "Ohatra : 1873 na 1790–1800" },
      { key: "category", label: "Sokajy", type: "select", options: opt(CATS), required: true },
      { key: "text", label: "Famaritana", type: "textarea", required: true, max: 300, rows: 6 },
      { key: "people", label: "Olona voalaza", type: "text", max: 160, help: "Misaraka amin’ny faharetana ny anarana" },
      { key: "photos", label: "Sary", type: "images" },
    ],
    blank: () => ({ label: "", category: "tanana", text: "", people: "", photos: [] }),
  },
  fiangonana: {
    title: "Ny fiangonana (fanorenana)", singular: "dingana", add: "Ampio dingana", hint: "Frise chronologique ny fanorenana sy ny fanavaozana ny trano.", filter: { key: "stage", label: "Dingana", options: STAGES.slice(1) },
    titleOf: (r) => r.label,
    cols: [
      { key: "label", label: "Taona", render: (r) => `<b>${esc(r.label)}</b>` },
      { key: "stage", label: "Dingana", render: (r) => esc(label(STAGES, r.stage)) },
      { key: "text", label: "Famaritana", wide: true, render: (r) => esc(clip(r.text)) },
      { key: "photos", label: "Sary", num: true, sort: imgs, render: (r) => imgs(r) || "—" },
    ],
    fields: [
      { key: "label", label: "Taona", type: "text", required: true, max: 30 },
      { key: "stage", label: "Dingana", type: "select", options: STAGES },
      { key: "text", label: "Famaritana", type: "textarea", required: true, max: 300, rows: 6 },
      { key: "photos", label: "Sary", type: "images" },
    ],
    blank: () => ({ label: "", stage: "", text: "", photos: [] }),
  },
  sampana: {
    title: "Sampana", singular: "sampana", add: "Ampio sampana", hint: "Sampana sy fikambanana ao amin’ny fiangonana.",
    titleOf: (r) => r.title || r.code,
    cols: [
      { key: "code", label: "Sampana", render: (r) => `<b>${esc(r.code)}</b><small>${esc(r.name || "")}</small>` },
      { key: "year", label: "Taona niorenana", num: true, render: (r) => esc(r.year || "—") },
      { key: "info", label: "Famaritana", wide: true, render: (r) => esc(clip(r.info)) },
      { key: "photos", label: "Sary", num: true, sort: imgs, render: (r) => imgs(r) || "—" },
    ],
    fields: [
      { key: "code", label: "Anarana fohy", type: "text", required: true, max: 40 },
      { key: "name", label: "Anarana feno", type: "text", max: 80 },
      { key: "year", label: "Taona niorenana", type: "number", min: 1800, max: 2100 },
      { key: "founded", label: "Niorenana", type: "text", max: 120 },
      { key: "info", label: "Famaritana", type: "textarea", max: 300, rows: 4 },
      { key: "verse", label: "Andininy", type: "textarea", max: 300, rows: 3 },
      { key: "verseRef", label: "Fanondroana (Baiboly)", type: "text", max: 40, help: "Ohatra : Jaona 3:16" },
      { key: "photos", label: "Sary", type: "images" },
    ],
    blank: () => ({ code: "", name: "", year: "", founded: "", info: "", verse: "", verseRef: "", photos: [] }),
    prep: (r) => ({ ...r, title: r.name ? `${r.code}, ${r.name.toLowerCase()}` : r.code, year: r.year === "" ? "" : Number(r.year) }),
  },
  jobily: {
    title: "Jobily", singular: "jobily", add: "Ampio jobily", hint: "Fankalazana taona-jobily (faha-100, faha-150, …).",
    titleOf: (r) => r.title,
    cols: [
      { key: "n", label: "Faha", num: true, render: (r) => `<b>${esc(r.n)}</b>` },
      { key: "title", label: "Lohateny", render: (r) => `<b>${esc(r.title)}</b>` },
      { key: "when", label: "Taona", render: (r) => esc(r.when || "—") },
      { key: "lead", label: "Famaritana", wide: true, render: (r) => esc(clip(r.lead)) },
    ],
    fields: [
      { key: "n", label: "Isan’ny taona", type: "number", required: true, min: 1, max: 999, help: "Ohatra : 150" },
      { key: "title", label: "Lohateny", type: "text", required: true, max: 80 },
      { key: "when", label: "Taona", type: "text", max: 20 },
      { key: "lead", label: "Fampidirana", type: "textarea", max: 300, rows: 4 },
      { key: "facts", label: "Zava-nitranga", type: "textarea", max: 600, rows: 5, help: "Andalana iray isaky ny zava-nitranga" },
      { key: "photos", label: "Sary", type: "images" },
    ],
    blank: () => ({ n: "", title: "", when: "", lead: "", facts: "", photos: [] }),
    prep: (r) => ({ ...r, n: Number(r.n) }),
  },
};
RESOURCES.mpampiasa = {
  title: "Mpampiasa", singular: "mpampiasa", add: "Anasana mpampiasa", hint: "Olona afaka miditra ao amin’ny back office.", sl: { published: "Mavitrika", draft: "Najanona" }, defaultStatus: "published",
  filter: { key: "role", label: "Andraikitra", options: () => load().roles.map((r) => ({ value: r.id, label: r.name })) },
  titleOf: (r) => r.name,
  cols: [
    { key: "name", label: "Anarana", render: (r) => `<b>${esc(r.name)}</b>${r.email === USER_EMAIL ? ' <span class="badge badge--teal">Ianao</span>' : ""}<small>${esc(r.email)}</small>` },
    { key: "role", label: "Andraikitra", sort: (r) => roleName(r.role), render: (r) => `<span class="badge">${esc(roleName(r.role))}</span>` },
    { key: "lastLogin", label: "Fidirana farany", render: (r) => (r.lastLogin ? `<span class="muted">${fmtDate(r.lastLogin, true)}</span>` : '<span class="muted">Mbola tsy niditra</span>') },
  ],
  fields: [
    { key: "name", label: "Anarana", type: "text", required: true, max: 80 },
    { key: "email", label: "Mailaka", type: "text", required: true, max: 120, validate: (v, rec, all) => (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "Mailaka tsy mety." : all.some((u) => u.email.toLowerCase() === v.toLowerCase() && u.id !== rec?.id) ? "Efa misy mpampiasa mampiasa io mailaka io." : "") },
    { key: "role", label: "Andraikitra", type: "select", required: true, options: () => load().roles.map((r) => ({ value: r.id, label: r.name })), help: "Ovay ao amin’ny tab « Andraikitra sy zo » ny zo omena." },
  ],
  blank: () => ({ name: "", email: "", role: "viewer" }),
  guardDelete: (r) => (r.email === USER_EMAIL ? "Tsy azonao fafana ny kaontinao." : r.role === "admin" && r.status === "published" && activeAdmins() <= 1 ? "Tsy maintsy misy administratera mavitrika iray farafahakeliny." : ""),
  guardSave: (fin, rec) => (rec && rec.role === "admin" && rec.status === "published" && (fin.role !== "admin" || fin.status !== "published") && activeAdmins() <= 1 ? "Tsy maintsy misy administratera mavitrika iray farafahakeliny." : ""),
};
export const ORDER = ["olona", "mpitandrina", "fiainana", "fiangonana", "sampana", "jobily"];

// ---------- persistance (localStorage, démo) ----------
let db = null;
function load() {
  if (db) return db;
  try { const raw = localStorage.getItem(KEY); if (raw) db = JSON.parse(raw); } catch { /* ignore */ }
  if (!db) db = Object.fromEntries(ORDER.map((k) => [k, structuredClone(seed[k])]));
  return fillDefaults(db);
}
function fillDefaults(d) { d.mpampiasa ||= structuredClone(SEED_USERS); d.roles ||= structuredClone(DEFAULT_ROLES); d.places ||= structuredClone(SEED_PLACES); d.monitor ||= { slowMs: 1000, uptimeMin: 99.5, sslDays: 14, emails: "fitahiana@fjkm-antanetibe.mg", enabled: true }; return d; }
export const data = (k) => load()[k];
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch { toast("Tsy voatahiry ao amin’ny navigateur (feno). Esory ny sary lehibe."); return false; } }
export const rows = (k) => load()[k];
export const save = () => persist();
export const count = (k) => load()[k].length;
export function resetDemo() { db = fillDefaults(Object.fromEntries(ORDER.map((k) => [k, structuredClone(seed[k])]))); try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

// ---------- images ----------
function resizeImage(file, max = 900) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.72)); }; im.src = fr.result; };
    fr.readAsDataURL(file);
  });
}

// ---------- vue liste ----------
const PAGE = 8;
export function mountResource(root, key, { compact = false } = {}) {
  const R = RESOURCES[key]; const SL = R.sl || SL_DEFAULT; const fopts = typeof R.filter?.options === "function" ? R.filter.options() : R.filter?.options;
  const st = { q: "", status: "all", f: "", sort: "updatedAt", dir: -1, page: 1 };
  root.innerHTML = `
    <header class="ph${compact ? " ph--sm" : ""}"><div>${compact ? "" : `<h1>${esc(R.title)}</h1>`}<p class="ph__sub">${esc(R.hint)} <span id="r-count"></span></p></div>
      <div class="ph__act"><button class="btn" id="r-copy" type="button">Dika JSON</button><button class="btn btn--primary" id="r-add" type="button"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>${esc(R.add)}</button></div></header>
    <div class="bar"><label class="search"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m11 11 3.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><input id="r-q" type="search" placeholder="Tadiavo…" aria-label="Tadiavo ao amin’ny lisitra" autocomplete="off"></label>
      ${R.filter ? `<label class="sel"><span class="sr">${esc(R.filter.label)}</span><select id="r-f"><option value="">${esc(R.filter.label)} : rehetra</option>${fopts.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join("")}</select></label>` : ""}
      <label class="sel sel--sort"><span class="sr">Filaharana</span><select id="r-s"></select></label>
      <div class="seg" role="group" aria-label="Sata"><button type="button" data-s="all" aria-pressed="true">Rehetra</button><button type="button" data-s="published" aria-pressed="false">${SL.published}</button><button type="button" data-s="draft" aria-pressed="false">${SL.draft}</button></div></div>
    <div class="card card--flush"><div class="tbl-wrap"><table class="tbl tbl--res"><thead></thead><tbody></tbody></table></div><div class="pager" id="r-pager"></div></div>`;
  const head = $("thead", root), body = $("tbody", root), pager = $("#r-pager", root);
  const cols = [...R.cols, { key: "status", label: "Sata", sort: (r) => r.status }, { key: "updatedAt", label: "Novaina", sort: (r) => r.updatedAt }];
  head.innerHTML = `<tr>${cols.map((c) => `<th scope="col" class="${c.num ? "num" : ""}" aria-sort="none"><button type="button" class="th" data-k="${c.key}">${esc(c.label)}<i aria-hidden="true"></i></button></th>`).join("")}<th scope="col" class="act"><span class="sr">Hetsika</span></th></tr>`;
  const sortSel = $("#r-s", root);
  sortSel.innerHTML = [["updatedAt", -1, "Vaovao aloha"], ...cols.filter((c) => c.key !== "updatedAt" && c.key !== "status").map((c) => [c.key, 1, `${c.label} (A→Z)`]), ["updatedAt", 1, "Taloha aloha"]].map(([k, d, l]) => `<option value="${k}:${d}">${esc(l)}</option>`).join("");
  sortSel.addEventListener("change", () => { const [k, d] = sortSel.value.split(":"); st.sort = k; st.dir = +d; st.page = 1; draw(); });
  const val = (r, c) => (c.sort ? c.sort(r) : r[c.key]);
  const view = () => {
    const q = st.q.trim().toLowerCase();
    let list = rows(key).filter((r) => (st.status === "all" || r.status === st.status) && (!st.f || r[R.filter.key] === st.f) && (!q || Object.values(r).some((v) => typeof v === "string" && v.toLowerCase().includes(q))));
    const sc = cols.find((c) => c.key === st.sort) || cols[0];
    list.sort((a, b) => { const x = val(a, sc), y = val(b, sc); return (typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""), "fr", { numeric: true })) * st.dir; });
    return list;
  };
  const draw = () => {
    const list = view(); const pages = Math.max(1, Math.ceil(list.length / PAGE)); st.page = Math.min(st.page, pages);
    const slice = list.slice((st.page - 1) * PAGE, st.page * PAGE);
    $("#r-count", root).textContent = `· ${nf.format(count(key))} ao amin’ny rehetra`;
    $$("th[aria-sort]", head).forEach((th) => { const k = th.firstElementChild.dataset.k; th.setAttribute("aria-sort", k === st.sort ? (st.dir > 0 ? "ascending" : "descending") : "none"); });
    body.innerHTML = slice.length ? slice.map((r) => `<tr data-id="${esc(r.id)}">${cols.map((c) => `<td data-l="${esc(c.label)}" class="${c.num ? "num" : ""} ${c.wide ? "wide" : ""}">${c.key === "status" ? statusBadge(r.status, SL) : c.key === "updatedAt" ? `<span class="muted">${fmtDate(r.updatedAt)}</span><small>${esc(r.author || "")}</small>` : c.render(r)}</td>`).join("")}
      <td class="act"><button class="ib" data-a="edit" aria-label="Ovay : ${esc(R.titleOf(r))}"><svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17h3.5L16 7.5 12.5 4 3 13.5V17Zm9.5-13L16 7.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg></button><button class="ib ib--danger" data-a="del" aria-label="Fafao : ${esc(R.titleOf(r))}"><svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M8 6V4h4v2m-6 0 .7 10h6.6L14 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></td></tr>`).join("")
      : `<tr><td colspan="${cols.length + 1}"><div class="empty"><b>Tsy misy ${esc(R.singular)} hita</b><p>${st.q || st.f || st.status !== "all" ? "Ovay ny fikarohana na ny sivana." : `Tsindrio « ${esc(R.add)} » hanombohana.`}</p></div></td></tr>`;
    pager.innerHTML = list.length > PAGE ? `<span>${(st.page - 1) * PAGE + 1}–${Math.min(list.length, st.page * PAGE)} / ${list.length}</span><div><button class="btn btn--sm" data-p="-1" ${st.page === 1 ? "disabled" : ""}>Teo aloha</button><button class="btn btn--sm" data-p="1" ${st.page === pages ? "disabled" : ""}>Manaraka</button></div>` : `<span>${list.length} ${esc(R.singular)}</span>`;
  };
  $("#r-q", root).addEventListener("input", (e) => { st.q = e.target.value; st.page = 1; draw(); });
  $("#r-f", root)?.addEventListener("change", (e) => { st.f = e.target.value; st.page = 1; draw(); });
  $$(".seg button", root).forEach((b) => b.addEventListener("click", () => { st.status = b.dataset.s; st.page = 1; $$(".seg button", root).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); draw(); }));
  head.addEventListener("click", (e) => { const b = e.target.closest(".th"); if (!b) return; const k = b.dataset.k; st.dir = st.sort === k ? -st.dir : k === "updatedAt" ? -1 : 1; st.sort = k; draw(); });
  pager.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) { st.page += +b.dataset.p; draw(); root.scrollIntoView({ block: "start" }); } });
  $("#r-add", root).addEventListener("click", () => openForm(key, null, draw));
  $("#r-copy", root).addEventListener("click", async () => { const txt = JSON.stringify(rows(key).map(({ photos, ...r }) => r), null, 2); try { await navigator.clipboard.writeText(txt); toast("Voadika ny JSON"); } catch { const ta = h(`<textarea class="sr">`); document.body.appendChild(ta); ta.value = txt; ta.select(); document.execCommand("copy"); ta.remove(); toast("Voadika ny JSON"); } });
  body.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-a]"); if (!btn) return; const id = btn.closest("tr").dataset.id; const rec = rows(key).find((r) => r.id === id);
    if (btn.dataset.a === "edit") return openForm(key, rec, draw);
    const blocked = R.guardDelete?.(rec); if (blocked) return toast(blocked);
    const ok = await confirmDialog({ title: `Fafana ve ny ${R.singular}?`, body: `<b>${esc(R.titleOf(rec))}</b> dia hofafana ao amin’ny back office. Azonao averina avy hatrany aorian’izay.`, ok: "Fafao", danger: true });
    if (!ok) return;
    const i = rows(key).findIndex((r) => r.id === id); const [gone] = rows(key).splice(i, 1); persist(); draw();
    toast(`Voafafa : ${R.titleOf(gone)}`, { label: "Averina", run: () => { rows(key).splice(i, 0, gone); persist(); draw(); } });
  });
  draw();
}
const statusBadge = (s, SL = SL_DEFAULT) => (s === "published" ? `<span class="badge badge--ok"><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="m1.5 5.2 2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${SL.published}</span>` : `<span class="badge badge--draft"><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="3.2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>${SL.draft}</span>`);

// ---------- formulaire (feuille latérale) ----------
function fieldHtml(f, v) {
  const id = "f-" + f.key, req = f.required ? " required" : "";
  const lab = `<label for="${id}">${esc(f.label)}${f.required ? ' <span class="req" aria-hidden="true">*</span>' : ""}</label>`;
  const help = (f.help ? `<small class="help" id="${id}-h">${esc(f.help)}</small>` : "") + `<small class="err" id="${id}-e" role="alert" hidden></small>`;
  const desc = `aria-describedby="${f.help ? id + "-h " : ""}${id}-e"`;
  if (f.type === "textarea") return `<div class="fld" data-k="${f.key}">${lab}<textarea id="${id}" name="${f.key}" rows="${f.rows || 3}" maxlength="${f.max}"${req} ${desc}>${esc(v ?? "")}</textarea><div class="cnt" aria-hidden="true"><span data-cnt="${f.key}">${(v ?? "").length}</span> / ${f.max}</div>${help}</div>`;
  if (f.type === "select") return `<div class="fld" data-k="${f.key}">${lab}<select id="${id}" name="${f.key}"${req} ${desc}>${(typeof f.options === "function" ? f.options() : f.options).map((o) => `<option value="${esc(o.value)}"${o.value === v ? " selected" : ""}>${esc(o.label)}</option>`).join("")}</select>${help}</div>`;
  if (f.type === "checkbox") return `<div class="fld fld--chk" data-k="${f.key}"><label class="chk"><input type="checkbox" id="${id}" name="${f.key}"${v ? " checked" : ""}><span>${esc(f.label)}</span></label></div>`;
  if (f.type === "images") return `<div class="fld" data-k="${f.key}"><span class="lbl">${esc(f.label)}</span><div class="imgs" id="${id}"></div><label class="btn btn--sm upl">Ampio sary<input type="file" accept="image/*" multiple hidden></label><small class="help">Hatao kely ho azy (900 px). Hatramin’ny 4.</small></div>`;
  return `<div class="fld" data-k="${f.key}">${lab}<input id="${id}" name="${f.key}" type="${f.type === "number" ? "number" : "text"}" value="${esc(v ?? "")}" ${f.max && f.type !== "number" ? `maxlength="${f.max}"` : ""}${f.min != null ? ` min="${f.min}" max="${f.max}"` : ""}${req} ${desc} autocomplete="off">${help}</div>`;
}
function openForm(key, rec, done) {
  const R = RESOURCES[key]; const isNew = !rec; const data = structuredClone(rec || R.blank()); data.photos = data.photos || [];
  const SL = R.sl || SL_DEFAULT; let status = data.status || R.defaultStatus || "draft";
  const d = h(`<dialog class="sheet" aria-labelledby="sh-t"><form novalidate>
    <header class="sheet__h"><h2 id="sh-t">${isNew ? esc(R.add) : "Ovay : " + esc(R.titleOf(rec))}</h2><button type="button" class="ib" data-close aria-label="Akatony"><svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></header>
    <div class="sheet__b">${R.fields.map((f) => fieldHtml(f, data[f.key])).join("")}
      <div class="fld"><span class="lbl">Sata</span><div class="seg seg--full" role="group" aria-label="Sata"><button type="button" data-st="draft" aria-pressed="${status === "draft"}">${SL.draft}</button><button type="button" data-st="published" aria-pressed="${status === "published"}">${SL.published}</button></div></div></div>
    <footer class="sheet__f"><button type="button" class="btn" data-close>Foano</button><button type="submit" class="btn btn--primary">Tehirizo</button></footer></form></dialog>`);
  document.body.appendChild(d); const form = $("form", d);
  const close = () => d.close(); $$("[data-close]", d).forEach((b) => b.addEventListener("click", close));
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => { if (e.target === d) close(); });
  $$("[data-st]", d).forEach((b) => b.addEventListener("click", () => { status = b.dataset.st; $$("[data-st]", d).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
  $$("textarea", d).forEach((t) => t.addEventListener("input", () => { $(`[data-cnt="${t.name}"]`, d).textContent = t.value.length; }));
  const imgBox = $("#f-photos", d);
  const drawImgs = () => { if (!imgBox) return; const legacy = typeof rec?.images === "number" && rec.images ? `<p class="help">${rec.images} sary efa ao amin’ny tranokala (tsy afaka hovaina eto amin’ity fanandramana ity).</p>` : ""; imgBox.innerHTML = legacy + data.photos.map((s, i) => `<figure><img src="${s}" alt="Sary ${i + 1}"><button type="button" class="ib ib--float" data-rm="${i}" aria-label="Esory ny sary ${i + 1}">×</button></figure>`).join(""); };
  drawImgs();
  imgBox?.addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { data.photos.splice(+b.dataset.rm, 1); drawImgs(); } });
  $(".upl input", d)?.addEventListener("change", async (e) => { for (const f of [...e.target.files]) { if (data.photos.length >= 4) { toast("Sary 4 ihany no azo ampiana"); break; } try { data.photos.push(await resizeImage(f)); } catch { toast("Tsy vitana ny sary : " + f.name); } } e.target.value = ""; drawImgs(); });
  form.addEventListener("submit", (e) => {
    e.preventDefault(); let first = null;
    const out = { ...data };
    R.fields.forEach((f) => {
      if (f.type === "images") return;
      const el = form.elements[f.key]; let v = f.type === "checkbox" ? el.checked : el.value.trim(); let msg = "";
      if (f.required && v === "") msg = "Tsy maintsy fenoina ity saha ity.";
      else if (f.type === "number" && v !== "" && (Number.isNaN(+v) || +v < f.min || +v > f.max)) msg = `Isa eo anelanelan’ny ${f.min} sy ${f.max}.`;
      else if (f.max && f.type !== "number" && typeof v === "string" && v.length > f.max) msg = `Ambony loatra : ${f.max} tarehintsoratra no ambony indrindra.`;
      if (!msg && f.validate && v !== "") msg = f.validate(v, rec, rows(key));
      const box = $(`[data-k="${f.key}"]`, d), err = $(`#f-${f.key}-e`, d);
      if (err) { err.textContent = msg; err.hidden = !msg; } box.classList.toggle("is-bad", !!msg); el.setAttribute("aria-invalid", String(!!msg));
      if (msg && !first) first = el; out[f.key] = v;
    });
    if (first) { first.focus(); return; }
    out.status = status; out.updatedAt = new Date().toISOString(); out.author = USER;
    const final = R.prep ? R.prep(out) : out;
    const blocked = R.guardSave?.(final, rec); if (blocked) { toast(blocked); return; }
    if (isNew) { final.id = `${slug(R.titleOf(final))}-${Date.now().toString(36)}`; rows(key).unshift(final); } else { const i = rows(key).findIndex((r) => r.id === rec.id); rows(key)[i] = { ...rec, ...final, id: rec.id }; }
    if (!persist()) { if (isNew) rows(key).shift(); return; }
    d.close(); done(); toast(isNew ? `Nampiana : ${R.titleOf(final)}` : `Voatahiry : ${R.titleOf(final)}`);
  });
  d.showModal(); $("input,textarea,select", d)?.focus();
}
