import "./styles.css";
import { initSampana } from "./sampana.js";
import { sizeAttr } from "./image-sizes.js";
import { site, village, stages, chantier, daughters, jubilee } from "./content.js";
import { getEntries, takeDirty } from "./store.js";
import { renderHome, bindFilters, markClamped } from "./home-timelines.js";

const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduced) root.classList.add("reduced");

const hasWebGL = (() => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
})();
if (!hasWebGL) root.classList.add("no-webgl");

const $ = (s, r = document) => r.querySelector(s);
const img = (name, alt, extra = "") => `<img src="images/${name}.jpg" alt="${alt}" loading="lazy" decoding="async"${extra.includes("width") ? "" : sizeAttr(`images/${name}`)} ${extra}>`;

/* ---------- contenu ---------- */
$("#hero-verse").textContent = `“${site.verse.text}”`;
$("#hero-verse-ref").textContent = site.verse.ref;
$("#foot-verse").textContent = `“${site.sendoff.text}”`;
$("#foot-ref").textContent = site.sendoff.ref;
$("#foot-thanks").textContent = jubilee.thanks;
// Années du pied de page : toujours l'année en cours (le texte du HTML ne sert que sans JavaScript).
$("#foot-years").textContent = site.years.replace("-", "–");
$("#foot-year").textContent = new Date().getFullYear();

$("#village-text").innerHTML = [village.intro, village.move, village.settle, village.faith].map((t) => `<p>${t}</p>`).join("");
$("#village-facts").innerHTML = village.facts
  .map((f) => `<li><strong>${f.big}</strong><span>${f.small}</span></li>`)
  .join("");

renderHome();
markClamped();
document.fonts?.ready.then(() => {
  markClamped();
  if (!reduced) import("./motion.js").then((m) => m.refresh && m.refresh());
});
let clampTimer = 0;
addEventListener("resize", () => {
  clearTimeout(clampTimer);
  clampTimer = setTimeout(markClamped, 150);
});
bindFilters(() => import("./motion.js").then((m) => m.refresh && m.refresh()).catch(() => {}));

$("#chantier-intro").textContent = chantier.intro;
$("#chantier-figures").innerHTML = chantier.figures
  .map((f) => `<article class="fig"><p class="fig__big">${f.big}</p><h3 class="h3">${f.title}</h3><p>${f.text}</p></article>`)
  .join("");
$("#chantier-bell").textContent = `“${chantier.bell}”`;

const list = (title, items) =>
  `<div class="dlist"><h3 class="h3">${title}</h3><ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul></div>`;
$("#daughters").innerHTML = `
  <div>
    <h3 class="h3" style="margin-bottom:16px">Naorina avy eto Antanetibe</h3>
    <div class="dbuilt">
      ${daughters.built
        .map((b) => `<figure><div class="dbuilt__imgs">${img(b.img, b.alt)}${b.img2 ? img(b.img2, b.alt) : ""}</div><figcaption><strong>${b.name}</strong><span>${b.by}</span></figcaption></figure>`)
        .join("")}
    </div>
  </div>
  <div style="display:grid;gap:32px">
    ${list("Manodidina eto Antanetibe (1–2 km)", daughters.near)}
    ${list("Fiangonana miaramandroso", daughters.together)}
    ${list("Faritra misy ny mpivavaka", daughters.regions)}
  </div>`;

$("#jub-msg").textContent = `“${jubilee.message.text}”`;
$("#jub-by").textContent = `${jubilee.message.by}, ${jubilee.message.role}`;
$("#jub-photos").innerHTML = jubilee.photos
  .map((p) => `<figure>${img(p.src, p.alt)}<figcaption>${p.cap}</figcaption></figure>`)
  .join("");

/* ---------- navigation mobile ---------- */
const burger = $("#burger");
const menu = $("#menu");
burger.addEventListener("click", () => {
  const open = burger.getAttribute("aria-expanded") !== "true";
  burger.setAttribute("aria-expanded", String(open));
  menu.classList.toggle("is-open", open);
});
menu.addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    burger.setAttribute("aria-expanded", "false");
    menu.classList.remove("is-open");
  }
});

