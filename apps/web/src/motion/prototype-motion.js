/* global document */
// Copy of fjkm-antanetibe/src/motion.js: keep both in step.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Progression de la frise : le scroll est lissé (scrub) avant d'atteindre la caméra Three.js.
export function scrubTimeline(api) {
  ScrollTrigger.create({
    trigger: "#frise",
    start: "top top",
    end: "bottom bottom",
    scrub: 0.8,
    onUpdate: (self) => api.setProgress(self.progress),
  });
  api.setProgress(0);
}

export function drawLists() {
  ScrollTrigger.getAll().forEach((t) => t.vars.id === "hist-draw" && !t.trigger?.isConnected && t.kill());
  document.querySelectorAll(".hist__list:not([data-draw])").forEach((list) => {
    list.dataset.draw = "1";
    gsap.fromTo(list, { "--draw": 0 }, { "--draw": 1, ease: "none", scrollTrigger: { id: "hist-draw", trigger: list, start: "top 60%", end: "bottom 60%", scrub: 0.6 } });
  });
}

export function initMotion() {
  // le trait de la frise se dessine avec le défilement
  const list = document.querySelector(".frise__list");
  if (list) {
    gsap.fromTo(
      list,
      { "--draw": 0 },
      { "--draw": 1, ease: "none", scrollTrigger: { trigger: list, start: "top 60%", end: "bottom 60%", scrub: 0.6 } }
    );
  }

  // chiffres du chantier : décompte quand la colonne entre à l'écran
  $$(".fig__big").forEach((el) => {
    const m = el.textContent.match(/^(\d+)(.*)$/);
    if (!m) return;
    const end = Number(m[1]);
    const rest = m[2];
    const o = { v: 0 };
    ScrollTrigger.create({
      trigger: el,
      start: "top 85%",
      once: true,
      onEnter: () =>
        gsap.to(o, {
          v: end,
          duration: end > 100 ? 1.8 : 1.1,
          ease: "power3.out",
          onUpdate: () => (el.textContent = Math.round(o.v) + rest),
          onComplete: () => (el.textContent = end + rest),
        }),
    });
    el.textContent = 0 + rest;
  });

  // photos : l'image se dévoile du bas vers le haut, entière (aucun recadrage, aucun zoom)
  $$(".ms figure, .dbuilt figure, .jub__photos figure, .village__fig").forEach((fig) => {
    const im = fig.querySelector("img");
    if (!im) return;
    gsap.fromTo(
      im,
      { clipPath: "inset(100% 0% 0% 0% round 14px)" },
      {
        clipPath: "inset(0% 0% 0% 0% round 14px)",
        duration: 1.1,
        ease: "power3.inOut",
        clearProps: "clipPath",
        scrollTrigger: { trigger: fig, start: "top 88%", once: true },
      }
    );
  });

  // mpitandrina : les arches se lèvent l'une après l'autre
  const arches = $$(".pastor");
  if (arches.length) {
    gsap.fromTo(
      arches,
      { clipPath: "inset(100% 0% 0% 0% round 100px 100px 14px 14px)", y: 24 },
      {
        clipPath: "inset(0% 0% 0% 0% round 100px 100px 14px 14px)",
        y: 0,
        duration: 0.9,
        ease: "power3.out",
        stagger: 0.07,
        scrollTrigger: { trigger: "#pastors", start: "top 80%", once: true },
      }
    );
  }

  // frises « liste » (intégrée + ajoutées) : le filet vert se trace avec le défilement
  drawLists();

  // registre des sampana : le filet de chaque ligne se trace
  $$(".led").forEach((row) => {
    gsap.fromTo(
      row,
      { "--rule": 0 },
      { "--rule": 1, duration: 0.9, ease: "power2.out", scrollTrigger: { trigger: row, start: "top 90%", once: true } }
    );
  });

  // sarintany : cercles, repères, puis l'épingle qui tombe sur l'église
  const loc = document.querySelector("#locator");
  if (loc) {
    const tl = gsap.timeline({ scrollTrigger: { trigger: loc, start: "top 75%", once: true } });
    tl.from(loc.querySelectorAll(".loc__rings circle"), { scale: 0, transformOrigin: "320px 320px", duration: 0.9, stagger: 0.12, ease: "power3.out" })
      .from(loc.querySelectorAll(".loc__ringlbl text"), { opacity: 0, duration: 0.4, stagger: 0.08 }, "-=0.5")
      .from(loc.querySelectorAll(".loc__lm .lm"), { opacity: 0, duration: 0.5, stagger: 0.12 }, "-=0.2")
      .from(loc.querySelectorAll(".loc__dir line"), { opacity: 0, duration: 0.5 }, "-=0.2")
      .from(loc.querySelectorAll(".loc__dirlbl text"), { opacity: 0, duration: 0.4, stagger: 0.1 }, "<")
      .from(loc.querySelector(".loc__drop"), { y: -110, opacity: 0, duration: 0.7, ease: "bounce.out" }, "-=0.1")
      .from(loc.querySelector(".loc__name"), { opacity: 0, duration: 0.5 }, "-=0.3");
  }
}

export function refresh() {
  ScrollTrigger.refresh();
}

// pages de détail (Jobily, Olona, années) : même langage que l'accueil — filets qui se tracent,
// nombres qui montent, photos qui se dévoilent. Tout est défait quand on quitte la page.
let dctx = null;
export function killDetailMotion() {
  dctx?.revert();
  dctx = null;
}
export function detailMotion() {
  killDetailMotion();
  const root = document.querySelector("#detail");
  if (!root || root.hidden) return;
  dctx = gsap.context(() => {
    root.querySelectorAll(".jb").forEach((sec) => {
      const rule = sec.querySelector(".jb__rule");
      if (rule) gsap.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: "power2.out", scrollTrigger: { trigger: sec, start: "top 80%", once: true } });
      const num = sec.querySelector("[data-count]");
      if (num) {
        const end = Number(num.dataset.count);
        const o = { v: 0 };
        gsap.to(o, { v: end, duration: 1.4, ease: "power3.out", scrollTrigger: { trigger: sec, start: "top 80%", once: true }, onUpdate: () => (num.textContent = Math.round(o.v)), onComplete: () => (num.textContent = end) });
        num.textContent = "0";
      }
      const body = sec.querySelectorAll(".jb__facts li, .jb__verse, .dpeople li");
      if (body.length) gsap.from(body, { y: 14, opacity: 0, duration: 0.6, stagger: 0.07, ease: "power2.out", scrollTrigger: { trigger: sec, start: "top 70%", once: true }, clearProps: "all" });
    });
    root.querySelectorAll(".jb__photos, .dphotos, .ogroup__photo").forEach((box) => {
      box.querySelectorAll("figure img").forEach((img, i) => {
        gsap.fromTo(img, { clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)", duration: 0.9, delay: (i % 3) * 0.08, ease: "power3.out", scrollTrigger: { trigger: img, start: "top 92%", once: true }, clearProps: "clipPath" });
      });
    });
  }, root);
  ScrollTrigger.refresh();
}
