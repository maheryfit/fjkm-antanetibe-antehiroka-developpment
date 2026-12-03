// Couche de données du back office. Toutes les fonctions sont asynchrones et renvoient des données DÉMO déterministes.
// Pour brancher Google Analytics 4 : remplacer le corps de chaque fonction par un appel à votre proxy serveur
// (Data API `runReport`), en gardant la forme des objets renvoyés ci-dessous.
import { rng, prevYm } from "./util.js";

export const NOW = new Date("2026-12-02T09:30:00");
export const COUNTRIES = [
  { id: "mg", name: "Madagasikara", color: "#18917A" },
  { id: "fr", name: "Frantsa", color: "#B4682B" },
  { id: "us", name: "Etazonia", color: "#3B7FC4" },
  { id: "ca", name: "Kanada", color: "#D29A1E" },
  { id: "ch", name: "Soisa", color: "#7A5BC7" },
  { id: "xx", name: "Hafa", color: "#9A9486" },
];
export const PAGES = [
  { id: "home", name: "Fandraisana", path: "/" },
  { id: "fiainana", name: "Ny fiainan’ny tanàna sy ny fiangonana", path: "/#fiainana", short: "Fiainana" },
  { id: "fanorenana", name: "Fanorenana ny fiangonana", path: "/#fanorenana", short: "Fanorenana" },
  { id: "olona", name: "Olona voalaza", path: "/#olona", short: "Olona" },
  { id: "mpitandrina", name: "Mpitandrina", path: "/#mpitandrina", short: "Mpitandrina" },
  { id: "sampana", name: "Sampana", path: "/#sampana", short: "Sampana" },
  { id: "jobily", name: "Jobily", path: "/#jobily-tantara", short: "Jobily" },
  { id: "toerana", name: "Toerana sy fotoana", path: "/#toerana", short: "Toerana" },
];

const MONTH_LIST = (() => { const a = []; for (let y = 2024; y <= 2026; y++) for (let m = 1; m <= 12; m++) a.push(`${y}-${String(m).padStart(2, "0")}`); return a; })();
const SEASON = [0.86, 0.84, 0.95, 1.22, 0.96, 0.92, 0.98, 0.9, 1.0, 1.04, 1.1, 1.3]; // Paska (avril) et Noely (décembre)
function monthlyTotals() {
  const r = rng(1873); const out = {};
  MONTH_LIST.forEach((ym, i) => { const [y, m] = ym.split("-").map(Number); const base = 1180 * Math.pow(1.0215, i); out[ym] = Math.round(base * SEASON[m - 1] * (0.94 + r() * 0.12)); });
  out["2026-12"] = Math.round(out["2026-12"] * 2 / 31 * 1.1); // décembre en cours (2 jours)
  return out;
}
const TOTALS = monthlyTotals();
const SHARE = { mg: 0.58, fr: 0.24, us: 0.06, ca: 0.04, ch: 0.03 };
function countriesFor(ym) {
  const r = rng(Number(ym.replace("-", "")));
  const t = TOTALS[ym]; const raw = {}; let sum = 0;
  for (const [k, v] of Object.entries(SHARE)) { raw[k] = v * (0.93 + r() * 0.14); sum += raw[k]; }
  const major = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Math.round((v / (sum + 0.09)) * t)]));
  major.xx = t - Object.values(major).reduce((a, b) => a + b, 0);
  return COUNTRIES.map((c) => ({ ...c, visits: major[c.id] }));
}
const DAY_W = [1.0, 0.16, 0.12, 0.15, 0.14, 0.2, 0.34]; // Alahady = jour de culte
const PAGE_W = [1, 0.52, 0.36, 0.42, 0.3, 0.46, 0.27, 0.58];
function heatFor(ym) {
  const r = rng(Number(ym.replace("-", "")) * 7);
  const t = TOTALS[ym]; const norm = DAY_W.reduce((a, b) => a + b, 0);
  return PAGES.map((p, pi) => ({ ...p, days: DAY_W.map((w, di) => Math.round((t * 1.7 * PAGE_W[pi] / PAGE_W.reduce((a, b) => a + b, 0)) * (w / norm) * (0.86 + r() * 0.28))) }));
}
// Boutons du site public suivis (clics). Remplacer par les évènements GA4 « click » (eventName + customEvent:button_name).
export const BUTTONS = [
  { id: "more", label: "Hamaky bebe kokoa", w: 0.34 },
  { id: "photos", label: "Jereo ny sary", w: 0.18 },
  { id: "filter", label: "Sivana ny frise", w: 0.16 },
  { id: "sampana", label: "Sampana : jereo ny pejy", w: 0.12 },
  { id: "map", label: "Toerana sy lalana", w: 0.11 },
  { id: "jobily", label: "Jobily : jereo ny tantara", w: 0.09 },
];
function actionsFor(ym) {
  const r = rng(Number(ym.replace("-", "")) * 13);
  const [y, m] = ym.split("-").map(Number); const idx = (y - 2024) * 12 + m - 1;
  const clicks = Math.round((TOTALS[ym] ?? 0) * (0.74 + idx * 0.006) * (0.95 + r() * 0.1)); // clics par visiteur en hausse au fil des mois
  const top = BUTTONS.map((b) => ({ ...b, clicks: Math.round(clicks * b.w * (0.92 + r() * 0.16)) })).sort((a, b) => b.clicks - a.clicks);
  return { clicks, visitors: TOTALS[ym] ?? 0, top };
}

