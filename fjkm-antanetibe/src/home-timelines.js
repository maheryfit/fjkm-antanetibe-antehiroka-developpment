// Rendu des frises sur la page d'accueil, à partir du seul modèle de données (store.js).
//   layout "stage" : frise avec la scène 3D (jamais de photos : elles sont dans le détail)
//   layout "list"  : filet vertical + filtres par catégorie (jamais de photos : elles sont dans le détail)
import { getTimelines, getTimeline, getEntries, categoryLabel, getPastors, getSampana } from "./store.js";
import { esc, entryKey } from "./pages.js";
import { sizeAttr } from "./image-sizes.js";

const lines = (text, cls) =>
  String(text)
    .split(/\n+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => `<p class="${cls}">${esc(t)}</p>`)
    .join("");

const link = (e) => `<a class="yearlink" href="#${entryKey(e.id)}" data-route="${entryKey(e.id)}" data-route-key="${entryKey(e.id)}">${esc(e.label)}</a>`;

export const stageItems = (tl) =>
  getEntries(tl.id)
    .map(
      (m, i) => `
  <li class="ms" data-stage="${m.stage}" data-i="${i}">
    <h3 class="ms__year">${link(m)}</h3>
    <p class="ms__text">${esc(m.text.split(/\n+/).map((t) => t.trim()).filter(Boolean).join(" "))}</p>
    <a class="ms__more" href="#${entryKey(m.id)}" data-route="${entryKey(m.id)}" data-route-key="${entryKey(m.id)}" hidden>Hamaky bebe kokoa</a>
  </li>`
    )
    .join("");

export const listItems = (tl) =>
  getEntries(tl.id)
    .map((h) => {
      const c = categoryLabel(tl, h.category);
      return `
  <li class="hs" data-tag="${esc(h.category)}">
    <h3 class="hs__year">${link(h)}</h3>
    <div class="hs__body">${c ? `<p class="hs__tag">${esc(c)}</p>` : ""}<p class="hs__text">${esc(h.text.split(/\n+/).map((t) => t.trim()).filter(Boolean).join(" "))}</p><a class="hs__more" href="#${entryKey(h.id)}" data-route="${entryKey(h.id)}" data-route-key="${entryKey(h.id)}" hidden>Hamaky bebe kokoa</a></div>
  </li>`;
    })
    .join("");

// catégories réellement utilisées (le filtre n'a de sens qu'à partir de deux)
export function filterChips(tl) {
  const used = tl.categories.filter((c) => getEntries(tl.id).some((e) => e.category === c.id));
  if (used.length < 2) return "";
  return [{ id: "all", label: "Rehetra" }, ...used].map((c, i) => `<button type="button" class="chip" data-f="${esc(c.id)}" aria-pressed="${i === 0}">${esc(c.label)}</button>`).join("");
}

const years = (tl) => {
  const ys = getEntries(tl.id).flatMap((e) => (String(e.label).match(/\d{4}/g) || []).map(Number));
  return ys.length ? (Math.min(...ys) === Math.max(...ys) ? String(ys[0]) : `${Math.min(...ys)} – ${Math.max(...ys)}`) : "";
};

const customSection = (tl) => {
  const chips = filterChips(tl);
  const when = years(tl);
  return `
  <section class="sec hist" id="tl-${tl.id}" aria-labelledby="tl-${tl.id}-t">
    <div class="wrap">
      <header class="sec-head">
        ${when ? `<p class="when">${esc(when)}</p>` : ""}
        <h2 class="h1" id="tl-${tl.id}-t">${esc(tl.title)}</h2>
        ${tl.intro ? `<p class="hist__lead">${esc(tl.intro)}</p>` : ""}
        <span class="rule"></span>
      </header>
      ${chips ? `<div class="hist__filters" role="group" aria-label="Sivana ny tantara">${chips}</div>` : ""}
      <ol class="hist__list">${listItems(tl) || ""}</ol>
    </div>
  </section>`;
};

const pastorsHtml = () =>
  getPastors()
    .map((p, i) => {
      const lead = p.photo
        ? `<img src="${p.photo.src}" alt="${esc(`Mpitandrina ${p.name}`)}" loading="lazy" decoding="async" width="88" height="88">`
        : `<span class="pastor__num">${i + 1}</span>`;
      return `
  <li class="pastor${p.current ? " pastor--current" : ""}">
    ${lead}
    <span class="pastor__name">${esc(p.name)}</span>
    <span class="pastor__years">${esc(p.years)}</span>
  </li>`;
    })
    .join("");

const sampanaHtml = () =>
  getSampana()
    .map(
      (m) => `
  <li class="led" data-slug="${m.id}">
    <a class="led__link" href="#sampana-${m.id}" data-sampana="${m.id}" aria-label="Vakio ny tantaran’ny ${esc(m.code)}${m.name ? `, ${esc(m.name)}` : ""}">
      <span class="led__year">${esc(m.year)}</span>
      <div>
        <h3 class="led__name">${esc(m.code)}${m.name ? ` <span>${esc(m.name)}</span>` : ""}</h3>
        <p>${esc(m.info || "")}</p>
        <span class="led__more">Vakio ny tantara<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
      </div>
    </a>
  </li>`
    )
    .join("");

export function renderHome() {
  const $ = (s) => document.querySelector(s);
  $("#frise-list").innerHTML = stageItems(getTimeline("b"));
  $("#hist-list").innerHTML = listItems(getTimeline("h"));
  $("#hist-filters").innerHTML = filterChips(getTimeline("h"));
  $("#pastors").innerHTML = pastorsHtml();
  $("#sampana-grid").innerHTML = sampanaHtml();
  $("#custom-timelines").innerHTML = getTimelines().filter((t) => t.custom).map(customSection).join("");
}

// la description est limitée à 4 lignes dans les frises : le lien « Hamaky bebe kokoa » n'apparaît que si le texte est coupé
export function markClamped() {
  document.querySelectorAll(".hs, .ms").forEach((li) => {
    const t = li.querySelector(".hs__text, .ms__text");
    const more = li.querySelector(".hs__more, .ms__more");
    if (t && more && !li.hidden) more.hidden = t.scrollHeight <= t.clientHeight + 1;
  });
}

// filtres : un seul écouteur pour toutes les frises
export function bindFilters(onChange) {
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".hist__filters .chip");
    if (!b) return;
    const box = b.closest(".sec");
    box.querySelectorAll(".hist__filters .chip").forEach((c) => c.setAttribute("aria-pressed", String(c === b)));
    box.querySelectorAll(".hs").forEach((li) => (li.hidden = b.dataset.f !== "all" && li.dataset.tag !== b.dataset.f));
    markClamped();
    onChange?.();
  });
}
