import { data, save } from "./resources.js";
import { esc, $, $$, toast, confirmDialog, h } from "./util.js";

export const TYPES = { church: ["Fiangonana", "#6B4A2F"], parking: ["Fiantsonana", "#2F6B5E"], entrance: ["Fidirana", "#3B7FC4"], other: ["Hafa", "#7A5BC7"] };
let ASPECT = 0.625; // hauteur / largeur de la carte modèle (mesurée)
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const gmaps = (p) => `https://www.google.com/maps?q=${p.lat},${p.lng}`;
const dirs = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
const embed = (p) => `<iframe src="https://www.google.com/maps?q=${p.lat},${p.lng}&z=17&output=embed" width="600" height="400" style="border:0" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="${p.name.replace(/"/g, "&quot;")}"></iframe>`;

export function mountPlaces(root) {
  const places = () => data("places");
  let draft = structuredClone(places().find((p) => p.main) || places()[0]); let isNew = false;
  const view = { lat: draft.lat, lng: draft.lng, span: 0.01 };
  const saved = () => (isNew ? null : places().find((p) => p.id === draft.id));
  const dirty = () => isNew || JSON.stringify(saved()) !== JSON.stringify(draft);

  root.innerHTML = `
    <header class="ph"><div><h1>Toerana (Google Maps)</h1><p class="ph__sub">Ovay ny toeran’ny fiangonana sy ny toerana ilaina (fiantsonana, fidirana…) aseho amin’ny tranonkala.</p></div><div class="ph__act"><button class="btn btn--primary" id="p-add" type="button"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>Ampio toerana</button></div></header>
    <p class="note" role="note"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7.2V11M8 5v.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span><b>Sarintany maodely.</b> Tsy afaka asehoana mivantana ny Google Maps ao amin’ity fanandramana ity. Ao amin’ny famokarana, hampiasaina ny Google Maps JavaScript API ho solon’ity sarintany ity ; mitovy ny latitude/longitude.</span></p>
    <div class="pl">
      <div class="pl__l">
        <section class="card pl__mapc"><div class="map" id="p-map" aria-label="Sarintany maodely. Tsindrio na asaovy ny pin hamindra ny toerana." tabindex="-1"><div class="map__bg" aria-hidden="true"></div><div id="p-pins"></div>
          <div class="map__ctl"><button type="button" class="mb" data-z="0.5" aria-label="Hanakaiky">+</button><button type="button" class="mb" data-z="2" aria-label="Hanalavitra">−</button><button type="button" class="mb mb--t" id="p-center" aria-label="Ataovy afovoany ny toerana voafidy"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div>
          <div class="map__s" id="p-scale"></div></div>
          <p class="help pl__hint">Tsindrio ny sarintany na asaovy ny pin hamindra ny toerana voafidy. Amin’ny fitendry : zana-tsipìka (Shift = lehibe kokoa).</p></section>
        <section class="card"><h2 class="h2">Lisitry ny toerana</h2><ul class="pl__list" id="p-list"></ul></section>
      </div>
      <div class="pl__r">
        <form class="card" id="p-form" novalidate><h2 class="h2" id="p-title"></h2>
          <div class="fld" data-k="name"><label for="pf-name">Anarana <span class="req" aria-hidden="true">*</span></label><input id="pf-name" name="name" type="text" maxlength="80" autocomplete="off"><small class="err" role="alert" hidden></small></div>
          <div class="fld" data-k="type"><label for="pf-type">Karazana</label><select id="pf-type" name="type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join("")}</select></div>
          <div class="fld" data-k="address"><label for="pf-addr">Adiresy</label><input id="pf-addr" name="address" type="text" maxlength="140" autocomplete="off"><small class="err" role="alert" hidden></small></div>
          <div class="pl__ll"><div class="fld" data-k="lat"><label for="pf-lat">Latitude</label><input id="pf-lat" name="lat" type="number" step="0.00001" inputmode="decimal"><small class="err" role="alert" hidden></small></div><div class="fld" data-k="lng"><label for="pf-lng">Longitude</label><input id="pf-lng" name="lng" type="number" step="0.00001" inputmode="decimal"><small class="err" role="alert" hidden></small></div></div>
          <div class="fld" data-k="hours"><label for="pf-h">Ora fivoriana</label><input id="pf-h" name="hours" type="text" maxlength="100" autocomplete="off"></div>
          <div class="fld" data-k="notes"><label for="pf-n">Fanazavana lalana</label><textarea id="pf-n" name="notes" rows="3" maxlength="300"></textarea><div class="cnt" aria-hidden="true"><span id="pf-cnt">0</span> / 300</div></div>
          <div class="fld fld--chk"><label class="chk"><input type="checkbox" name="main"><span>Toerana lehibe (ny fiangonana)</span></label><small class="err" id="pf-main-e" role="alert" hidden></small></div>
          <div class="fld"><span class="lbl">Sata</span><div class="seg seg--full" role="group" aria-label="Sata"><button type="button" data-st="draft" aria-pressed="true">Volavolana</button><button type="button" data-st="published" aria-pressed="false">Navoaka</button></div></div>
          <div class="pl__f"><button type="button" class="btn btn--danger-o" id="p-del">Fafao</button><span class="pl__d" id="p-dirty" aria-live="polite"></span><button type="button" class="btn" id="p-cancel">Foano</button><button type="submit" class="btn btn--primary" id="p-save">Tehirizo</button></div></form>
        <section class="card"><h2 class="h2">Ampiasao ao amin’ny tranonkala</h2><p class="chart__sub">Mitaky ny toerana voafidy (araka ny sarintany ankehitriny).</p><div id="p-out" class="out"></div></section>
      </div></div>`;

  const map = $("#p-map", root), pins = $("#p-pins", root), form = $("#p-form", root);
  // ---- projection linéaire (carte schématique) ----
  const px = (lng) => 50 + ((lng - view.lng) / view.span) * 100, py = (lat) => 50 - ((lat - view.lat) / (view.span * ASPECT)) * 100;
  const inv = (x, y) => ({ lng: view.lng + ((x - 50) / 100) * view.span, lat: view.lat - ((y - 50) / 100) * view.span * ASPECT });
  const all = () => [...places().filter((p) => p.id !== draft.id), draft];
  const drawMap = () => {
    if (!map.isConnected) return;
    ASPECT = map.clientHeight / map.clientWidth || 0.625;
    pins.innerHTML = all().map((p) => { const t = TYPES[p.type] || TYPES.other, x = px(p.lng), y = py(p.lat), sel = p.id === draft.id; if (x < -5 || x > 105 || y < -5 || y > 105) return ""; return `<button type="button" class="pin${sel ? " pin--sel" : ""}${p.main ? " pin--main" : ""}" data-id="${esc(p.id)}" style="left:${x}%;top:${y}%;--c:${t[1]}" aria-label="${esc(p.name || "Toerana vaovao")} (${esc(t[0])})${sel ? ", voafidy. Ampiasao ny zana-tsipìka hamindra" : ""}"><span class="pin__d">${p.main ? '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5v4M6 3.500h4M3 14V8.500l5-3 5 3V14z" fill="none" stroke="#fff" stroke-width="1.500" stroke-linejoin="round"/></svg>' : esc((t[0] || "?")[0])}</span><span class="pin__l">${esc(p.name || "Toerana vaovao")}</span></button>`; }).join("");
    const m = Math.round(view.span * 111320 * Math.cos((view.lat * Math.PI) / 180));
    $("#p-scale", root).textContent = `Sakany ≈ ${m >= 1000 ? (m / 1000).toFixed(1).replace(".", ",") + " km" : m + " m"}`;
  };
  const drawList = () => {
    $("#p-list", root).innerHTML = all().map((p) => { const t = TYPES[p.type] || TYPES.other; return `<li><button type="button" class="pli${p.id === draft.id ? " is-on" : ""}" data-id="${esc(p.id)}" aria-pressed="${p.id === draft.id}"><i style="background:${t[1]}"></i><span><b>${esc(p.name || "Toerana vaovao")}</b><small>${esc(t[0])} · ${p.lat != null && p.lat !== "" ? Number(p.lat).toFixed(5) : "—"}, ${p.lng != null && p.lng !== "" ? Number(p.lng).toFixed(5) : "—"}</small></span>${p.main ? '<span class="badge badge--teal">Lehibe</span>' : ""}${p.id === draft.id && isNew ? '<span class="badge">Vaovao</span>' : p.status === "published" ? '<span class="badge badge--ok">Navoaka</span>' : '<span class="badge badge--draft">Volavolana</span>'}</button></li>`; }).join("");
  };
  const drawOut = () => {
    const ok = Number.isFinite(+draft.lat) && Number.isFinite(+draft.lng) && draft.lat !== "" && draft.lng !== ""; const pub = places().filter((p) => p.status === "published").map((p) => ({ name: p.name, type: p.type, lat: p.lat, lng: p.lng, address: p.address, hours: p.hours, main: p.main }));
    const rows = ok ? [["Rohy Google Maps", gmaps(draft), "gm"], ["Rohy lalana (itinéraire)", dirs(draft), "dr"], ["Kaody iframe", embed(draft), "em"]] : [];
    $("#p-out", root).innerHTML = (ok ? rows.map(([l, v, k]) => `<div class="out__r"><label for="o-${k}">${l}</label><div><input id="o-${k}" readonly value="${esc(v)}"><button type="button" class="btn btn--sm" data-copy="o-${k}">Dika</button></div></div>`).join("") + `<p><a class="lnk" href="${esc(gmaps(draft))}" target="_blank" rel="noopener noreferrer">Sokafy ao amin’ny Google Maps</a></p>` : `<p class="muted">Fenoy ny latitude sy ny longitude.</p>`) + `<div class="out__r"><label for="o-json">JSON ho an’ny tranonkala (toerana navoaka ihany: ${pub.length})</label><div class="out__j"><textarea id="o-json" readonly rows="5">${esc(JSON.stringify(pub, null, 2))}</textarea><button type="button" class="btn btn--sm" data-copy="o-json">Dika</button></div></div>`;
  };
  const fillForm = () => {
    $("#p-title", root).textContent = isNew ? "Toerana vaovao" : "Ovay : " + draft.name;
    for (const k of ["name", "type", "address", "lat", "lng", "hours", "notes"]) form[k].value = draft[k] ?? "";
    form.main.checked = !!draft.main; form.main.disabled = !!draft.main; $("#pf-cnt", root).textContent = (draft.notes || "").length;
    $$("[data-st]", form).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.st === (draft.status || "draft"))));
    $$(".is-bad", form).forEach((b) => b.classList.remove("is-bad")); $$(".err", form).forEach((e) => (e.hidden = true));
    $("#p-del", root).disabled = isNew || !!draft.main; refreshDirty();
  };
  const refreshDirty = () => { const d = dirty(); $("#p-dirty", root).textContent = d ? "Tsy voatahiry" : "Voatahiry"; $("#p-save", root).disabled = !d; $("#p-cancel", root).disabled = !d; };
  const redraw = () => { drawMap(); drawList(); drawOut(); refreshDirty(); };
  const select = (id) => {
    if (id === draft.id) return;
    if (dirty()) { toast("Tehirizo na foano aloha ny fanovana."); return; }
    draft = structuredClone(places().find((p) => p.id === id)); isNew = false; Object.assign(view, { lat: draft.lat, lng: draft.lng }); fillForm(); redraw();
  };
  const setPos = (lat, lng) => { draft.lat = r5(lat); draft.lng = r5(lng); form.lat.value = draft.lat; form.lng.value = draft.lng; redraw(); };

  // ---- interactions carte ----
  let drag = false;
  const at = (e) => { const b = map.getBoundingClientRect(); return inv(((e.clientX - b.left) / b.width) * 100, ((e.clientY - b.top) / b.height) * 100); };
  map.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".map__ctl")) return;
    const pin = e.target.closest(".pin");
    if (pin && pin.dataset.id !== draft.id) { select(pin.dataset.id); return; }
    map.setPointerCapture(e.pointerId); drag = true; const p = at(e); setPos(p.lat, p.lng);
  });
  map.addEventListener("pointermove", (e) => { if (drag) { const p = at(e); setPos(p.lat, p.lng); } });
  map.addEventListener("pointerup", () => { drag = false; $(`.pin--sel`, map)?.focus({ preventScroll: true }); });
  map.addEventListener("keydown", (e) => {
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!k || !e.target.closest(".pin--sel")) return;
    e.preventDefault(); const st = (view.span / 100) * (e.shiftKey ? 10 : 1); setPos(Number(draft.lat) + k[1] * st * ASPECT, Number(draft.lng) + k[0] * st); $(`.pin--sel`, map)?.focus({ preventScroll: true });
  });
  $$(".mb[data-z]", map).forEach((b) => b.addEventListener("click", () => { view.span = Math.min(0.5, Math.max(0.0005, view.span * Number(b.dataset.z))); drawMap(); }));
  $("#p-center", root).addEventListener("click", () => { if (Number.isFinite(+draft.lat)) { Object.assign(view, { lat: +draft.lat, lng: +draft.lng }); drawMap(); } });
  $("#p-list", root).addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) select(b.dataset.id); });

  // ---- formulaire ----
  form.addEventListener("input", (e) => {
    const t = e.target; if (!t.name || t.name === "main") return; draft[t.name] = t.type === "number" ? (t.value === "" ? "" : Number(t.value)) : t.value;
    if (t.name === "notes") $("#pf-cnt", root).textContent = t.value.length;
    if ((t.name === "lat" || t.name === "lng") && Number.isFinite(+draft.lat) && Number.isFinite(+draft.lng) && draft.lat !== "" && draft.lng !== "") { Object.assign(view, { lat: +draft.lat, lng: +draft.lng }); }
    redraw();
  });
  form.main.addEventListener("change", () => { draft.main = form.main.checked; if (draft.main) form.main.disabled = true; redraw(); });
  $$("[data-st]", form).forEach((b) => b.addEventListener("click", () => { draft.status = b.dataset.st; $$("[data-st]", form).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); redraw(); }));
  const err = (k, msg) => { const box = $(`[data-k="${k}"]`, form); const e = $(".err", box); e.textContent = msg; e.hidden = !msg; box.classList.toggle("is-bad", !!msg); return !msg; };
  form.addEventListener("submit", (e) => {
    e.preventDefault(); const lat = form.lat.value === "" ? NaN : Number(form.lat.value), lng = form.lng.value === "" ? NaN : Number(form.lng.value);
    const ok = [err("name", draft.name.trim() ? "" : "Tsy maintsy fenoina."), err("lat", lat >= -90 && lat <= 90 ? "" : "Latitude eo anelanelan’ny −90 sy 90."), err("lng", lng >= -180 && lng <= 180 ? "" : "Longitude eo anelanelan’ny −180 sy 180.")];
    if (ok.includes(false)) { $(".is-bad input", form)?.focus(); return; }
    const others = places().filter((p) => p.id !== draft.id);
    if (!draft.main && !others.some((p) => p.main)) { const m = $("#pf-main-e", root); m.textContent = "Tsy maintsy misy toerana lehibe iray."; m.hidden = false; form.main.focus(); return; }
    $("#pf-main-e", root).hidden = true;
    const rec = { ...draft, name: draft.name.trim(), lat, lng };
    if (rec.main) others.forEach((p) => (p.main = false));
    if (isNew) { rec.id = "p-" + Date.now().toString(36); places().push(rec); } else places()[places().findIndex((p) => p.id === rec.id)] = rec;
    if (!save()) return; draft = structuredClone(rec); isNew = false; fillForm(); redraw(); toast("Voatahiry : " + rec.name);
  });
  $("#p-cancel", root).addEventListener("click", () => { if (isNew) { draft = structuredClone(places().find((p) => p.main) || places()[0]); isNew = false; } else draft = structuredClone(saved()); Object.assign(view, { lat: draft.lat, lng: draft.lng }); fillForm(); redraw(); });
  $("#p-del", root).addEventListener("click", async () => {
    if (draft.main) return toast("Tsy azo fafana ny toerana lehibe. Misafidiana toerana lehibe hafa aloha.");
    if (!(await confirmDialog({ title: "Fafana ve ny toerana?", body: `<b>${esc(draft.name)}</b> dia tsy ho aseho intsony amin’ny tranonkala.`, ok: "Fafao", danger: true }))) return;
    const i = places().findIndex((p) => p.id === draft.id); const [gone] = places().splice(i, 1); save();
    draft = structuredClone(places().find((p) => p.main) || places()[0]); Object.assign(view, { lat: draft.lat, lng: draft.lng }); fillForm(); redraw();
    toast("Voafafa : " + gone.name, { label: "Averina", run: () => { places().splice(i, 0, gone); save(); draft = structuredClone(gone); fillForm(); redraw(); } });
  });
  $("#p-add", root).addEventListener("click", () => {
    if (dirty()) return toast("Tehirizo na foano aloha ny fanovana.");
    draft = { id: "new", name: "", type: "other", address: "", lat: r5(view.lat), lng: r5(view.lng), hours: "", notes: "", main: false, status: "draft" }; isNew = true; fillForm(); redraw(); form.name.focus();
  });
  $("#p-out", root).addEventListener("click", async (e) => { const b = e.target.closest("[data-copy]"); if (!b) return; const el = $("#" + b.dataset.copy, root); try { await navigator.clipboard.writeText(el.value); toast("Voadika"); } catch { el.select(); document.execCommand("copy"); toast("Voadika"); } });
  new ResizeObserver(() => drawMap()).observe(map);
  fillForm(); redraw();
}
