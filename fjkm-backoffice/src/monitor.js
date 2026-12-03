import * as api from "./api.js";
import { data, save } from "./resources.js";
import { chartCard, wireViews, delta } from "./dashboard.js";
import { lineSeries, statusStrip, mountSparks, spark, tableHtml, STATUS, destroyIn } from "./charts.js";
import { esc, nf, pf, $, $$, fmtDate, MONTHS_S, toast } from "./util.js";

const ICO = {
  ok: `<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="m1.5 5.2 2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  degraded: `<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.2 9 8.6H1L5 1.2Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  down: `<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="m2 2 6 6M8 2 2 8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
};
const CLS = { ok: "ok", degraded: "warn", down: "bad" };
const badge = (s) => `<span class="badge badge--${CLS[s]}">${ICO[s]}${STATUS[s].label}</span>`;
const hhmm = (t) => `${String(new Date(t).getHours()).padStart(2, "0")}:00`;
const dlab = (t) => `${new Date(t).getDate()} ${MONTHS_S[new Date(t).getMonth()]}`;

export async function mountMonitor(root) {
  const M = await api.getMonitor(); const S = data("monitor");
  const checks = M.checks.map((c) => ({ ...c, at: M.now }));
  let range = "24";
  root.innerHTML = `
    <header class="ph"><div><h1>Fanaraha-maso ny tranonkala</h1><p class="ph__sub">Fahazoana, hafainganam-pandehan’ny tranonkala ary fampandrenesana. 30 andro farany.</p></div><div class="ph__act"><button class="btn btn--primary" id="m-all" type="button">Jereo indray rehetra</button></div></header>
    <p class="note" role="note"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.200" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7.200V11M8 5v.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span><b>Angona fanandramana.</b> Ny fanaraha-maso tena izy dia ataon’ny serivisy ivelany (UptimeRobot, Better Stack…) ary hosoloina ao amin’ny <code>src/api.js</code>.</span></p>
    <section id="m-banner" class="banner" aria-live="polite"></section>
    <div class="sc-grid sc-grid--4" id="m-sc"></div>
    ${chartCard({ id: "m-resp", title: "Fotoana havaly", sub: "", extra: `<div class="seg seg--sm" role="group" aria-label="Vanim-potoana"><button type="button" data-r="24" aria-pressed="true">24 ora</button><button type="button" data-r="7" aria-pressed="false">7 andro</button><button type="button" data-r="30" aria-pressed="false">30 andro</button></div>` })}
    <div style="height:16px"></div>
    ${chartCard({ id: "m-strip", title: "Toetry ny tranonkala isan’andro", sub: "30 andro farany" })}
    <div class="two">
      <section class="card card--flush"><header class="chart__h pad"><div><h2 class="h2">Fanamarinana (checks)</h2><p class="chart__sub">Tsindrio « Jereo indray » hanandrana avy hatrany.</p></div></header><div class="tbl-wrap"><table class="tbl tbl--res"><thead><tr><th>Anarana</th><th>Toetra</th><th class="num">Havaly</th><th class="num">30 andro</th><th>Fanamarinana farany</th><th class="act"><span class="sr">Hetsika</span></th></tr></thead><tbody id="m-checks"></tbody></table></div></section>
      <section class="card"><h2 class="h2">Fampandrenesana</h2><p class="chart__sub">Fetra ahafahana mandefa mailaka.</p><form id="m-form" novalidate class="mform">
        <label class="chk"><input type="checkbox" name="enabled"><span>Alefaso ny fampandrenesana</span></label>
        <div class="fld" data-k="slowMs"><label for="s-slow">Miadana raha mihoatra (ms)</label><input id="s-slow" name="slowMs" type="number" min="200" max="10000" step="50"><small class="err" role="alert" hidden></small></div>
        <div class="fld" data-k="uptimeMin"><label for="s-up">Fahazoana ambany indrindra (%)</label><input id="s-up" name="uptimeMin" type="number" min="90" max="100" step="0.1"><small class="err" role="alert" hidden></small></div>
        <div class="fld" data-k="sslDays"><label for="s-ssl">SSL : hampandrenesina andro</label><input id="s-ssl" name="sslDays" type="number" min="1" max="90"><small class="err" role="alert" hidden></small></div>
        <div class="fld" data-k="emails"><label for="s-mail">Mailaka handraisana</label><input id="s-mail" name="emails" type="text" maxlength="200" autocomplete="off"><small class="help">Mifanaraka amin’ny faharetana ny mailaka</small><small class="err" role="alert" hidden></small></div>
        <div class="mform__f"><button class="btn" type="button" id="s-reset">Averina ny mahazatra</button><button class="btn btn--primary" type="submit">Tehirizo</button></div></form></section>
    </div>
    <section class="card card--flush" style="margin-top:16px"><header class="chart__h pad"><div><h2 class="h2">Tranga farany</h2><p class="chart__sub">Avy amin’ny <a href="#logs">logs</a> · hadisoana sy tsy fandehanana.</p></div></header><div class="tbl-wrap"><table class="tbl tbl--res"><thead><tr><th>Fotoana</th><th>Haavo</th><th>Lalana</th><th>Hafatra</th><th class="num">Faharetana</th></tr></thead><tbody>${M.incidents.map((e) => `<tr><td data-l="Fotoana"><span class="mono">${fmtDate(e.ts, true)}</span></td><td data-l="Haavo">${e.level === "critical" ? '<span class="badge badge--crit">Mafy</span>' : '<span class="badge badge--bad">Hadisoana</span>'}</td><td data-l="Lalana"><span class="mono">${esc(e.path)}</span></td><td data-l="Hafatra" class="wide">${esc(e.title)}</td><td data-l="Faharetana" class="num">${e.min ? e.min + " min" : "—"}</td></tr>`).join("")}</tbody></table></div></section>`;

  const status = (c) => (c.ms > S.slowMs ? "degraded" : "ok");
  const drawBanner = () => {
    const bad = checks.filter((c) => status(c) !== "ok"); const sslBad = M.ssl.daysLeft <= S.sslDays; const upBad = M.uptime < S.uptimeMin;
    const level = bad.length || sslBad || upBad ? "degraded" : "ok";
    const msg = level === "ok" ? "Miasa tsara ny zavatra rehetra" : [bad.length ? `${bad.length} fanamarinana miadana (${bad.map((c) => c.name).join(", ")})` : "", sslBad ? "SSL hifarana tsy ho ela" : "", upBad ? "Fahazoana ambanin’ny tanjona" : ""].filter(Boolean).join(" · ");
    $("#m-banner", root).className = `banner banner--${level}`;
    $("#m-banner", root).innerHTML = `<span class="banner__i">${ICO[level]}</span><div><b>${msg}</b><span>Fanamarinana farany : ${fmtDate(Math.max(...checks.map((c) => c.at)), true)}</span></div>`;
  };
  const drawScore = () => {
    const ud = M.uptime - M.prevUptime, md = ((M.avgMs - M.prevAvgMs) / M.prevAvgMs) * 100, down = M.days.filter((d) => d.status === "down").length, deg = M.days.filter((d) => d.status === "degraded").length;
    const s = (n) => (n > 0 ? "+" : n < 0 ? "−" : "");
    destroyIn($("#m-sc", root));
    $("#m-sc", root).innerHTML = `
      <article class="sc"><h2 class="sc__l">Fahazoana (30 andro)</h2><div class="sc__row"><div class="sc__v">${pf(M.uptime, 2)} %</div>${spark(M.days.map((d) => 100 - d.downMin / 14.4), { label: "Fahazoana isan’andro" })}</div><div class="sc__f">${delta({ text: `${s(ud)}${pf(Math.abs(ud), 2)} pt`, dir: ud > 0.004 ? "up" : ud < -0.004 ? "down" : "flat", good: Math.abs(ud) < 0.005 ? null : ud > 0 })}<span class="sc__c">${M.downMin} min tsy nandeha · tanjona ${pf(S.uptimeMin, 1)} %</span></div></article>
      <article class="sc"><h2 class="sc__l">Fotoana havaly salan’isa</h2><div class="sc__row"><div class="sc__v">${nf.format(M.avgMs)} <span class="sc__u">ms</span></div>${spark(M.days.map((d) => d.avgMs), { label: "Fotoana havaly isan’andro" })}</div><div class="sc__f">${delta({ text: `${s(md)}${pf(Math.abs(md))} %`, dir: md > 0.05 ? "up" : md < -0.05 ? "down" : "flat", good: Math.abs(md) < 0.05 ? null : md < 0 })}<span class="sc__c">p95 : ${nf.format(M.p95)} ms</span></div></article>
      <article class="sc"><h2 class="sc__l">Fahazoan-dalana SSL</h2><div class="sc__row"><div class="sc__v">${M.ssl.daysLeft} <span class="sc__u">andro</span></div></div><div class="sc__f">${delta({ text: M.ssl.daysLeft > S.sslDays ? "Mbola ela" : "Havaozina", dir: M.ssl.daysLeft > S.sslDays ? "up" : "down", good: M.ssl.daysLeft > S.sslDays })}<span class="sc__c">${esc(M.ssl.issuer)} · ${esc(M.ssl.host)}</span></div></article>
      <article class="sc"><h2 class="sc__l">Andro tsy tsara (30 andro)</h2><div class="sc__row"><div class="sc__v">${down + deg}</div></div><div class="sc__f">${delta({ text: down ? `${down} tsy nandeha` : "Tsy nisy", dir: down ? "down" : "flat", good: down ? false : null })}<span class="sc__c">${deg} miadana · <a href="#logs">jereo ny logs</a></span></div></article>`;
    mountSparks($("#m-sc", root));
  };
  const drawChecks = () => {
    $("#m-checks", root).innerHTML = checks.map((c) => `<tr data-id="${c.id}"><td data-l="Anarana"><b>${esc(c.name)}</b><small class="mono">${esc(c.target)}</small></td><td data-l="Toetra">${badge(status(c))}</td><td data-l="Havaly" class="num mono">${nf.format(c.ms)} ms</td><td data-l="30 andro" class="num mono">${pf(c.uptime, 2)} %</td><td data-l="Fanamarinana farany" class="muted">${fmtDate(c.at, true)}</td><td class="act"><button type="button" class="btn btn--sm" data-run="${c.id}">Jereo indray</button></td></tr>`).join("");
  };
  const run = async (ids) => {
    const btns = ids.map((id) => $(`[data-run="${id}"]`, root)); btns.forEach((b) => { b.disabled = true; b.textContent = "Mandeha…"; });
    await new Promise((r) => setTimeout(r, 650));
    ids.forEach((id) => { const c = checks.find((x) => x.id === id); const base = M.checks.find((x) => x.id === id).ms; c.ms = Math.max(12, Math.round(base * (0.8 + Math.random() * 0.5))); c.at = Date.now(); });
    drawChecks(); drawBanner(); toast(ids.length > 1 ? "Voamarina ny fanamarinana rehetra" : "Voamarina : " + checks.find((x) => x.id === ids[0]).name);
  };
  $("#m-checks", root).addEventListener("click", (e) => { const b = e.target.closest("[data-run]"); if (b && !b.disabled) run([b.dataset.run]); });
  $("#m-all", root).addEventListener("click", () => run(checks.map((c) => c.id)));

  const rc = $("#m-resp", root); let tResp; wireViews(rc, () => tResp, "Fotoana havaly");
  const drawResp = () => {
    let labels, values, sub; const H = M.hourly;
    if (range === "24") { const p = H.slice(-24); labels = p.map((x) => hhmm(x.ts)); values = p.map((x) => x.ms); sub = "Isan’ora, 24 ora farany"; }
    else if (range === "7") { const p = H.slice(-168), out = []; for (let i = 0; i < p.length; i += 4) { const g = p.slice(i, i + 4); out.push({ ts: g[0].ts, ms: Math.round(g.reduce((a, x) => a + x.ms, 0) / g.length) }); } labels = out.map((x) => `${dlab(x.ts)} ${hhmm(x.ts)}`); values = out.map((x) => x.ms); sub = "Salan’isa isaky ny 4 ora, 7 andro farany"; }
    else { labels = M.days.map((d) => dlab(d.ts)); values = M.days.map((d) => d.avgMs); sub = "Salan’isa isan’andro, 30 andro farany"; }
    $("[data-sub]", rc).textContent = sub;
    destroyIn($("[data-chart]", rc));
    $("[data-chart]", rc).innerHTML = `<ul class="legend legend--inline"><li><i style="background:#18917A"></i>Fotoana havaly</li><li><i class="dash"></i>Fetra « miadana » (${nf.format(S.slowMs)} ms)</li></ul><div id="m-resp-cv"></div>`;
    tResp = lineSeries($("#m-resp-cv", rc), { labels, values, threshold: S.slowMs, name: "Fotoana havaly", thresholdName: "Fetra miadana", summary: `Fotoana havaly, ${sub}. Salan’isa ${nf.format(Math.round(values.reduce((a, v) => a + v, 0) / values.length))} ms.` });
    if (!$("[data-table]", rc).hidden) $("[data-table]", rc).innerHTML = tableHtml(tResp, "Fotoana havaly");
  };
  $$("[data-r]", rc).forEach((b) => b.addEventListener("click", () => { range = b.dataset.r; $$("[data-r]", rc).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); drawResp(); }));
  const sc = $("#m-strip", root); let tStrip; wireViews(sc, () => tStrip, "Toetry ny tranonkala isan’andro");
  $("[data-chart]", sc).innerHTML = `<ul class="legend legend--inline">${Object.entries(STATUS).map(([k, v]) => `<li><i style="background:${v.color}"></i><span class="ic">${ICO[k]}</span>${v.label}</li>`).join("")}</ul><div id="m-strip-cv"></div>`;
  tStrip = statusStrip($("#m-strip-cv", sc), M.days);

  // formulaire des seuils
  const form = $("#m-form", root);
  const fill = () => { form.enabled.checked = S.enabled; form.slowMs.value = S.slowMs; form.uptimeMin.value = S.uptimeMin; form.sslDays.value = S.sslDays; form.emails.value = S.emails; };
  fill();
  const err = (k, msg) => { const box = $(`[data-k="${k}"]`, form); const e = $(".err", box); e.textContent = msg; e.hidden = !msg; box.classList.toggle("is-bad", !!msg); return !msg; };
  form.addEventListener("submit", (e) => {
    e.preventDefault(); const num = (k, lo, hi) => { const v = Number(form[k].value); return form[k].value === "" || Number.isNaN(v) || v < lo || v > hi ? `Isa eo anelanelan’ny ${lo} sy ${hi}.` : ""; };
    const mails = form.emails.value.split(",").map((x) => x.trim()).filter(Boolean);
    const okMail = mails.length > 0 && mails.every((m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m));
    const res = [err("slowMs", num("slowMs", 200, 10000)), err("uptimeMin", num("uptimeMin", 90, 100)), err("sslDays", num("sslDays", 1, 90)), err("emails", okMail ? "" : "Mailaka iray farafahakeliny, ary tsy maintsy mety daholo.")];
    if (res.includes(false)) { $(".is-bad input", form)?.focus(); return; }
    Object.assign(S, { enabled: form.enabled.checked, slowMs: Number(form.slowMs.value), uptimeMin: Number(form.uptimeMin.value), sslDays: Number(form.sslDays.value), emails: mails.join(", ") });
    if (save()) { toast("Voatahiry ny fampandrenesana"); drawChecks(); drawBanner(); drawScore(); drawResp(); }
  });
  $("#s-reset", root).addEventListener("click", () => { Object.assign(S, { enabled: true, slowMs: 1000, uptimeMin: 99.5, sslDays: 14 }); fill(); $$(".is-bad", form).forEach((b) => b.classList.remove("is-bad")); $$(".err", form).forEach((x) => (x.hidden = true)); save(); drawChecks(); drawBanner(); drawScore(); drawResp(); toast("Voaverina ny fetra mahazatra"); });
  drawBanner(); drawScore(); drawChecks(); drawResp();
}
