import * as api from "./api.js";
import { esc, nf, $, $$, fmtDate, h, toast } from "./util.js";

const EV = { login: ["ok", "Fidirana"], failed: ["bad", "Tsy nahomby"], logout: ["flat", "Fivoahana"] };
const LV = { warning: ["warn", "Fampitandremana"], error: ["bad", "Hadisoana"], critical: ["crit", "Mafy"] };
const ICO = {
  ok: `<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="m1.5 5.2 2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bad: `<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="m2 2 6 6M8 2 2 8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  flat: `<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 5h6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  warn: `<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.2 9 8.6H1L5 1.2Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  crit: `<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5v4M5 7.8v.1" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
};
const badge = (cls, label) => `<span class="badge badge--${cls}">${ICO[cls]}${esc(label)}</span>`;
const RANGES = [["1", "24 ora farany"], ["7", "7 andro"], ["30", "30 andro"], ["0", "Rehetra"]];
const PAGE = 12;

export async function mountLogs(root) {
  const L = await api.getLogs();
  const st = { tab: "conn", range: "30", q: "", f: "", page: 1, open: new Set() };
  root.innerHTML = `
    <header class="ph"><div><h1>Logs</h1><p class="ph__sub">Fidirana ao amin’ny back office sy hadisoana amin’ny tranonkala · 60 andro farany (demo).</p></div>
      <div class="ph__act"><button class="btn" id="l-copy" type="button">Dika CSV</button></div></header>
    <div class="seg seg--tabs" role="tablist" aria-label="Karazana logs"><button role="tab" type="button" data-t="conn" aria-selected="true">Logs fidirana</button><button role="tab" type="button" data-t="errs" aria-selected="false">Logs hadisoana</button></div>
    <div class="stats" id="l-stats"></div>
    <div class="bar"><label class="search"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m11 11 3.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><input id="l-q" type="search" placeholder="Tadiavo (mailaka, IP, lalana, hafatra)…" aria-label="Tadiavo ao amin’ny logs" autocomplete="off"></label>
      <label class="sel"><span class="sr">Karazana</span><select id="l-f"></select></label>
      <label class="sel"><span class="sr">Fotoana</span><select id="l-r">${RANGES.map(([v, l]) => `<option value="${v}"${v === st.range ? " selected" : ""}>${l}</option>`).join("")}</select></label></div>
    <div class="card card--flush"><div class="tbl-wrap"><table class="tbl tbl--res tbl--logs"><thead></thead><tbody></tbody></table></div><div class="pager" id="l-pager"></div></div>`;
  const head = $("thead", root), body = $("tbody", root), pager = $("#l-pager", root), fsel = $("#l-f", root);
  const COLS = { conn: ["Fotoana", "Mpampiasa", "Hetsika", "IP", "Toerana", "Fitaovana"], errs: ["Fotoana", "Haavo", "Kaody", "Lalana", "Hafatra", "Isa", "Sata"] };
  const FILTERS = { conn: [["", "Hetsika : rehetra"], ["login", "Fidirana"], ["failed", "Tsy nahomby"], ["logout", "Fivoahana"]], errs: [["", "Haavo : rehetra"], ["warning", "Fampitandremana"], ["error", "Hadisoana"], ["critical", "Mafy"], ["open", "Mbola misokatra"]] };
  const now = api.NOW.getTime();
  const list = () => {
    const days = +st.range, q = st.q.trim().toLowerCase();
    return L[st.tab].filter((r) => (!days || r.ts >= now - days * 86400000) && (!st.f || (st.tab === "conn" ? r.event === st.f : st.f === "open" ? !r.resolved && r.level !== "warning" : r.level === st.f)) && (!q || Object.values(r).some((v) => typeof v === "string" && v.toLowerCase().includes(q))));
  };
  const rowConn = (r) => `<tr><td data-l="Fotoana"><span class="mono">${fmtDate(r.ts, true)}</span></td><td data-l="Mpampiasa"><b>${esc(r.name)}</b><small>${esc(r.email)}</small></td><td data-l="Hetsika">${badge(...EV[r.event])}${r.reason ? `<small>${esc(r.reason)}</small>` : ""}</td><td data-l="IP"><span class="mono">${esc(r.ip)}</span></td><td data-l="Toerana">${esc(r.city)}, ${esc(r.country)}</td><td data-l="Fitaovana" class="muted">${esc(r.device)}</td></tr>`;
  const rowErr = (r) => `<tr class="${st.open.has(r.id) ? "is-open" : ""}"><td data-l="Fotoana"><span class="mono">${fmtDate(r.ts, true)}</span></td><td data-l="Haavo">${badge(...LV[r.level])}</td><td data-l="Kaody"><span class="mono">${r.code || "JS"}</span></td><td data-l="Lalana" class="wide"><button type="button" class="lnk mono" data-x="${r.id}" aria-expanded="${st.open.has(r.id)}">${esc(r.path)}</button></td><td data-l="Hafatra" class="wide">${esc(r.message)}</td><td data-l="Isa" class="num">${nf.format(r.count)}</td><td data-l="Sata">${r.resolved || r.level === "warning" ? `<span class="badge badge--ok">${ICO.ok}${r.resolved ? "Voavaha" : "Fanarahana"}</span>` : `<span class="badge badge--bad">${ICO.bad}Misokatra</span>`}</td></tr>${st.open.has(r.id) ? `<tr class="detail"><td colspan="7"><pre>${esc(r.stack)}</pre></td></tr>` : ""}`;
  const draw = () => {
    const all = list(); const pages = Math.max(1, Math.ceil(all.length / PAGE)); st.page = Math.min(st.page, pages); const slice = all.slice((st.page - 1) * PAGE, st.page * PAGE);
    head.innerHTML = `<tr>${COLS[st.tab].map((c, i) => `<th scope="col" class="${st.tab === "errs" && c === "Isa" ? "num" : ""}">${c}</th>`).join("")}</tr>`;
    body.innerHTML = slice.length ? slice.map(st.tab === "conn" ? rowConn : rowErr).join("") : `<tr><td colspan="7"><div class="empty"><b>Tsy misy log hita</b><p>Ovay ny fikarohana, ny karazana na ny fotoana.</p></div></td></tr>`;
    pager.innerHTML = all.length > PAGE ? `<span>${(st.page - 1) * PAGE + 1}–${Math.min(all.length, st.page * PAGE)} / ${all.length}</span><div><button class="btn btn--sm" data-p="-1" ${st.page === 1 ? "disabled" : ""}>Teo aloha</button><button class="btn btn--sm" data-p="1" ${st.page === pages ? "disabled" : ""}>Manaraka</button></div>` : `<span>${all.length} log</span>`;
    const S = $("#l-stats", root);
    if (st.tab === "conn") { const f = all.filter((r) => r.event === "failed").length, ok = all.filter((r) => r.event === "login").length, ips = new Set(all.filter((r) => r.event === "failed").map((r) => r.ip)).size; S.innerHTML = stat("Fidirana nahomby", ok, "ok") + stat("Fidirana tsy nahomby", f, f ? "bad" : "ok") + stat("IP tsy nahomby", ips, ips ? "warn" : "ok"); }
    else { const c = (k) => all.filter((r) => r.level === k).length, op = all.filter((r) => !r.resolved && r.level !== "warning").length; S.innerHTML = stat("Mafy", c("critical"), c("critical") ? "crit" : "ok") + stat("Hadisoana", c("error"), c("error") ? "bad" : "ok") + stat("Fampitandremana", c("warning"), "warn") + stat("Mbola misokatra", op, op ? "bad" : "ok"); }
  };
  const stat = (l, v, cls) => `<div class="stat"><span class="stat__v">${nf.format(v)}</span><span class="stat__l">${badge(cls, l)}</span></div>`;
  const setTab = (t) => { st.tab = t; st.f = ""; st.page = 1; $$("[role=tab]", root).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.t === t))); fsel.innerHTML = FILTERS[t].map(([v, l]) => `<option value="${v}">${l}</option>`).join(""); draw(); };
  $$("[role=tab]", root).forEach((b) => b.addEventListener("click", () => setTab(b.dataset.t)));
  $("#l-q", root).addEventListener("input", (e) => { st.q = e.target.value; st.page = 1; draw(); });
  fsel.addEventListener("change", (e) => { st.f = e.target.value; st.page = 1; draw(); });
  $("#l-r", root).addEventListener("change", (e) => { st.range = e.target.value; st.page = 1; draw(); });
  pager.addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) { st.page += +b.dataset.p; draw(); } });
  body.addEventListener("click", (e) => { const b = e.target.closest("[data-x]"); if (!b) return; const id = b.dataset.x; st.open.has(id) ? st.open.delete(id) : st.open.add(id); draw(); $(`[data-x="${id}"]`, body)?.focus(); });
  $("#l-copy", root).addEventListener("click", async () => {
    const rows = list(); const csv = [COLS[st.tab].join(";"), ...rows.map((r) => (st.tab === "conn" ? [fmtDate(r.ts, true), r.email, EV[r.event][1], r.ip, `${r.city} ${r.country}`, r.device] : [fmtDate(r.ts, true), LV[r.level][1], r.code, r.path, r.message, r.count, r.resolved ? "Voavaha" : "Misokatra"]).map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";"))].join("\n");
    try { await navigator.clipboard.writeText(csv); toast(`Voadika : ${rows.length} andalana`); } catch { toast("Tsy afaka nandika ny CSV"); }
  });
  setTab("conn");
}
