// Graphiques : Chart.js 4 (canvas) + chartjs-chart-matrix pour la heatmap.
import { Chart, ArcElement, BarElement, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, PieController, BarController, LineController } from "chart.js";
import { MatrixController, MatrixElement } from "chartjs-chart-matrix";
import { esc, nf, pf, MONTHS_S, MONTHS, DAYS_S, DAYS } from "./util.js";

Chart.register(ArcElement, BarElement, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, PieController, BarController, LineController, MatrixController, MatrixElement);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
Chart.defaults.font.family = '"Open Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
Chart.defaults.font.size = 12;
Chart.defaults.color = "#5C574B";
Chart.defaults.animation.duration = reduce ? 0 : 350;
Chart.defaults.maintainAspectRatio = false;

export const YEAR_COLORS = { 2024: "#18917A", 2025: "#B4682B", 2026: "#3B7FC4" };
export const RAMP = ["#E6F2EE", "#BFE0D6", "#93CDBD", "#62B49F", "#3A9A83", "#247F69", "#17604F"];
const INK = "#2C2A24", GRID = "#E7E1D2";
const TIP = { backgroundColor: INK, titleColor: "#fff", bodyColor: "#fff", footerColor: "#C9C2B0", padding: 10, cornerRadius: 10, boxPadding: 4, usePointStyle: true, titleFont: { weight: "700", size: 13 }, bodyFont: { size: 13 }, footerFont: { size: 12, weight: "400" }, caretSize: 0, displayColors: true };

// ---- registre : un graphique par élément, détruit proprement ----
const reg = new Map();
// garde-fou : un redimensionnement différé ne doit pas toucher un canvas déjà détruit/détaché
const _resize = Chart.prototype._resize;
Chart.prototype._resize = function (...a) { if (!this.canvas || !this.canvas.parentNode) return; return _resize.apply(this, a); };
const _render = Chart.prototype.render;
Chart.prototype.render = function (...a) { if (!this.ctx) return; return _render.apply(this, a); };
function mount(el, config) { destroyIn(el); const c = new Chart(el, config); reg.set(el, c); return c; }
export function destroyIn(root) { for (const [el, c] of [...reg]) if (root === el || root.contains?.(el)) { c.destroy(); reg.delete(el); } }
export const disposeCharts = () => { for (const [el, c] of reg) { c.destroy(); reg.delete(el); } };
function canvasIn(host, label, height) {
  host.innerHTML = `<div class="cv" style="height:${height}px"><canvas role="img" tabindex="0" aria-label="${esc(label)}"></canvas></div>`;
  return host.querySelector("canvas");
}
function showTip(chart, els) {
  if (!els.length) { chart.setActiveElements([]); chart.tooltip.setActiveElements([], { x: 0, y: 0 }); chart.update("none"); return; }
  const p = chart.getDatasetMeta(els[0].datasetIndex).data[els[0].index].tooltipPosition();
  chart.setActiveElements(els); chart.tooltip.setActiveElements(els, p); chart.update("none");
}
// navigation clavier : flèches pour parcourir, Échap pour fermer l'info-bulle
function keyNav(chart, { count, els, step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }, move }) {
  const cv = chart.canvas; let i = -1;
  cv.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { showTip(chart, []); i = -1; return; }
    let n = move ? move(i < 0 ? 0 : i, e.key) : step[e.key] != null ? (i < 0 ? 0 : (i + step[e.key] + count) % count) : null;
    if (n == null) return; e.preventDefault(); i = n; showTip(chart, els(i));
  });
  cv.addEventListener("focus", () => { if (cv.matches(":focus-visible")) { i = 0; showTip(chart, els(0)); } });
  cv.addEventListener("blur", () => { i = -1; showTip(chart, []); });
}

