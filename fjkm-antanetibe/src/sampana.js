import { getSampana, getSampanaBySlug } from "./store.js";
import { sizeAttr } from "./image-sizes.js";
import { parseHash, entryPage, olonaPage, jobilyPage } from "./pages.js";
import { adminPage } from "./admin.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const sizeOf = (ph) => (ph.w ? ` width="${ph.w}" height="${ph.h}"` : sizeAttr(ph.src.replace(/\.jpg$/, "")));
const altOf = (page, ph) => `Sary avy amin’ny sampana ${page.code}${ph.cap ? `: ${ph.cap}` : ""}`;

function block(b) {
  const p = (b.p || []).map((t) => `<p>${esc(t)}</p>`).join("");
  const kv = b.kv ? `<dl class="kv">${b.kv.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : "";
  const ul = b.ul ? `<ul class="dlist2">${b.ul.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "";
  const after = (b.after || []).map((t) => `<p class="dafter">${esc(t)}</p>`).join("");
  return `<section class="dblock">${b.h ? `<h3 class="h3">${esc(b.h)}</h3>` : ""}${p}${kv}${ul}${after}</section>`;
}

function photos(page) {
  if (!page.photos.length) return "";
  return `<div class="dphotos" aria-label="Sary">${page.photos
    .map(
      (ph, i) => `<figure class="dphoto">
        <button class="dphoto__btn" type="button" data-zoom="${i}" aria-label="Hanitatra ny sary">
          <img src="${ph.src}" alt="${esc(altOf(page, ph))}" decoding="async"${sizeOf(ph)}>
        </button>
        ${ph.cap ? `<figcaption class="cap">${esc(ph.cap)}</figcaption>` : ""}
      </figure>`
    )
    .join("")}</div>`;
}

function verses(page) {
  const list = page.verses || [];
  if (!list.length) return "";
  return `<aside class="dverse"><h3 class="h3">Teny atao ho fanamarihana ny taon-jobily</h3>${list
    .map((v) => `<blockquote><p>“${esc(v.text)}”</p>${v.ref ? `<footer>${esc(v.ref)}</footer>` : ""}</blockquote>`)
    .join("")}</aside>`;
}

function pager(page) {
  const order = getSampana();
  const i = order.findIndex((x) => x.id === page.id);
  const prev = order[(i - 1 + order.length) % order.length];
  const next = order[(i + 1) % order.length];
  const card = (p, label, cls) =>
    `<a class="dpager__a ${cls}" href="#sampana-${p.id}" data-sampana="${p.id}"><span class="cap">${label}</span><strong>${esc(p.title || p.code)}</strong><span class="dpager__code">${esc(p.code)} · ${p.year}</span></a>`;
  return `<nav class="dpager" aria-label="Sampana hafa">${card(prev, "Sampana teo aloha", "dpager__a--prev")}${card(next, "Sampana manaraka", "dpager__a--next")}</nav>`;
}

export function renderDetail(page) {
  const solo = !page.photos.length ? " dgrid--solo" : page.photos.length >= 6 ? " dgrid--wide" : "";
  return `
  <div class="dwrap">
    <a class="dback" href="#sampana"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Ny sampana rehetra</a>
    <header class="dhead">
      <p class="when">${esc(page.code)} · ${page.year}</p>
      <h1 class="h1 dtitle" id="d-title" tabindex="-1">${esc(page.title || page.code)}</h1>
      ${page.founded ? `<p class="dfounded"><span>Niorina</span> ${esc(page.founded)}</p>` : ""}
      <span class="rule"></span>
    </header>
    <div class="dgrid${solo}">
      <div class="dtext">${page.blocks.map(block).join("")}${verses(page)}</div>
      ${photos(page)}
    </div>
    ${pager(page)}
  </div>`;
}

/* ---------- routage : #sampana-<slug> · #taona-b3 · #olona ---------- */
export function initSampana({ reduced, hasWebGL, afterShowHome, afterShowDetail }) {
  const home = $("#home");
  const detail = $("#detail");
  const loader = $("#loader");
  const bar = $("#loader-bar");
  const label = $("#loader-name");
  const lightbox = $("#lightbox");
  const lbImg = $("#lightbox-img");
  const lbCap = $("#lightbox-cap");
  const homeTitle = document.title;
  history.scrollRestoration = "manual"; // c'est nous qui replaçons l'écran au retour
  let current = null; // clé de la page affichée
  let view = null;
  let busy = false;
  const scenes = {};
  const tried = {};

  // contenu d'une route : html, titre, photos à précharger, scène de chargement
  function viewFor(r) {
    if (r.kind === "sampana") {
      const page = getSampanaBySlug(r.id);
      if (!page) return null;
      return {
        html: renderDetail(page),
        title: `${page.code} · FJKM Antanetibe Fitiavana`,
        photos: page.photos.map((ph) => ({ src: ph.src, cap: ph.cap || "", alt: altOf(page, ph) })),
        label: `Eo am-panorenana ny tantaran’ny ${page.code}…`,
        scene: "church",
      };
    }
    if (r.kind === "taona") return entryPage(r.id);
    if (r.kind === "admin") return adminPage();
    if (r.kind === "olona") return olonaPage();
    if (r.kind === "jobily") return jobilyPage();
    return null;
  }

  function showDetail(r) {
    const v = viewFor(r);
    if (!v) return showHome();
    current = r.key;
    view = v;
    detail.innerHTML = v.html;
    v.onShow?.(detail);
    home.hidden = true;
    detail.hidden = false;
    document.title = v.title;
    scrollTo({ top: 0, behavior: "instant" });
    $("#d-title", detail)?.focus({ preventScroll: true });
    afterShowDetail?.();
  }

  function showHome() {
    const was = current;
    current = null;
    view = null;
    detail.hidden = true;
    detail.innerHTML = "";
    home.hidden = false;
    document.title = homeTitle;
    afterShowHome?.();
    // une ancre du menu gagne ; sinon on revient à la ligne qu'on vient de quitter
    const id = location.hash.slice(1);
    const byHash = id ? document.getElementById(id) : null;
    const byLine = was ? $(`[data-route-key="${was}"]`) || $(`.led[data-slug="${was.replace(/^sampana-/, "")}"]`) : null;
    if (byHash) byHash.scrollIntoView({ behavior: "instant" });
    else if (byLine) byLine.scrollIntoView({ block: "center", behavior: "instant" });
    else scrollTo({ top: 0, behavior: "instant" });
  }

  function route() {
    const r = parseHash(location.hash);
    if (r) {
      if (r.key !== current) showDetail(r);
      return;
    }
    if (current) showHome();
    else if (!home.hidden && location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) el.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
    }
  }

  async function ensureScene(name) {
    if (scenes[name] || tried[name] || !hasWebGL || reduced) return scenes[name];
    tried[name] = true;
    try {
      const mod = await (name === "prayer" ? import("./scenes/prayer.js") : name === "dove" ? import("./scenes/dove.js") : import("./scenes/loader.js"));
      const canvas = $(`canvas[data-lscene="${name}"]`, loader);
      scenes[name] = await mod.create(canvas, $(".loader__stage", loader));
    } catch (e) {
      console.error("Animation de chargement indisponible", e);
    }
    return scenes[name];
  }

  // charge et décode TOUTES les photos de la page pendant l'animation
  const preload = (v, onTick) => {
    let n = 0;
    const total = v.photos.length;
    onTick?.(0, total);
    return Promise.all(
      v.photos.map(
        (ph) =>
          new Promise((res) => {
            const im = new Image();
            const fin = () => {
              onTick?.(++n, total);
              res();
            };
            im.onload = () => (im.decode ? im.decode().then(fin, fin) : fin());
            im.onerror = fin;
            im.src = ph.src;
          })
      )
    );
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function navigate(key) {
    const r = parseHash(`#${key}`);
    if (!r || busy) return;
    const v = viewFor(r);
    if (!v) return;
    if (reduced || v.instant) {
      location.hash = key;
      return;
    }
    busy = true;
    label.textContent = v.label;
    bar.style.transform = "scaleX(0)";
    loader.dataset.lscene = v.scene;
    loader.hidden = false;
    document.documentElement.classList.add("is-loading");
    requestAnimationFrame(() => loader.classList.add("is-in"));

    const countEl = $("#loader-count");
    countEl.textContent = "";
    const photosReady = preload(v, (n, total) => (countEl.textContent = total ? `Sary ${n}/${total}` : ""));
    const scene = await ensureScene(v.scene);
    const DURATION = v.scene === "prayer" ? 2.6 : v.scene === "dove" ? 3.0 : 2.3;
    if (scene) {
      await scene.play(DURATION, (p) => (bar.style.transform = `scaleX(${p})`));
    } else {
      // sans WebGL : la barre seule fait le travail
      const t0 = performance.now();
      await new Promise((res) => {
        const f = (now) => {
          const p = Math.min(1, (now - t0) / 1000 / 1.2);
          bar.style.transform = `scaleX(${p})`;
          p < 1 ? requestAnimationFrame(f) : res();
        };
        requestAnimationFrame(f);
      });
    }
    await Promise.race([photosReady, sleep(10000)]); // la page s'ouvre quand toutes les photos sont prêtes
    await sleep(220); // la scène reste un instant, terminée

    location.hash = key; // déclenche route() -> showDetail
    if (current !== key) showDetail(r);

    loader.classList.remove("is-in");
    await sleep(380);
    loader.hidden = true;
    scene?.stop?.();
    document.documentElement.classList.remove("is-loading");
    busy = false;
  }

  // clic sur toute entrée : sampana, année d'une frise, page des personnages
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-route], a[data-sampana]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    navigate(a.dataset.route || `sampana-${a.dataset.sampana}`);
  });

  addEventListener("hashchange", route);

  // sauts internes de la page Jobily (pas de changement de hash)
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-jump]");
    if (!b) return;
    document.getElementById(b.dataset.jump)?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
  });

  // agrandir une photo
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-zoom]");
    if (!btn || !view) return;
    const ph = view.photos[Number(btn.dataset.zoom)];
    if (!ph) return;
    lbImg.src = ph.src;
    lbImg.alt = ph.alt || "";
    lbCap.textContent = ph.cap || "";
    lightbox.showModal?.();
  });
  lightbox?.addEventListener("click", () => lightbox.close());

  // arrivée directe sur une page
  const first = parseHash(location.hash);
  if (first) showDetail(first);
}
