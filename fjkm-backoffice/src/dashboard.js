import * as api from "./api.js";
import { esc, nf, pf, ymLabel, $, $$, h } from "./util.js";
import { pie, heat, bars, spark, mountSparks, tableHtml, YEAR_COLORS, destroyIn } from "./charts.js";

const ICON = {
  up: `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 10V2m0 0L2.5 5.5M6 2l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  down: `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2v8m0 0L2.5 6.5M6 10l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  flat: `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
};
export function delta({ text, dir, good }) { // dir: up|down|flat ; good: true|false|null
  const cls = good == null ? "flat" : good ? "good" : "bad"; const word = good == null ? "Tsy niova" : good ? "Mihatsara" : "Miharatsy";
  return `<span class="delta delta--${cls}">${ICON[dir]}<b>${text}</b><span class="delta__w">${word}</span></span>`;
}
function scorecards(o) {
  const mp = ymLabel(o.prev); const v = o.visitors, r = o.actions, i = o.incidents;
  const vd = v.prev ? ((v.value - v.prev) / v.prev) * 100 : 0;
  const rd = r.prev ? ((r.value - r.prev) / r.prev) * 100 : 0;
  const id = i.prev ? ((i.value - i.prev) / i.prev) * 100 : i.value ? 100 : 0;
  const sign = (x) => (x > 0 ? "+" : x < 0 ? "−" : "");
  return `
  <article class="sc"><h2 class="sc__l">Mpitsidika amin’ity volana ity</h2><div class="sc__row"><div class="sc__v">${nf.format(v.value)}</div>${spark(v.series, { label: "Mpitsidika, 6 volana farany" })}</div>
    <div class="sc__f">${delta({ text: `${sign(vd)}${pf(Math.abs(vd))} %`, dir: vd > 0.05 ? "up" : vd < -0.05 ? "down" : "flat", good: Math.abs(vd) < 0.05 ? null : vd > 0 })}<span class="sc__c">vs ${nf.format(v.prev)} tamin’ny ${esc(mp)}</span></div></article>
  <article class="sc"><h2 class="sc__l">Bokotra voatsindry amin’ity volana ity</h2><div class="sc__row"><div class="sc__v">${nf.format(r.value)}</div>${spark(r.series, { label: "Bokotra voatsindry, 6 volana farany" })}</div>
    <div class="sc__f">${delta({ text: `${sign(rd)}${pf(Math.abs(rd))} %`, dir: rd > 0.05 ? "up" : rd < -0.05 ? "down" : "flat", good: Math.abs(rd) < 0.05 ? null : rd > 0 })}<span class="sc__c">vs ${nf.format(r.prev)} tamin’ny ${esc(mp)} · ${pf(r.perVisitor, 2)} isaky ny mpitsidika</span></div>
    <p class="sc__top">Be indrindra : <b>${esc(r.top[0].label)}</b> (${nf.format(r.top[0].clicks)})</p></article>
  <article class="sc"><h2 class="sc__l">Tranga amin’ity volana ity</h2><div class="sc__row"><div class="sc__v">${nf.format(i.value)}</div>${spark(i.series, { label: "Tranga, 6 volana farany" })}</div>
    <div class="sc__f">${delta({ text: `${sign(id)}${pf(Math.abs(id))} %`, dir: id > 0.05 ? "up" : id < -0.05 ? "down" : "flat", good: Math.abs(id) < 0.05 ? null : id < 0 })}<span class="sc__c">vs ${nf.format(i.prev)} tamin’ny ${esc(mp)} · <a href="#logs">jereo ny logs</a></span></div></article>`;
}
export function chartCard({ id, title, sub, extra = "" }) {
  return `<section class="card chart" id="${id}"><header class="chart__h"><div><h2>${esc(title)}</h2><p class="chart__sub" data-sub>${sub}</p></div><div class="chart__ctl">${extra}<div class="seg seg--sm" role="group" aria-label="Fomba fampisehoana"><button type="button" data-view="chart" aria-pressed="true">Sary</button><button type="button" data-view="table" aria-pressed="false">Tabilao</button></div></div></header><div class="chart__body" data-chart></div><div class="chart__body" data-table hidden></div></section>`;
}
export function wireViews(card, getTable, caption) {
  $$("[data-view]", card).forEach((b) => b.addEventListener("click", () => {
    const t = b.dataset.view === "table"; $$("[data-view]", card).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $("[data-chart]", card).hidden = t; $("[data-table]", card).hidden = !t; if (t) $("[data-table]", card).innerHTML = tableHtml(getTable(), caption);
  }));
}

export async function mountDashboard(root) {
  let month = api.DEFAULT_MONTH; let years = [2024, 2025, 2026]; let barMode = "month"; let barData;
  root.innerHTML = `
    <header class="ph"><div><h1>Tabilao fanaraha-maso</h1><p class="ph__sub">Fitsidihana ny tranokalan’ny fiangonana sy ny fahasalaman’ny tranonkala.</p></div>
      <label class="sel sel--lg"><span class="sr">Volana</span><select id="d-month">${api.months().map((m) => `<option value="${m}"${m === month ? " selected" : ""}>${ymLabel(m)}</option>`).join("")}</select></label></header>
    <p class="note" role="note"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7.2V11M8 5v.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span><b>Angona fanandramana.</b> Hosoloina ny angona Google Analytics 4 ao amin’ny <code>src/api.js</code>.</span></p>
    <div class="sc-grid" id="d-sc" aria-live="polite"></div>
    <div class="grid2">
      ${chartCard({ id: "c-pie", title: "Avy aiza ny mpitsidika", sub: "" })}
      ${chartCard({ id: "c-heat", title: "Pejy be mpitsidika indrindra", sub: "" })}
    </div>
    ${chartCard({ id: "c-bars", title: "Fitsidihana isam-bolana sy isan-taona", sub: "Fampitahana ny taona 2024, 2025 ary 2026", extra: `<div class="msel" id="y-filter"><button type="button" class="msel__b" aria-haspopup="true" aria-expanded="false" aria-controls="y-panel"><span>Taona :</span><b data-yl></b><svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="msel__p" id="y-panel" role="group" aria-label="Fidio ny taona hasehoana" hidden></div></div><div class="seg seg--sm" role="group" aria-label="Vanim-potoana"><button type="button" data-bm="month" aria-pressed="true">Isam-bolana</button><button type="button" data-bm="year" aria-pressed="false">Isan-taona</button></div>` })}`;
  const sc = $("#d-sc", root), cp = $("#c-pie", root), ch = $("#c-heat", root), cb = $("#c-bars", root);
  let tPie, tHeat, tBars;
  wireViews(cp, () => tPie, "Fizarana ny mpitsidika araka ny firenena");
  wireViews(ch, () => tHeat, "Pejy be mpitsidika araka ny andro");
  wireViews(cb, () => tBars, "Fitsidihana isam-bolana sy isan-taona");
  // ---- filtre des années (liste à cocher) ----
  const yf = $("#y-filter", cb), yb = $(".msel__b", yf), yp = $("#y-panel", yf);
  const ylabel = () => (years.length === barData.years.length ? "Rehetra" : years.join(", "));
  const drawFilter = () => {
    $("[data-yl]", yf).textContent = ylabel();
    yp.innerHTML = `<label class="msel__o msel__o--all"><input type="checkbox" data-all ${years.length === barData.years.length ? "checked" : ""}><span>Rehetra</span></label>` + barData.years.map((y) => `<label class="msel__o"><input type="checkbox" data-y="${y}" ${years.includes(y) ? "checked" : ""} ${years.includes(y) && years.length === 1 ? "disabled" : ""}><i style="background:${YEAR_COLORS[y]}"></i><span>${y}</span></label>`).join("") + `<p class="msel__h">Farafahakeliny : taona 1</p>`;
    const all = $("[data-all]", yp); all.indeterminate = years.length > 0 && years.length < barData.years.length;
  };
  const setOpen = (o) => { yp.hidden = !o; yb.setAttribute("aria-expanded", String(o)); };
  yb.addEventListener("click", () => setOpen(yp.hidden));
  document.addEventListener("pointerdown", (e) => { if (!yp.hidden && !yf.contains(e.target)) setOpen(false); });
  yf.addEventListener("keydown", (e) => { if (e.key === "Escape" && !yp.hidden) { setOpen(false); yb.focus(); } });
  yp.addEventListener("change", (e) => {
    const t = e.target; let next;
    if (t.matches("[data-all]")) next = t.checked ? [...barData.years] : [years[years.length - 1]];
    else { const y = +t.dataset.y; next = t.checked ? [...years, y] : years.filter((k) => k !== y); if (!next.length) next = [y]; }
    years = [...new Set(next)].sort(); drawFilter(); drawBars();
    const f = e.target.matches("[data-all]") ? $("[data-all]", yp) : $(`[data-y="${t.dataset.y}"]`, yp); f?.focus();
  });
  const legend = () => `<ul class="legend legend--inline" aria-label="Fanazavana ny loko">${years.map((y) => `<li><i style="background:${YEAR_COLORS[y]}"></i>${y}</li>`).join("")}</ul>`;
  const drawBars = () => {
    const body = $("[data-chart]", cb); destroyIn(body); body.innerHTML = `${years.length > 1 && barMode === "month" ? legend() : ""}<div class="bars"></div>${barMode === "year" ? `<p class="foot">* Taona mbola mitohy (hatramin’ny Novambra 2026).</p>` : ""}`;
    tBars = bars($(".bars", body), barData, { mode: barMode, years });
    $("[data-sub]", cb).textContent = barMode === "month" ? `Fampitahana ny taona ${years.join(", ")}` : `Fitambaran’ny mpitsidika isaky ny taona (${years.join(", ")})`;
    if (!$("[data-table]", cb).hidden) $("[data-table]", cb).innerHTML = tableHtml(tBars, "Fitsidihana isam-bolana sy isan-taona");
  };
  $$("[data-bm]", cb).forEach((b) => b.addEventListener("click", () => { barMode = b.dataset.bm; $$("[data-bm]", cb).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); drawBars(); }));
  const loadMonth = async () => {
    const [o, c, p] = await Promise.all([api.getOverview(month), api.getCountries(month), api.getPagesHeat(month)]);
    destroyIn(sc); sc.innerHTML = scorecards(o); mountSparks(sc);
    $("[data-sub]", cp).textContent = `Isan’ny mpitsidika, ${ymLabel(month)}`; $("[data-sub]", ch).textContent = `Fisehoana isan’andro, ${ymLabel(month)}`;
    tPie = pie($("[data-chart]", cp), c, ymLabel(month)); tHeat = heat($("[data-chart]", ch), p, ymLabel(month));
    if (!$("[data-table]", cp).hidden) $("[data-table]", cp).innerHTML = tableHtml(tPie, "Fizarana ny mpitsidika araka ny firenena");
    if (!$("[data-table]", ch).hidden) $("[data-table]", ch).innerHTML = tableHtml(tHeat, "Pejy be mpitsidika araka ny andro");
  };
  $("#d-month", root).addEventListener("change", (e) => { month = e.target.value; loadMonth(); });
  barData = await api.getMonthlyByYear();
  await loadMonth(); drawFilter(); drawBars();
}