// ---------- Mini-courbe (carte indicateur) ----------
export function spark(values, { label = "" } = {}) { return `<div class="spark" data-spark="${esc(JSON.stringify(values))}" role="img" aria-label="${esc(label)}"><canvas aria-hidden="true"></canvas></div>`; }
export function mountSparks(root) {
  root.querySelectorAll("[data-spark]").forEach((el) => {
    const v = JSON.parse(el.dataset.spark), cv = el.querySelector("canvas");
    mount(cv, { type: "line", data: { labels: v.map((_, i) => i), datasets: [{ data: v, borderColor: "#18917A", borderWidth: 2, tension: 0.35, pointRadius: v.map((_, i) => (i === v.length - 1 ? 4 : 0)), pointBackgroundColor: "#18917A", pointBorderColor: "#fff", pointBorderWidth: 2 }] },
      options: { events: [], animation: false, layout: { padding: { top: 6, bottom: 6, left: 4, right: 6 } }, plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false } } } });
  });
}

// ---------- Camembert ----------
export function pie(el, countries, monthLabel) {
  const total = countries.reduce((a, c) => a + c.visits, 0);
  el.innerHTML = `<div class="pie"><div class="pie__cv"></div><ul class="legend legend--rows">${countries.map((s, i) => `<li data-i="${i}"><i style="background:${s.color}"></i><span class="legend__n">${esc(s.name)}</span><span class="legend__v">${nf.format(s.visits)}</span><span class="legend__p">${pf((s.visits / total) * 100)} %</span></li>`).join("")}</ul></div>`;
  const cv = canvasIn(el.querySelector(".pie__cv"), `Fizarana ny mpitsidika araka ny firenena, ${monthLabel}. ${countries.map((c) => `${c.name} ${pf((c.visits / total) * 100)} %`).join(", ")}`, 230);
  const chart = mount(cv, {
    type: "pie",
    data: { labels: countries.map((c) => c.name), datasets: [{ data: countries.map((c) => c.visits), backgroundColor: countries.map((c) => c.color), borderColor: "#fff", borderWidth: 2, hoverOffset: 6, hoverBorderColor: "#fff" }] },
    options: { layout: { padding: 8 }, plugins: { legend: { display: false }, tooltip: { ...TIP, callbacks: { title: () => "", label: (c) => ` ${c.label} : ${nf.format(c.parsed)} mpitsidika · ${pf((c.parsed / total) * 100)} %` } } } },
  });
  const els = (i) => [{ datasetIndex: 0, index: i }];
  keyNav(chart, { count: countries.length, els });
  el.querySelectorAll(".legend li").forEach((li) => { const i = +li.dataset.i; li.addEventListener("pointerenter", () => showTip(chart, els(i))); li.addEventListener("pointerleave", () => showTip(chart, [])); });
  return { head: ["Firenena", "Mpitsidika", "Anjara"], rows: countries.map((s) => [s.name, nf.format(s.visits), pf((s.visits / total) * 100) + " %"]) };
}