/* ---------- scènes Three.js (chargées à la demande) ---------- */
const scenes = {};
async function mountScene(el) {
  const kind = el.dataset.scene;
  if (!hasWebGL || scenes[kind]) return;
  const canvas = $("canvas", el);
  try {
    let mod;
    if (kind === "hero") mod = await import("./scenes/hero.js");
    if (kind === "timeline") mod = await import("./scenes/timeline.js");
    if (kind === "jubilee") mod = await import("./scenes/jubilee.js");
    const api = await mod.create(canvas, el, { reduced });
    scenes[kind] = api;
    api.resize();
    new ResizeObserver(() => api.resize()).observe(el);
    if (kind === "timeline") bindTimeline(api);
    if (kind === "jubilee") jubileeReady = true;
    visIO.observe(el);
  } catch (err) {
    console.error("Scène Three.js indisponible", err);
    root.classList.add("no-webgl");
  }
}

let jubileeReady = false;
const visIO = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      const api = scenes[e.target.dataset.scene];
      if (!api) continue;
      if (e.isIntersecting) api.start(e.intersectionRatio);
      else api.stop();
      if (e.target.dataset.scene === "jubilee" && e.intersectionRatio >= 0.4) api.converge?.();
    }
  },
  { threshold: [0, 0.4, 1] }
);

const mountIO = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        mountScene(e.target);
        mountIO.unobserve(e.target);
      }
    }
  },
  { rootMargin: "300px" }
);
document.querySelectorAll("[data-scene]").forEach((el) => mountIO.observe(el));

document.addEventListener("visibilitychange", () => {
  if (document.hidden) Object.values(scenes).forEach((s) => s.stop());
});

/* ---------- frise : jalon actif -> étape 3D + progression ---------- */
let rebindTimeline = () => {};
function bindTimeline(api) {
  const yearEl = $("#stage-year");
  const labelEl = $("#stage-label");
  let current = -2;
  let items = [];
  let ms = [];

  const setStage = (st, m) => {
    if (st !== current) {
      current = st;
      api.setStage(st);
    }
    if (st < 0) {
      yearEl.textContent = m.label;
      labelEl.textContent = "Mbola tsy nisy fiangonana";
    } else {
      yearEl.textContent = stages[st].year;
      labelEl.textContent = stages[st].label;
    }
  };

  const msIO = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          items.forEach((it) => it.classList.toggle("is-active", it === e.target));
          setStage(Number(e.target.dataset.stage), ms[Number(e.target.dataset.i)]);
        }
      }
    },
    { rootMargin: "-45% 0px -45% 0px" }
  );
  const bind = () => {
    msIO.disconnect();
    items = [...document.querySelectorAll(".ms")];
    ms = getEntries("b");
    items.forEach((it) => msIO.observe(it));
    items[0]?.classList.add("is-active");
    current = -2;
    if (ms[0]) setStage(Number(items[0].dataset.stage), ms[0]);
  };
  rebindTimeline = bind;
  bind();

  if (reduced) return;
  import("./motion.js").then((m) => m.scrubTimeline(api));
}

/* ---------- animations de défilement (GSAP) ---------- */
if (!reduced) import("./motion.js").then((m) => m.initMotion());

/* ---------- pages de détail des sampana ---------- */
initSampana({
  reduced,
  hasWebGL,
  afterShowHome: () => {
    // des ajouts ont été faits dans « Fitantanana » : on redessine les frises
    if (takeDirty()) {
      renderHome();
      rebindTimeline();
    }
    markClamped();
    if (!reduced) import("./motion.js").then((m) => (m.killDetailMotion(), m.drawLists?.(), m.refresh()));
  },
  afterShowDetail: () => {
    if (!reduced) import("./motion.js").then((m) => m.detailMotion());
  },
});

/* ---------- images : un squelette doux, puis l'image se dévoile sans à-coup ---------- */
function watchImages(root = document) {
  root.querySelectorAll("img").forEach((im) => {
    if (im.dataset.watched) return;
    im.dataset.watched = "1";
    if (im.complete && im.naturalWidth) return;
    im.dataset.skel = "";
    const done = () => {
      delete im.dataset.skel;
      im.classList.add("is-ready");
    };
    im.addEventListener("load", done, { once: true });
    im.addEventListener("error", () => delete im.dataset.skel, { once: true });
  });
}
watchImages();
new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && watchImages(n)))).observe(document.body, { childList: true, subtree: true });
