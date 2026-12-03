import "./styles.css";
import { RESOURCES, ORDER, mountResource, count, resetDemo, setCurrentUser } from "./resources.js";
import { getSession, mountLogin, logout } from "./auth.js";
import { mountDashboard } from "./dashboard.js";
import { mountLogs } from "./logs.js";
import { mountAccess } from "./access.js";
import { mountMonitor } from "./monitor.js";
import { mountPlaces } from "./places.js";
import { disposeCharts } from "./charts.js";
import { h, $, $$, confirmDialog, toast, esc } from "./util.js";

const I = (d) => `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  dashboard: I('<rect x="3" y="3" width="6" height="8" rx="1.5"/><rect x="11" y="3" width="6" height="4" rx="1.5"/><rect x="11" y="9" width="6" height="8" rx="1.5"/><rect x="3" y="13" width="6" height="4" rx="1.5"/>'),
  olona: I('<circle cx="10" cy="7" r="3.2"/><path d="M3.5 16.5c.8-3 3.2-4.5 6.5-4.5s5.700 1.500 6.500 4.500"/>'),
  mpitandrina: I('<path d="M10 2.500v6M7.500 5h5"/><path d="M4.500 17.500v-5.500l5.500-3.500 5.500 3.500v5.500z"/>'),
  fiainana: I('<path d="M4 3v14"/><circle cx="4" cy="5" r="1.500"/><circle cx="4" cy="10" r="1.500"/><circle cx="4" cy="15" r="1.500"/><path d="M8 5h8M8 10h6M8 15h8"/>'),
  fiangonana: I('<path d="M3 17h14M5 17V9.500L10 6l5 3.500V17M10 6V2.500M8.500 4h3M8.500 17v-4h3v4"/>'),
  sampana: I('<circle cx="7" cy="7" r="2.500"/><circle cx="14" cy="8" r="2"/><path d="M2.500 16c.5-2.700 2.200-4 4.500-4s4 1.300 4.500 4M12.500 12.500c2 0 3.700.9 4.300 3.500"/>'),
  jobily: I('<path d="m10 2.500 2.200 4.700 5.100.7-3.700 3.600.9 5.100L10 14.200l-4.500 2.400.9-5.100L2.700 7.900l5.100-.7z"/>'),
  logs: I('<rect x="3.500" y="2.500" width="13" height="15" rx="2"/><path d="M6.500 7h7M6.500 10h7M6.500 13h4"/>'),
  users: I('<circle cx="10" cy="7" r="3"/><path d="M4 16.500c1-2.800 3.200-4 6-4s5 1.200 6 4"/>'),
  monitor: I('<path d="M2.500 10h3l2-5 3 10 2-5h5"/>'),
  mpampiasa: I('<circle cx="7" cy="7" r="2.500"/><circle cx="14" cy="8" r="2"/><path d="M2.500 16c.5-2.700 2.200-4 4.500-4s4 1.300 4.500 4M12.500 12.500c2 0 3.700.9 4.300 3.500"/>'),
  toerana: I('<path d="M10 17.500s5.500-4.800 5.500-9.200a5.500 5.500 0 0 0-11 0c0 4.400 5.500 9.200 5.500 9.200z"/><circle cx="10" cy="8.300" r="2"/>'),
  pin: I('<path d="M10 17.500s5.500-4.800 5.500-9.200a5.500 5.500 0 0 0-11 0c0 4.400 5.500 9.200 5.500 9.200z"/><circle cx="10" cy="8.300" r="2"/>'),
};
const NAV = [
  { group: null, items: [{ id: "dashboard", label: "Tabilao fanaraha-maso" }] },
  { group: "Votoatiny", items: ORDER.map((k) => ({ id: k, label: RESOURCES[k].title })) },
  { group: "Rafitra", items: [{ id: "logs", label: "Logs" }, { id: "mpampiasa", label: "Mpampiasa sy zo" }, { id: "monitor", label: "Fanaraha-maso ny tranonkala" }, { id: "toerana", label: "Toerana (Google Maps)" }] },
];
const app = $("#app");
let stop = null;

function showLogin(notice = "") {
  stop?.(); stop = null; document.body.classList.remove("noscroll");
  app.className = "app--login"; const off = mountLogin(app, { notice, onSuccess: (s) => { off?.(); startApp(s); } });
}

function startApp(session) {
  setCurrentUser({ name: session.name, email: session.email });
  const initials = session.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const ac = new AbortController(), { signal } = ac; let alive = true;
  app.className = "";
  app.innerHTML = `
    <a class="skip" href="#main">Mankany amin’ny votoatiny</a>
    <header class="top"><button class="ib ib--light" id="menu" type="button" aria-label="Sokafy ny menio" aria-expanded="false" aria-controls="side"><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button><span class="top__t">FJKM Antanetibe · Back office</span></header>
    <div class="scrim" id="scrim" hidden></div>
    <aside class="side" id="side" aria-label="Menio lehibe">
      <div class="brand"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="9" fill="#FAF7F0"/><path d="M17 6v6M14 9h6M9 27V17l8-5 8 5v10z" fill="none" stroke="#6B4A2F" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M14.500 27v-6h5v6" fill="#2F6B5E"/></svg><div><b>FJKM Antanetibe</b><span>Back office · Fitiavana</span></div></div>
      <nav>${NAV.map((g) => `${g.group ? `<p class="nav__g">${g.group}</p>` : ""}<ul>${g.items.map((it) => it.soon ? `<li><span class="nav__i is-soon" aria-disabled="true">${ICONS[it.id]}<span>${it.label}</span><em>Ho avy</em></span></li>` : `<li><a class="nav__i" href="#${it.id}" data-r="${it.id}">${ICONS[it.id] || ICONS.logs}<span>${it.label}</span>${RESOURCES[it.id] ? `<em class="n" data-n="${it.id}"></em>` : ""}</a></li>`).join("")}</ul>`).join("")}</nav>
      <div class="side__f"><div class="me"><span class="me__a" aria-hidden="true">${esc(initials)}</span><div><b>${esc(session.name)}</b><span>${esc(session.roleName)}</span></div></div><div class="side__a"><button type="button" class="lnk lnk--light" id="reset">Averina ny angona demo</button><button type="button" class="btn btn--out-light btn--sm" id="logout">Hivoaka</button></div></div>
    </aside>
    <main id="main" class="main" tabindex="-1"><div id="view"></div></main>`;
  const side = $("#side"), scrim = $("#scrim"), menu = $("#menu");
  const setMenu = (open) => { side.classList.toggle("is-open", open); scrim.hidden = !open; menu.setAttribute("aria-expanded", String(open)); document.body.classList.toggle("noscroll", open); };
  menu.addEventListener("click", () => setMenu(!side.classList.contains("is-open")));
  scrim.addEventListener("click", () => setMenu(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && side.classList.contains("is-open")) { setMenu(false); menu.focus(); } }, { signal });
  const counts = () => $$("[data-n]").forEach((el) => (el.textContent = count(el.dataset.n)));

  let token = 0;
  async function route() {
    if (!alive) return;
    const id = (location.hash || "#dashboard").slice(1); const PAGES = { dashboard: "Tabilao", logs: "Logs", mpampiasa: "Mpampiasa sy zo", monitor: "Fanaraha-maso ny tranonkala", toerana: "Toerana (Google Maps)" };
    const valid = PAGES[id] || (RESOURCES[id] && id !== "mpampiasa") ? id : "dashboard";
    const my = ++token; disposeCharts(); setMenu(false); $$("dialog[open]").forEach((d) => d.close());
    $$("[data-r]").forEach((a) => (a.getAttribute("data-r") === valid ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    const view = $("#view"); view.className = "view"; view.innerHTML = "";
    document.title = `${PAGES[valid] || RESOURCES[valid].title} · FJKM Antanetibe back office`;
    if (valid === "dashboard") await mountDashboard(view); else if (valid === "logs") await mountLogs(view); else if (valid === "mpampiasa") mountAccess(view); else if (valid === "monitor") await mountMonitor(view); else if (valid === "toerana") mountPlaces(view); else mountResource(view, valid);
    if (my !== token || !alive) return; counts(); scrollTo(0, 0); $("h1", view)?.setAttribute("tabindex", "-1");
  }
  addEventListener("hashchange", route, { signal });
  const mo = new MutationObserver(counts); mo.observe($("#view"), { childList: true, subtree: true });
  $("#reset").addEventListener("click", async () => { if (await confirmDialog({ title: "Averina ny angona demo?", body: "Ho foana ny fanovana rehetra natao tao amin’ity navigateur ity ary hiverina ny angona voalohany.", ok: "Averina", danger: true })) { resetDemo(); toast("Voaverina ny angona demo"); route(); } });
  $("#logout").addEventListener("click", () => { logout(session); location.hash = "#dashboard"; showLogin("Tafavoaka ianao. Veloma!"); });
  stop = () => { alive = false; token++; ac.abort(); mo.disconnect(); disposeCharts(); $$("dialog[open]").forEach((d) => d.close()); };
  route();
}

const s0 = getSession();
if (s0) startApp(s0); else showLogin();