// ---------- Heatmap (chartjs-chart-matrix) ----------
export function heat(el, pages, monthLabel) {
  const all = pages.flatMap((p) => p.days); const max = Math.max(...all), min = Math.min(...all);
  const step = (v) => Math.min(6, Math.floor(((v - min) / (max - min || 1)) * 7));
  const rows = pages.map((p) => ({ ...p, total: p.days.reduce((a, b) => a + b, 0) })).sort((a, b) => b.total - a.total);
  const names = rows.map((p) => p.short || p.name);
  const data = rows.flatMap((p, r) => p.days.map((v, d) => ({ x: DAYS_S[d], y: names[r], v, r, d })));
  el.innerHTML = `<div class="hmc"></div><div class="hm__legend"><span>${nf.format(min)}</span><i style="background:linear-gradient(90deg,${RAMP.join(",")})"></i><span>${nf.format(max)}</span><em>fisehoana isan’andro</em></div>`;
  const cv = canvasIn(el.querySelector(".hmc"), `Pejy be mpitsidika araka ny andro, ${monthLabel}. Ny pejy « ${rows[0].name} » no be mpitsidika indrindra (${nf.format(rows[0].total)}).`, rows.length * 42 + 36);
  const cell = (ctx, axis) => { const a = ctx.chart.chartArea; if (!a) return 10; return axis === "w" ? (a.right - a.left) / 7 - 4 : (a.bottom - a.top) / rows.length - 4; };
  const labels = { id: "cellLabels", afterDatasetsDraw(chart) { const ctx = chart.ctx; if (!ctx) return; ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; const small = chart.width < 460; ctx.font = `600 ${small ? 11 : 12}px ${Chart.defaults.font.family}`; chart.getDatasetMeta(0).data.forEach((e, i) => { const d = data[i]; ctx.fillStyle = step(d.v) >= 5 ? "#fff" : INK; const c = e.getCenterPoint(); ctx.fillText(nf.format(d.v), c.x, c.y); }); ctx.restore(); } };
  const chart = mount(cv, {
    type: "matrix",
    data: { datasets: [{ data, backgroundColor: (c) => RAMP[step(c.raw.v)], borderWidth: 0, borderRadius: 6, width: (c) => cell(c, "w"), height: (c) => cell(c, "h") }] },
    options: {
      layout: { padding: { top: 2 } },
      scales: {
        x: { type: "category", labels: DAYS_S, position: "top", offset: true, grid: { display: false }, border: { display: false }, ticks: { font: { weight: "600" }, autoSkip: false, maxRotation: 0, minRotation: 0 } },
        y: { type: "category", labels: [...names].reverse(), offset: true, grid: { display: false }, border: { display: false }, ticks: { color: INK, font: { weight: "600" }, callback(v) { const t = this.getLabelForValue(v); return t.length > 14 && this.chart.width < 460 ? t.slice(0, 13) + "…" : t; } } },
      },
      plugins: { legend: { display: false }, tooltip: { ...TIP, displayColors: false, callbacks: { title: (c) => rows[c[0].raw.r].name, label: (c) => `${DAYS[c.raw.d]} : ${nf.format(c.raw.v)} fisehoana`, footer: (c) => `${pf((c[0].raw.v / rows[c[0].raw.r].total) * 100)} % an’ny pejy`, } } },
    },
    plugins: [labels],
  });
  keyNav(chart, { count: data.length, els: (i) => [{ datasetIndex: 0, index: i }], move: (i, k) => { const r = Math.floor(i / 7), d = i % 7; if (k === "ArrowRight") return r * 7 + Math.min(6, d + 1); if (k === "ArrowLeft") return r * 7 + Math.max(0, d - 1); if (k === "ArrowDown") return Math.min(rows.length - 1, r + 1) * 7 + d; if (k === "ArrowUp") return Math.max(0, r - 1) * 7 + d; return null; } });
  return { head: ["Pejy", ...DAYS_S, "Total"], rows: rows.map((p) => [p.name, ...p.days.map((v) => nf.format(v)), nf.format(p.total)]) };
}