// ---- journaux (60 jours glissants) ------------------------------------------------------------
const ADMINS = [["fitahiana@fjkm-antanetibe.mg", "Fitahiana Mahery"], ["rasoa@fjkm-antanetibe.mg", "Rasoa Hanitra"], ["tsiory@fjkm-antanetibe.mg", "Tsiory Andry"]];
const CITIES = [["Antananarivo", "MG", "41.204.12.0"], ["Antananarivo", "MG", "197.158.40.0"], ["Paris", "FR", "92.184.7.0"], ["Lyon", "FR", "78.192.33.0"], ["Montréal", "CA", "142.120.5.0"], ["Moscou", "RU", "95.173.1.0"], ["Hô Chi Minh-Ville", "VN", "14.161.9.0"]];
const DEVICES = ["Chrome 131 · Windows", "Safari 18 · iPhone", "Chrome 131 · Android", "Firefox 133 · macOS", "Edge 131 · Windows"];
const ERRORS = [
  ["warning", 404, "/olona/ratovelo-1873", "Pejy tsy hita (lien ancien)"],
  ["warning", 404, "/assets/photos/mpitandrina-12.jpg", "Sary tsy hita"],
  ["error", 500, "/api/olona", "Erreur interne du serveur lors de la lecture des olona"],
  ["error", 502, "/api/jobily", "Passerelle indisponible (délai dépassé)"],
  ["warning", 429, "/api/olona", "Trop de requêtes depuis une même adresse"],
  ["error", 0, "main.js:212", "TypeError: Cannot read properties of undefined (reading 'photos')"],
  ["critical", 503, "/", "Service indisponible (redémarrage de l’hébergeur)"],
  ["warning", 301, "/jobily", "Redirection en boucle évitée"],
  ["error", 500, "/api/sampana", "Erreur interne du serveur lors de l’enregistrement"],
];
let LOGS;
// Connexions réelles faites sur ce navigateur (login/logout/échecs) : ajoutées en tête des logs de connexion.
const CONN_KEY = "fjkm.bo.connlog";
function storedConn() { try { return JSON.parse(localStorage.getItem(CONN_KEY) || "[]"); } catch { return []; } }
export function recordConn(e) {
  const row = { id: "a" + Date.now() + Math.floor(Math.random() * 1000), ts: Date.now(), ip: "—", city: "Antananarivo", country: "MG", device: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Finday" : "Ordinatera", reason: "", ...e };
  try { localStorage.setItem(CONN_KEY, JSON.stringify([row, ...storedConn()].slice(0, 50))); } catch { /* ignore */ }
  if (LOGS) LOGS.conn.unshift(row);
}
export function buildLogs() {
  if (LOGS) return LOGS;
  const r = rng(20261202); const conn = []; const errs = []; const DAY = 86400000;
  const start = new Date("2026-10-01T00:00:00").getTime();
  const end = NOW.getTime();
  for (let t = start; t < end; t += DAY) {
    const nConn = 2 + Math.floor(r() * 4);
    for (let i = 0; i < nConn; i++) {
      const [email, name] = ADMINS[Math.floor(r() * ADMINS.length)]; const c = CITIES[r() < 0.78 ? Math.floor(r() * 2) : Math.floor(r() * CITIES.length)];
      const ts = t + Math.floor(r() * DAY); if (ts > end) continue;
      const bad = r() < (c[1] === "RU" || c[1] === "VN" ? 0.95 : 0.07);
      conn.push({ ts, email, name, event: bad ? "failed" : "login", ip: c[2] + Math.floor(r() * 250), city: c[0], country: c[1], device: DEVICES[Math.floor(r() * DEVICES.length)], reason: bad ? (r() < 0.7 ? "Teny miafina diso" : "Kaonty voasivana (5 fanandramana)") : "" });
      if (!bad && r() < 0.8) conn.push({ ts: ts + (600 + Math.floor(r() * 3000)) * 1000, email, name, event: "logout", ip: c[2] + "1", city: c[0], country: c[1], device: DEVICES[0], reason: "" });
    }
    const nErr = Math.floor(r() * (new Date(t).getMonth() === 9 ? 3.4 : 2.3));
    for (let i = 0; i < nErr; i++) {
      const e = ERRORS[Math.floor(Math.pow(r(), 1.6) * ERRORS.length)]; const ts = t + Math.floor(r() * DAY); if (ts > end) continue;
      errs.push({ ts, level: e[0], code: e[1], path: e[2], message: e[3], count: 1 + Math.floor(Math.pow(r(), 3) * 40), stack: e[1] === 0 ? "at renderOlona (main.js:212:19)\nat HTMLDivElement.<anonymous> (main.js:88:7)" : `GET ${e[2]} → ${e[1]}\nreferer: https://fjkm-antanetibe.mg/`, resolved: ts < end - 9 * DAY && r() < 0.8 });
    }
  }
  conn.sort((a, b) => b.ts - a.ts); errs.sort((a, b) => b.ts - a.ts);
  LOGS = { conn: [...storedConn(), ...conn.map((x, i) => ({ id: "c" + i, ...x }))], errs: errs.map((x, i) => ({ id: "e" + i, ...x })) };
  return LOGS;
}
const ym = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
function incidentsFor(m) {
  const L = buildLogs(); const inLogs = L.errs.some((e) => ym(e.ts) === m);
  if (inLogs) return L.errs.filter((e) => ym(e.ts) === m && e.level !== "warning").length;
  return 6 + Math.round(rng(Number(m.replace("-", "")) + 3)() * 14);
}

// ---- API publique -----------------------------------------------------------------------------
const wait = (v) => new Promise((res) => setTimeout(() => res(v), 120));
export const months = () => MONTH_LIST.filter((m) => m <= "2026-11").reverse();
export const DEFAULT_MONTH = "2026-11";
export const getOverview = (m) => wait((() => {
  const p = prevYm(m); const six = []; let c = m; for (let i = 0; i < 6; i++) { six.unshift(c); c = prevYm(c); }
  return {
    month: m, prev: p,
    visitors: { value: TOTALS[m] ?? 0, prev: TOTALS[p] ?? 0, series: six.map((k) => TOTALS[k] ?? 0) },
    actions: (() => { const c = actionsFor(m), q = actionsFor(p); return { value: c.clicks, prev: q.clicks, series: six.map((k) => actionsFor(k).clicks), perVisitor: c.visitors ? c.clicks / c.visitors : 0, prevPerVisitor: q.visitors ? q.clicks / q.visitors : 0, top: c.top }; })(),
    incidents: { value: incidentsFor(m), prev: incidentsFor(p), series: six.map(incidentsFor) },
  };
})());
export const getCountries = (m) => wait(countriesFor(m));
export const getPagesHeat = (m) => wait(heatFor(m));
export const getMonthlyByYear = () => wait({ years: [2024, 2025, 2026], values: Object.fromEntries([2024, 2025, 2026].map((y) => [y, Array.from({ length: 12 }, (_, i) => { const k = `${y}-${String(i + 1).padStart(2, "0")}`; return k <= "2026-11" ? TOTALS[k] : null; })])) });
export const getLogs = () => wait(buildLogs());

// ---- Monitoring du site (30 jours) ------------------------------------------------------------
// À brancher sur un service de supervision (UptimeRobot, Better Stack, Cloud Monitoring…) : même forme d'objet.
let MON;
export function getMonitorData() {
  if (MON) return MON;
  const r = rng(4242); const L = buildLogs(); const HOUR = 3600000, DAY = 86400000;
  const end = Math.floor(NOW.getTime() / HOUR) * HOUR; const startDay = new Date(NOW); startDay.setHours(0, 0, 0, 0);
  const critical = L.errs.filter((e) => e.level === "critical" && e.ts > end - 30 * DAY);
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d0 = startDay.getTime() - i * DAY; const crit = critical.find((e) => e.ts >= d0 && e.ts < d0 + DAY);
    const errs = L.errs.filter((e) => e.ts >= d0 && e.ts < d0 + DAY && e.level === "error").length;
    days.push({ ts: d0, status: crit ? "down" : errs >= 2 ? "degraded" : "ok", downMin: crit ? 22 : 0, errs });
  }
  const hourly = [];
  for (let t = end - 30 * DAY + HOUR; t <= end; t += HOUR) {
    const d = new Date(t), h = d.getHours(), dow = d.getDay();
    let ms = 360 + 70 * Math.sin(((h - 6) / 24) * Math.PI * 2) + (dow === 0 && h >= 7 && h <= 13 ? 110 : 0) + r() * 90;
    const dy = days.find((x) => t >= x.ts && t < x.ts + DAY); if (dy?.status === "down" && h >= 12 && h < 14) ms += 1900 + r() * 700; else if (dy?.status === "degraded") ms += 140 + r() * 120;
    hourly.push({ ts: t, ms: Math.round(ms) });
  }
  days.forEach((d) => { const hs = hourly.filter((x) => x.ts >= d.ts && x.ts < d.ts + DAY); d.avgMs = hs.length ? Math.round(hs.reduce((a, x) => a + x.ms, 0) / hs.length) : 0; });
  const downMin = days.reduce((a, d) => a + d.downMin, 0);
  const avg = Math.round(hourly.reduce((a, x) => a + x.ms, 0) / hourly.length);
  const sorted = hourly.map((x) => x.ms).sort((a, b) => a - b);
  MON = {
    now: NOW.getTime(), days, hourly, downMin,
    uptime: +(100 - (downMin / (30 * 1440)) * 100).toFixed(2), prevUptime: 99.94,
    avgMs: avg, prevAvgMs: Math.round(avg * 1.09), p95: sorted[Math.floor(sorted.length * 0.95)],
    ssl: { daysLeft: 63, issuer: "Let’s Encrypt", host: "fjkm-antanetibe.mg" },
    checks: [
      { id: "home", name: "Pejy fandraisana", target: "https://fjkm-antanetibe.mg/", kind: "HTTP", ms: 412, uptime: 99.97 },
      { id: "api-olona", name: "API : olona", target: "/api/olona", kind: "HTTP", ms: 538, uptime: 99.92 },
      { id: "api-jobily", name: "API : jobily", target: "/api/jobily", kind: "HTTP", ms: 604, uptime: 99.95 },
      { id: "cdn", name: "Sary (CDN)", target: "/assets/photos/", kind: "HTTP", ms: 1130, uptime: 99.88 },
      { id: "dns", name: "DNS", target: "fjkm-antanetibe.mg", kind: "DNS", ms: 38, uptime: 100 },
    ],
    incidents: critical.concat(L.errs.filter((e) => e.level === "error" && e.ts > end - 30 * DAY)).sort((a, b) => b.ts - a.ts).slice(0, 6).map((e) => ({ id: e.id, ts: e.ts, level: e.level, title: e.message, path: e.path, code: e.code, min: e.level === "critical" ? 22 : 0 })),
  };
  return MON;
}
export const getMonitor = () => wait(getMonitorData());
