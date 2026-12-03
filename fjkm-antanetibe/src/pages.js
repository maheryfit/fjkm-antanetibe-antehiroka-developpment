import { allPeople } from "./olona-data.js";
import { jobilee } from "./jobily-data.js";
import { sizeAttr } from "./image-sizes.js";
import { stages } from "./content.js";
import { findEntry, entryForYear, entriesOfPerson, getPerson, getOlonaGroups, personPhoto, categoryLabel } from "./store.js";

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** texte saisi -> paragraphes (une ligne vide ou un retour = nouveau paragraphe) */
export const paragraphs = (text, cls = "") =>
  String(text)
    .split(/\n+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t, i) => `<p${i === 0 && cls ? ` class="${cls}"` : ""}>${esc(t)}</p>`)
    .join("");

// taona « 4 chiffres » contenus dans un libellé (« 2008–2009 » -> 2008, 2009)
export const tokens = (year) => String(year).match(/\d{4}/g) || [];
export const entryKey = (id) => `taona-${id}`;

/** #sampana-xxx | #taona-<id> | #olona | #jobily-tantara | #fitantanana -> { key, kind, id } */
export function parseHash(hash) {
  let m = hash.match(/^#sampana-([a-z0-9-]+)$/);
  if (m) return { key: `sampana-${m[1]}`, kind: "sampana", id: m[1] };
  m = hash.match(/^#taona-([a-z0-9-]+)$/);
  if (m && findEntry(m[1])) return { key: `taona-${m[1]}`, kind: "taona", id: m[1] };
  if (hash === "#olona") return { key: "olona", kind: "olona", id: "olona" };
  if (hash === "#jobily-tantara") return { key: "jobily-tantara", kind: "jobily", id: "jobily" };
  if (hash === "#fitantanana") return { key: "fitantanana", kind: "admin", id: "admin" };
  return null;
}

const chip = (e) => `<a class="ychip" href="#${entryKey(e.id)}" data-route="${entryKey(e.id)}">${esc(e.label)}</a>`;
const imgTag = (f, alt, extra = "", dim) => {
  const size = dim?.w ? ` width="${dim.w}" height="${dim.h}"` : sizeAttr(f.replace(/\.jpg$/, ""));
  return `<img src="${f}" alt="${esc(alt)}" decoding="async"${size}${extra}>`;
};
const personThumb = (p) => {
  const ph = personPhoto(p);
  return ph
    ? `<span class="pcard__ph">${imgTag(ph.src, ph.cap)}</span>`
    : `<span class="pcard__ph pcard__ph--init" aria-hidden="true"><svg viewBox="0 0 48 48" width="60%" height="60%"><circle cx="24" cy="17" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 42c1.5-9 8-14 16-14s14.5 5 16 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></span>`;
};

function zoomFigure(ph, i, alt, cap, dim) {
  return `<figure class="dphoto">
    <button class="dphoto__btn" type="button" data-zoom="${i}" aria-label="Hanitatra ny sary">${imgTag(ph, alt, "", dim)}</button>
    ${cap ? `<figcaption class="cap">${esc(cap)}</figcaption>` : ""}
  </figure>`;
}

/** pastilles « taona » : jetons de l'olona-data + entrées (ajoutées) qui citent la personne */
function yearChips(refs, personId) {
  const seen = new Map();
  refs.forEach((t) => {
    const f = entryForYear(t);
    if (f) seen.set(f.entry.id, f.entry);
  });
  if (personId) entriesOfPerson(personId).forEach(({ entry }) => entry.custom && seen.set(entry.id, entry));
  const list = [...new Map([...seen.values()].map((e) => [e.label, e])).values()];
  return list.length ? `<p class="pcard__years">${list.map(chip).join("")}</p>` : "";
}

/* ------------------------- pejy taona : UNE seule page pour toutes les frises ------------------------- */
export function entryPage(id) {
  const { tl, entry: m, index: ix, list } = findEntry(id);
  const photos = m.images.map((x) => ({ src: x.src, cap: x.cap || "", alt: x.alt || x.cap || m.label, w: x.w, h: x.h }));
  const folk = m.people.map(getPerson).filter(Boolean);
  const cat = categoryLabel(tl, m.category);
  const stage = tl.layout === "stage" && /^s\d+$/.test(m.category) ? stages[Number(m.category.slice(1))] : null;
  const facts = m.facts.length ? `<dl class="kv">${m.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : "";
  const peopleBlock =
    folk.length || facts
      ? `<section class="dblock"><h3 class="h3">${folk.length ? "Olona voalaza amin’ity taona ity" : "Antsipiriany"}</h3>
        ${folk.length ? `<ul class="dpeople">${folk.map((p) => `<li class="pmini">${personThumb(p)}<span><strong>${esc(p.name)}</strong><span class="pmini__role">${esc(p.role)}</span></span></li>`).join("")}</ul>` : ""}
        ${facts}
        ${folk.length ? `<p class="dafter"><a class="dlink" href="#olona" data-route="olona">Jereo ny olona rehetra voalaza ao amin’ny tantara</a></p>` : ""}
      </section>`
      : "";

  const figs = photos.map((p, i) => zoomFigure(p.src, i, p.alt, p.cap, p)).join("");
  const pi = (ix - 1 + list.length) % list.length;
  const ni = (ix + 1) % list.length;
  const card = (e, label, cls) => `<a class="dpager__a ${cls}" href="#${entryKey(e.id)}" data-route="${entryKey(e.id)}"><span class="cap">${label}</span><strong>${esc(e.label)}</strong></a>`;

  const html = `
  <div class="dwrap">
    <a class="dback" href="${tl.back}"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(tl.title)}</a>
    <header class="dhead">
      <p class="when">${esc(tl.title)}</p>
      <h1 class="h1 dtitle" id="d-title" tabindex="-1">${esc(m.label)}</h1>
      ${stage ? `<p class="dfounded"><span>${esc(tl.categoryLabel)}</span> ${esc(stage.label)}</p>` : cat ? `<p class="dfounded"><span>${esc(tl.categoryLabel)}</span> ${esc(cat)}</p>` : ""}
      <span class="rule"></span>
    </header>
    <div class="dgrid${photos.length ? "" : " dgrid--solo"}">
      <div class="dtext">
        <section class="dblock">${paragraphs(m.text, "dlead")}</section>
        ${peopleBlock}
      </div>
      ${photos.length ? `<div class="dphotos" aria-label="Sary">${figs}</div>` : ""}
    </div>
    ${list.length > 1 ? `<nav class="dpager" aria-label="Zavatra hafa ao amin’ity frise ity">${card(list[pi], "Teo aloha", "dpager__a--prev")}${card(list[ni], "Manaraka", "dpager__a--next")}</nav>` : ""}
  </div>`;
  return { html, title: `${m.label} · FJKM Antanetibe Fitiavana`, photos, label: `Mivavaka sy mamaky ny tantaran’ny ${m.label}…`, scene: "prayer", back: tl.back };
}

/* ------------------------- pejy olona ------------------------- */
export function olonaPage() {
  const photos = [];
  const personCard = (p) => {
    let ph;
    const pp = personPhoto(p);
    if (pp) {
      photos.push({ src: pp.src, cap: pp.cap, alt: pp.cap });
      ph = `<button class="pcard__btn" type="button" data-zoom="${photos.length - 1}" aria-label="Hanitatra ny sary">${personThumb(p)}</button>`;
    } else ph = personThumb(p);
    return `<li class="pcard">${ph}<div class="pcard__body">
      <h3 class="pcard__name">${esc(p.name)}</h3>
      <p class="pcard__role">${esc(p.role)}</p>
      ${p.when ? `<p class="pcard__when">${esc(p.when)}</p>` : ""}
      ${p.note ? `<p class="pcard__note">${esc(p.note)}</p>` : ""}
      ${yearChips(p.refs || [], p.id)}
    </div></li>`;
  };
  const group = (g) => {
    if (g.kind === "list")
      return `<section class="ogroup" id="o-${g.id}"><h2 class="h2">${esc(g.title)}</h2>${g.lead ? `<p class="olead">${esc(g.lead)}</p>` : ""}
        <dl class="kv kv--wide">${g.items.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>${g.refs.length ? yearChips(g.refs) : ""}</section>`;
    let gp = "";
    if (g.photo) {
      photos.push({ src: `images/olona/${g.photo.f}.jpg`, cap: g.photo.cap, alt: g.photo.cap });
      gp = zoomFigure(`images/olona/${g.photo.f}.jpg`, photos.length - 1, g.photo.cap, g.photo.cap);
    }
    const cards = g.people.map(personCard).join("");
    return `<section class="ogroup" id="o-${g.id}"><h2 class="h2">${esc(g.title)}</h2>${g.lead ? `<p class="olead">${esc(g.lead)}</p>` : ""}${gp ? `<div class="ogroup__photo">${gp}</div>` : ""}<ul class="pgrid">${cards}</ul></section>`;
  };
  const body = getOlonaGroups().map(group).join("");
  const html = `
  <div class="dwrap dwrap--olona">
    <a class="dback" href="#tantara"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Ny fiainan’ny tanàna sy ny fiangonana</a>
    <header class="dhead">
      <p class="when">Olona · 1873 – 2023</p>
      <h1 class="h1 dtitle" id="d-title" tabindex="-1">Ireo olona voalaza ao amin’ny tantara</h1>
      <p class="olead">Ny anaran’ireo nanompo ny fiangonana, ny andraikiny ary ny taona nanombohany. Ireo mpitandrina dia ao amin’ny lisitr’izy ireo, ary ny filohan’ny sampana tsirairay dia ao amin’ny pejin’ny sampana.</p>
      <span class="rule"></span>
    </header>
    ${body}
  </div>`;
  return { html, title: "Olona · FJKM Antanetibe Fitiavana", photos, label: "Mivavaka sy mamaky ny tantaran’ny olona rehetra…", scene: "prayer", back: "#tantara" };
}

/* ------------------------- pejy jobily ------------------------- */
export function jobilyPage() {
  const photos = [];
  const fig = (ph) => {
    const src = `images/jobily/${ph.f}.jpg`;
    photos.push({ src, cap: ph.cap || "", alt: ph.cap || "Sary avy amin’ny taonjobily" });
    return zoomFigure(src, photos.length - 1, ph.cap || "Sary avy amin’ny taonjobily", ph.cap);
  };
  const person = (name) => {
    const p = allPeople.find((x) => x.name === name);
    if (!p) return "";
    return `<li class="pmini">${personThumb(p)}<span><strong>${esc(p.name)}</strong><span class="pmini__role">${esc(p.role)}</span></span></li>`;
  };
  const jYears = (refs) => {
    const found = [...new Map(refs.map(entryForYear).filter(Boolean).map((f) => [f.entry.id, f.entry])).values()];
    return found.length ? `<p class="jb__years"><span>Jereo ny taona:</span> ${found.map(chip).join("")}</p>` : "";
  };
  const section = (j) => `
    <section class="jb" id="jb-${j.id}" aria-labelledby="jb-${j.id}-t">
      <header class="jb__head">
        <p class="jb__num" aria-hidden="true"><span data-count="${j.n}">${j.n}</span><small>taona</small></p>
        <div>
          <h2 class="h2" id="jb-${j.id}-t">${esc(j.title)}</h2>
          ${j.when ? `<p class="when">${esc(j.when)}</p>` : ""}
        </div>
      </header>
      <span class="jb__rule" aria-hidden="true"></span>
      <div class="jb__body">
        <p class="dlead">${esc(j.lead)}</p>
        ${j.verse ? `<blockquote class="jb__verse"><p>“${esc(j.verse.text)}”</p><footer>${esc(j.verse.ref)}</footer></blockquote>` : ""}
        ${j.facts.length ? `<ul class="jb__facts">${j.facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
        ${j.message ? `<blockquote class="jb__verse jb__verse--msg"><p>“${esc(j.message)}”</p><footer>RAJERISON Liva · filohan’ny komity fankalazana</footer></blockquote>` : ""}
        ${j.committee ? `<h3 class="h3 jb__sub">Olona voalaza</h3><ul class="dpeople">${j.committee.map(person).join("")}</ul>` : ""}
        ${jYears(j.refs)}
      </div>
      ${(j.gallery || [])
        .map(
          (g) => `<div class="jb__gal"><h3 class="h3">${esc(g.h)}</h3>${g.lead ? `<p class="olead">${esc(g.lead)}</p>` : ""}<div class="jb__photos">${g.photos.map(fig).join("")}</div></div>`
        )
        .join("")}
    </section>`;
  const html = `
  <div class="dwrap dwrap--jobily">
    <a class="dback" href="#jobily"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Jobily faha 150 taona</a>
    <header class="dhead">
      <p class="when">Jobily · 1973 – 2023</p>
      <h1 class="h1 dtitle" id="d-title" tabindex="-1">Jobily</h1>
      <p class="olead">Ny taon-jobily sy ny fankalazana nataon’ny fiangonana, hatramin’ny faha 100 taona tamin’ny 1973 ka hatramin’ny faha 150 taona tamin’ny 2023.</p>
      <span class="rule"></span>
    </header>
    <nav class="jb__jump" aria-label="Taon-jobily">${jobilee.map((j) => `<button type="button" class="chip" data-jump="jb-${j.id}">${j.n}</button>`).join("")}</nav>
    ${jobilee.map(section).join("")}
  </div>`;
  return { html, title: "Jobily · FJKM Antanetibe Fitiavana", photos, label: "Manidina mankany amin’ny tantaran’ny jobily…", scene: "dove", back: "#jobily" };
}