// ---------- Histogramme groupé (mois × années) ----------
const kfmt = (v) => (v >= 1000 ? pf(v / 1000, v % 1000 ? 1 : 0) + " k" : nf.format(v));
export function bars(el, data, { mode = "month", years }) {
  let labels, sets, tbl;
  if (mode === "month") {
    const ys = data.years.filter((y) => years.includes(y));
    labels = MONTHS_S;
    sets = ys.map((y) => ({ label: String(y), data: data.values[y], backgroundColor: YEAR_COLORS[y], borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: "bottom", categoryPercentage: 0.82, barPercentage: 0.92 }));
    tbl = { head: ["Volana", ...ys.map(String)], rows: MONTHS.map((m, i) => [m, ...ys.map((y) => (data.values[y][i] == null ? "—" : nf.format(data.values[y][i])))]) };
  } else {
    const yy = data.years.filter((y) => years.includes(y)); const tot = yy.map((y) => data.values[y].reduce((a, v) => a + (v ?? 0), 0)); const partial = yy.map((y) => data.values[y].some((v) => v == null));
    labels = yy.map((y, i) => String(y) + (partial[i] ? "*" : ""));
    sets = [{ label: "Mpitsidika", data: tot, backgroundColor: yy.map((y) => YEAR_COLORS[y]), borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: "bottom", maxBarThickness: 72 }];
    tbl = { head: ["Taona", "Mpitsidika"], rows: yy.map((y, i) => [String(y) + (partial[i] ? " (mbola mitohy)" : ""), nf.format(tot[i])]) };
  }
  const summary = mode === "month" ? `Fitsidihana isam-bolana, taona ${sets.map((s) => s.label).join(", ")}.` : `Fitambaran’ny mpitsidika isaky ny taona : ${tbl.rows.map((r) => `${r[0]} ${r[1]}`).join(", ")}.`;
  const cv = canvasIn(el, summary + " Jereo ny tabilao ho an’ny isa rehetra.", window.innerWidth < 520 ? 260 : 310);
  const valueLabels = { id: "valueLabels", afterDatasetsDraw(chart) { if (mode !== "year" || !chart.ctx) return; const ctx = chart.ctx; ctx.save(); ctx.fillStyle = INK; ctx.font = `700 12px ${Chart.defaults.font.family}`; ctx.textAlign = "center"; chart.getDatasetMeta(0).data.forEach((b, i) => ctx.fillText(nf.format(sets[0].data[i]), b.x, b.y - 8)); ctx.restore(); } };
  const chart = mount(cv, {
    type: "bar",
    data: { labels, datasets: sets },
    options: {
      layout: { padding: { top: mode === "year" ? 22 : 8 } },
      interaction: { mode: "index", intersect: false },
      datasets: { bar: { grouped: true } },
      scales: {
        x: { grid: { display: false }, border: { color: "#B8B09C" }, ticks: { maxRotation: 0, autoSkip: true, autoSkipPadding: 4 } },
        y: { beginAtZero: true, border: { display: false }, grid: { color: GRID }, ticks: { callback: (v) => kfmt(v), maxTicksLimit: 6 } },
      },
      plugins: {
        legend: { display: false },
        tooltip: { ...TIP, callbacks: {
          title: (c) => (mode === "month" ? MONTHS[c[0].dataIndex] : c[0].label.replace("*", "")),
          label: (c) => { const v = c.parsed.y; if (v == null) return ` ${c.dataset.label} : —`; const prev = mode === "month" ? chart.data.datasets[c.datasetIndex - 1]?.data[c.dataIndex] : c.dataIndex > 0 ? c.dataset.data[c.dataIndex - 1] : null; const d = prev ? ((v - prev) / prev) * 100 : null; return ` ${c.dataset.label} : ${nf.format(v)}${d != null ? `   ${d >= 0 ? "▲" : "▼"} ${pf(Math.abs(d))} %` : ""}`; },
          footer: (c) => (mode === "year" && c[0].label.endsWith("*") ? "Taona mbola mitohy" : ""),
        } },
      },
    },
    plugins: [valueLabels],
  });
  keyNav(chart, { count: labels.length, els: (i) => chart.data.datasets.map((d, di) => ({ datasetIndex: di, index: i })).filter((e) => chart.data.datasets[e.datasetIndex].data[i] != null) });
  return tbl;
}

// ---------- Courbe (temps de réponse) ----------
export function lineSeries(el, { labels, values, threshold, unit = "ms", name, thresholdName, summary }) {
  const cv = canvasIn(el, summary, window.innerWidth < 520 ? 240 : 290);
  const ds = [{ label: name, data: values, borderColor: "#18917A", backgroundColor: "#18917A", borderWidth: 2, tension: 0.25, pointRadius: values.length > 60 ? 0 : 3, pointHoverRadius: 5, pointBackgroundColor: "#18917A", pointBorderColor: "#fff", pointBorderWidth: 2 }];
  if (threshold) ds.push({ label: thresholdName, data: values.map(() => threshold), borderColor: "#B4682B", borderDash: [6, 5], borderWidth: 2, pointRadius: 0, pointHoverRadius: 0, tension: 0 });
  const chart = mount(cv, { type: "line", data: { labels, datasets: ds }, options: {
    interaction: { mode: "index", intersect: false }, layout: { padding: { top: 8, right: 6 } },
    scales: { x: { grid: { display: false }, border: { color: "#B8B09C" }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: window.innerWidth < 520 ? 5 : 8 } }, y: { beginAtZero: true, border: { display: false }, grid: { color: GRID }, ticks: { callback: (v) => nf.format(v) + (unit ? " " + unit : ""), maxTicksLimit: 6 } } },
    plugins: { legend: { display: false }, tooltip: { ...TIP, filter: (i) => i.datasetIndex === 0, callbacks: { label: (c) => ` ${c.dataset.label} : ${nf.format(c.parsed.y)} ${unit}` } } } } });
  keyNav(chart, { count: labels.length, els: (i) => [{ datasetIndex: 0, index: i }] });
  return { head: ["Fotoana", `${name} (${unit})`], rows: labels.map((l, i) => [l, nf.format(values[i])]) };
}

