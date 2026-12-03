export const MONTHS = ["Janoary","Febroary","Martsa","Aprily","Mey","Jona","Jolay","Aogositra","Septambra","Oktobra","Novambra","Desambra"];
export const MONTHS_S = ["Jan","Feb","Mar","Apr","Mey","Jon","Jol","Aog","Sep","Okt","Nov","Des"];
export const DAYS_S = ["Alah","Alats","Tal","Alar","Alak","Zom","Asab"];
export const DAYS = ["Alahady","Alatsinainy","Talata","Alarobia","Alakamisy","Zoma","Asabotsy"];
export const nf = new Intl.NumberFormat("fr-FR");
export const pf = (v, d = 1) => v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function h(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export function fmtDate(iso, withTime = false) {
  const d = new Date(iso);
  const base = `${d.getDate()} ${MONTHS_S[d.getMonth()]} ${d.getFullYear()}`;
  return withTime ? `${base}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : base;
}
export function ymLabel(ym) { const [y, m] = ym.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; }
export function prevYm(ym) { let [y, m] = ym.split("-").map(Number); m--; if (m < 1) { m = 12; y--; } return `${y}-${String(m).padStart(2, "0")}`; }
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function slug(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "vaovao"; }
let tipEl;
export function tip() {
  if (!tipEl) { tipEl = h(`<div class="tip" role="status" hidden></div>`); document.body.appendChild(tipEl); }
  return {
    show(html, x, y) { tipEl.innerHTML = html; tipEl.hidden = false; const r = tipEl.getBoundingClientRect(); let L = x + 14, T = y + 14; if (L + r.width > innerWidth - 8) L = x - r.width - 14; if (T + r.height > innerHeight - 8) T = y - r.height - 14; tipEl.style.left = Math.max(8, L) + "px"; tipEl.style.top = Math.max(8, T) + "px"; },
    at(html, el) { const b = el.getBoundingClientRect(); this.show(html, b.left + b.width / 2, b.top + b.height / 2); },
    hide() { tipEl.hidden = true; },
  };
}
let toastWrap;
export function toast(msg, action) {
  if (!toastWrap) { toastWrap = h(`<div class="toasts" aria-live="polite"></div>`); document.body.appendChild(toastWrap); }
  const t = h(`<div class="toast"><span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ""}</div>`);
  toastWrap.appendChild(t);
  const kill = () => t.remove();
  if (action) t.querySelector("button").onclick = () => { action.run(); kill(); };
  setTimeout(kill, action ? 7000 : 3200);
}
export function confirmDialog({ title, body, ok = "Eny", danger = false }) {
  return new Promise((res) => {
    const d = h(`<dialog class="dlg"><form method="dialog"><h3>${esc(title)}</h3><p>${body}</p><div class="dlg__row"><button class="btn" value="no">Foano</button><button class="btn ${danger ? "btn--danger" : "btn--primary"}" value="yes" autofocus>${esc(ok)}</button></div></form></dialog>`);
    document.body.appendChild(d);
    d.addEventListener("close", () => { res(d.returnValue === "yes"); d.remove(); });
    d.showModal();
  });
}