// ---------- Bande d'état (30 jours) ----------
export const STATUS = { ok: { color: "#18917A", label: "Tsara" }, degraded: { color: "#D29A1E", label: "Miadana" }, down: { color: "#C4503A", label: "Tsy nandeha" } };
export function statusStrip(el, days) {
  const lab = (d) => `${new Date(d.ts).getDate()} ${MONTHS_S[new Date(d.ts).getMonth()]}`;
  const data = days.map((d, i) => ({ x: i + 1, y: "Fandraisana", d }));
  const cv = canvasIn(el, `Toetry ny tranonkala isan’andro, ${days.length} andro farany : ${days.filter((d) => d.status === "ok").length} tsara, ${days.filter((d) => d.status === "degraded").length} miadana, ${days.filter((d) => d.status === "down").length} tsy nandeha.`, 64);
  const glyph = { id: "glyph", afterDatasetsDraw(chart) { const ctx = chart.ctx; if (!ctx) return; ctx.save(); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `800 13px ${Chart.defaults.font.family}`; chart.getDatasetMeta(0).data.forEach((e, i) => { const s = days[i].status; if (s === "ok") return; const c = e.getCenterPoint(); ctx.fillText(s === "down" ? "×" : "!", c.x, c.y); }); ctx.restore(); } };
  const chart = mount(cv, { type: "matrix", data: { datasets: [{ data, backgroundColor: (c) => STATUS[c.raw.d.status].color, borderWidth: 0, borderRadius: 4, width: (c) => { const a = c.chart.chartArea; return a ? (a.right - a.left) / days.length - 3 : 8; }, height: (c) => { const a = c.chart.chartArea; return a ? a.bottom - a.top : 30; } }] }, options: {
    layout: { padding: { top: 2, bottom: 2 } }, scales: { x: { type: "linear", min: 0.5, max: days.length + 0.5, display: false, offset: false }, y: { type: "category", labels: ["Fandraisana"], display: false } },
    plugins: { legend: { display: false }, tooltip: { ...TIP, displayColors: false, callbacks: { title: (c) => lab(c[0].raw.d), label: (c) => `${STATUS[c.raw.d.status].label}${c.raw.d.downMin ? ` · ${c.raw.d.downMin} min tsy nandeha` : ""}`, footer: (c) => `${nf.format(c[0].raw.d.avgMs)} ms (salan’isa)${c[0].raw.d.errs ? ` · hadisoana ${c[0].raw.d.errs}` : ""}` } } } }, plugins: [glyph] });
  keyNav(chart, { count: days.length, els: (i) => [{ datasetIndex: 0, index: i }] });
  return { head: ["Andro", "Toetra", "Fotoana tsy nandeha (min)", "Havaly salan’isa (ms)"], rows: days.map((d) => [lab(d), STATUS[d.status].label, String(d.downMin), nf.format(d.avgMs)]) };
}

export function tableHtml({ head, rows }, caption) {
  return `<div class="tbl-wrap"><table class="tbl tbl--plain"><caption class="sr">${esc(caption)}</caption><thead><tr>${head.map((x, i) => `<th scope="col"${i ? ' class="num"' : ""}>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td class="num">${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
}
