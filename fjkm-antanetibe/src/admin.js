// « Fitantanana » : interface pour ajouter frises, entrées, personnes et photos.
// Les ajouts sont gardés dans ce navigateur (store.js) et peuvent être exportés / importés en JSON.
import { getTimelines, getTimeline, getEntries, getCustomPeople, allPersons, getPerson, getPastors, getSampana, getSampanaBySlug, olonaGroups, change, exportData, importData, resetData, storageSize, personPhoto, categoryLabel, entriesOfPerson, uid } from "./store.js";
import { slug } from "./ids.js";
import { esc } from "./pages.js";

const QUOTA = 5_000_000; // ordre de grandeur du stockage d'un navigateur (caractères)
const S = { tab: "frise", tl: "b", form: null, del: null, toast: "" };
const D = { images: [], photo: null, facts: [], blocks: [], verses: [] }; // brouillon en cours de saisie
let root = null;
let toastTimer = 0;

const $ = (s, r = root) => r.querySelector(s);
const $$ = (s, r = root) => [...r.querySelectorAll(s)];
const ico = (d) => `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const I = { plus: ico("M9 3v12M3 9h12"), x: ico("M4 4l10 10M14 4 4 14"), back: ico("M11 3 5 9l6 6") };

/* ------------------------- aides ------------------------- */
function toast(msg) {
  S.toast = msg;
  const t = $("#adm-toast");
  if (t) t.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    S.toast = "";
    const el = $("#adm-toast");
    if (el) el.textContent = "";
  }, 3500);
}

function field({ name, label, hint, required, type = "text", value = "", rows, max }) {
  const id = `f-${name}`;
  const input =
    rows
      ? `<textarea class="af__in" id="${id}" name="${name}" rows="${rows}"${max ? ` maxlength="${max}" data-max="${max}"` : ""} ${required ? 'aria-required="true"' : ""} aria-describedby="${id}-h ${id}-e">${esc(value)}</textarea>`
      : `<input class="af__in" id="${id}" name="${name}" type="${type}" value="${esc(value)}" autocomplete="off" ${required ? 'aria-required="true"' : ""} aria-describedby="${id}-h ${id}-e">`;
  return `<div class="af__f"><label class="af__l" for="${id}">${esc(label)}${required ? "" : ' <span class="af__opt">(tsy voatery)</span>'}</label>${input}<p class="af__h" id="${id}-h">${hint ? esc(hint) : ""}</p>${max ? `<p class="af__c" id="${id}-c" aria-live="polite"></p>` : ""}<p class="af__e" id="${id}-e" role="alert"></p></div>`;
}

function invalid(form, name, msg) {
  const el = form.elements[name];
  el.setAttribute("aria-invalid", "true");
  $(`#f-${name}-e`, form).textContent = msg;
  return el;
}
const clearInvalid = (form) => {
  $$("[aria-invalid]", form).forEach((e) => e.removeAttribute("aria-invalid"));
  $$(".af__e", form).forEach((e) => (e.textContent = ""));
};

// photo -> JPEG réduit (1400 px max) pour tenir dans le stockage du navigateur
function readImage(file, max = 1400) {
  return new Promise((res, rej) => {
    if (!/^image\//.test(file.type)) return rej(new Error("type"));
    const fr = new FileReader();
    fr.onerror = () => rej(new Error("lecture"));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error("image"));
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
        const w = Math.round(im.naturalWidth * k);
        const h = Math.round(im.naturalHeight * k);
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const g = c.getContext("2d");
        g.fillStyle = "#fff";
        g.fillRect(0, 0, w, h);
        g.drawImage(im, 0, 0, w, h);
        res({ src: c.toDataURL("image/jpeg", 0.82), w, h });
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

const save = (fn, okMsg) => {
  const r = change(fn);
  if (!r.ok) {
    toast(r.reason === "quota" ? "Tsy ampy toerana ao amin’ny navigateur. Fafao sary na alaivo ny angona." : "Tsy voatahiry.");
    return false;
  }
  toast(okMsg);
  return true;
};

// enregistre un élément : ajouté (collection propre) ou intégré (correction gardée à part)
function put(kind, coll, rec, existing) {
  const custom = !existing || existing.custom;
  return save((o) => {
    if (custom) {
      const i = o[coll].findIndex((x) => x.id === rec.id);
      i >= 0 ? (o[coll][i] = rec) : o[coll].push(rec);
    } else {
      const { id, tl, group, ...rest } = rec;
      o.edits[`${kind}:${id}`] = rest;
    }
  }, existing ? "Voaova." : "Voatahiry.");
}
const uniqueSlug = (base, taken) => {
  let id = slug(base) || "sampana";
  const root = id;
  for (let n = 2; taken.includes(id); n++) id = `${root}-${n}`;
  return id;
};
const lines = (t) => String(t || "").split("\n").map((x) => x.trim()).filter(Boolean);
const kvParse = (t) => lines(t).map((l) => { const i = l.indexOf(":"); return i < 0 ? [l, ""] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; });
const kvText = (kv) => (kv || []).map(([k, v]) => `${k}: ${v}`).join("\n");

// ligne de liste : même présentation pour tous les genres d'éléments
function row({ kind, rec, title, sub, link }) {
  const key = `${kind}:${rec.id}`;
  return `<li class="arow"><div><strong>${esc(title)}</strong><span>${esc(sub || "")}${rec.edited ? " · nahitsy" : ""}</span></div><span class="arow__act">${link ? `<a class="abtn abtn--quiet" href="#${link.hash}" ${link.attr}>Hijery</a>` : ""}<button type="button" class="abtn abtn--quiet" data-do="edit" data-kind="${kind}" data-id="${rec.id}">Ovay</button>${rec.custom ? delBtn(key) : rec.edited ? delBtn(`revert:${key}`, "Averina ny tany am-boalohany", "Averina") : ""}</span></li>`;
}

/* ------------------------- vues ------------------------- */
const tabs = () =>
  `<div class="seg" role="tablist" aria-label="Fizarana">${[["frise", "Frise"], ["olona", "Olona"], ["mpitandrina", "Mpitandrina"], ["sampana", "Sampana"], ["angona", "Angona"]]
    .map(([k, l]) => `<button type="button" role="tab" class="seg__b" id="tab-${k}" aria-selected="${S.tab === k}" aria-controls="adm-panel" data-tab="${k}" tabindex="${S.tab === k ? 0 : -1}">${l}</button>`)
    .join("")}</div>`;

const delBtn = (key, confirm = "Hamafiso ny famafana", label = "Fafao") =>
  S.del === key
    ? `<span class="arow__confirm"><button type="button" class="abtn abtn--danger" data-do="del-yes" data-key="${key}">${confirm}</button><button type="button" class="abtn" data-do="del-no">Aoka</button></span>`
    : `<button type="button" class="abtn abtn--quiet abtn--dangertext" data-do="del" data-key="${key}">${label}</button>`;

function timelinePanel() {
  const tl = getTimeline(S.tl) || getTimeline("b");
  S.tl = tl.id;
  const entries = getEntries(tl.id);
  const mine = entries.filter((e) => e.custom);
  const base = entries.filter((e) => !e.custom);
  const f = S.form;
  const eRow = (e) => row({ kind: "entry", rec: e, title: e.label, sub: [categoryLabel(tl, e.category), e.text.slice(0, 90) + (e.text.length > 90 ? "…" : "")].filter(Boolean).join(" · "), link: { hash: `taona-${e.id}`, attr: `data-route="taona-${e.id}"` } });
  return `
  <div class="af__bar">
    <div class="af__f af__f--grow"><label class="af__l" for="f-tl">Frise</label>
      <select class="af__in" id="f-tl" data-do="pick-tl">${getTimelines().map((t) => `<option value="${t.id}"${t.id === tl.id ? " selected" : ""}>${esc(t.title)}</option>`).join("")}</select></div>
    <button type="button" class="abtn" data-do="new" data-kind="timeline">${I.plus}Frise vaovao</button>
  </div>
  ${f?.kind === "timeline" ? timelineForm(f.id) : ""}
  ${tl.custom && f?.kind !== "timeline" ? `<div class="arow arow--head"><div><strong>${esc(tl.title)}</strong>${tl.intro ? `<span>${esc(tl.intro)}</span>` : ""}</div><span class="arow__act"><button type="button" class="abtn abtn--quiet" data-do="edit" data-kind="timeline" data-id="${tl.id}">Ovay</button>${delBtn(`timeline:${tl.id}`)}</span></div>` : ""}
  ${f?.kind === "entry" ? entryForm(tl, f.id) : `<div class="af__head"><h2 class="h3">Zavatra ao amin’ity frise ity</h2><button type="button" class="abtn abtn--primary" data-do="new" data-kind="entry">${I.plus}Ampio zavatra</button></div>`}
  ${mine.length ? `<ul class="alist" aria-label="Zavatra nampiana">${mine.map(eRow).join("")}</ul>` : `<p class="aempty">Mbola tsy misy zavatra nampiana amin’ity frise ity. Tsindrio hoe “Ampio zavatra”.</p>`}
  <details class="adet"><summary>Zavatra efa ao (${base.length})</summary>
    <ul class="alist">${base.map(eRow).join("") || '<li class="aempty">Tsy misy.</li>'}</ul>
  </details>`;
}

function timelineForm(id) {
  const t = id ? getTimeline(id) : null;
  return `<form class="af" data-form="timeline" novalidate>
    <h3 class="h3">${t ? "Ovay ny frise" : "Frise vaovao"}</h3>
    ${field({ name: "title", label: "Lohateny", required: true, value: t?.title || "", hint: "Ohatra: Ny tantaran’ny sampana" })}
    ${field({ name: "intro", label: "Fampidirana", rows: 3, value: t?.intro || "" })}
    ${field({ name: "cats", label: "Sokajy", rows: 4, value: t ? t.categories.map((c) => c.label).join("\n") : "", hint: "Iray isaky ny andalana. Ampiasaina ho sivana ao amin’ny frise." })}
    <div class="af__act"><button class="abtn abtn--primary" type="submit">Tahiry</button><button type="button" class="abtn" data-do="cancel">Foana</button></div>
  </form>`;
}

// longueur maximale d'une description (une entrée déjà plus longue garde sa longueur actuelle)
const textMax = (tl, e) => (tl.maxText ? Math.max(tl.maxText, e?.text.length || 0) : 0);
const countText = (ta) => {
  const c = $(`#${ta.id}-c`);
  if (c) c.textContent = `${ta.value.length} / ${ta.dataset.max} litera`;
};

function entryForm(tl, id) {
  const e = id ? getEntries(tl.id).find((x) => x.id === id) : null;
  const people = allPersons();
  return `<form class="af" data-form="entry" novalidate>
    <h3 class="h3">${e ? "Ovay ny zavatra" : "Zavatra vaovao"}</h3>
    ${field({ name: "label", label: "Taona na daty", required: true, value: e?.label || "", hint: "Ohatra: 1935, 2008–2009 na 12 Jolay 1990" })}
    ${
      tl.categories.length
        ? `<div class="af__f"><label class="af__l" for="f-category">${esc(tl.categoryLabel)} <span class="af__opt">(tsy voatery)</span></label><select class="af__in" id="f-category" name="category"><option value="">Tsy misy</option>${tl.categories.map((c) => `<option value="${esc(c.id)}"${e?.category === c.id ? " selected" : ""}>${esc(c.label)}</option>`).join("")}</select><p class="af__h"></p></div>`
        : ""
    }
    ${field({ name: "text", label: "Famaritana", required: true, rows: 6, value: e?.text || "", max: textMax(tl, e), hint: textMax(tl, e) ? `Hatramin’ny ${textMax(tl, e)} litera, mba hijanona ho fohy ny frise. Andalana vaovao = fehintsoratra vaovao.` : "Andalana vaovao = fehintsoratra vaovao." })}
    <fieldset class="af__set"><legend class="af__l">Olona voalaza</legend>
      <input class="af__in" type="search" id="f-psearch" placeholder="Hikaroka anarana" aria-label="Hikaroka olona" autocomplete="off">
      <ul class="apick" id="adm-people">${people.map((p) => personPick(p, e?.people.includes(p.id))).join("")}</ul>
      <details class="adet adet--in"><summary>Olona vaovao tsy ao amin’ny lisitra</summary>
        <div class="af__pair">${field({ name: "np-name", label: "Anarana" })}${field({ name: "np-role", label: "Andraikitra" })}</div>
        <button type="button" class="abtn" data-do="quick-person">${I.plus}Ampio olona</button>
      </details>
    </fieldset>
    <fieldset class="af__set"><legend class="af__l">Sary</legend>
      <label class="abtn abtn--file"><input type="file" accept="image/*" multiple data-do="pick-images" class="vh">${I.plus}Hisafidy sary</label>
      <p class="af__h">Ho kely ho azy ny sary mba hitoetra ao amin’ny navigateur.</p>
      <ul class="aimgs" id="adm-imgs"></ul>
    </fieldset>
    <fieldset class="af__set"><legend class="af__l">Antsipiriany</legend>
      <ul class="afacts" id="adm-facts"></ul>
      <button type="button" class="abtn" data-do="add-fact">${I.plus}Ampio andalana</button>
    </fieldset>
    <div class="af__act"><button class="abtn abtn--primary" type="submit">Tahiry</button><button type="button" class="abtn" data-do="cancel">Foana</button></div>
  </form>`;
}

const personPick = (p, on) => {
  const id = `pk-${p.id}`;
  return `<li data-name="${esc((p.name + " " + p.role).toLowerCase())}"><label class="apick__r" for="${id}"><input type="checkbox" id="${id}" value="${esc(p.id)}"${on ? " checked" : ""}><span><strong>${esc(p.name)}</strong><small>${esc(p.role)}</small></span></label></li>`;
};

const imgRows = () =>
  D.images
    .map(
      (im, i) => `<li class="aimg"><img src="${im.src}" alt="" width="64" height="64"><div class="aimg__f">
        <label class="af__l" for="cap-${i}">Fanazavana ny sary</label><input class="af__in" id="cap-${i}" data-cap="${i}" value="${esc(im.cap || "")}" autocomplete="off">
      </div><button type="button" class="abtn abtn--quiet abtn--dangertext" data-do="rm-img" data-i="${i}" aria-label="Esory ny sary">${I.x}</button></li>`
    )
    .join("");

const factRows = () =>
  D.facts
    .map(
      (f, i) => `<li class="afact"><input class="af__in" data-fk="${i}" value="${esc(f[0])}" placeholder="Lohateny (ohatra: Mpitandrina)" aria-label="Lohateny"><input class="af__in" data-fv="${i}" value="${esc(f[1])}" placeholder="Soratra" aria-label="Soratra"><button type="button" class="abtn abtn--quiet abtn--dangertext" data-do="rm-fact" data-i="${i}" aria-label="Esory ny andalana">${I.x}</button></li>`
    )
    .join("");

const photoField = () => `<fieldset class="af__set"><legend class="af__l">Sary</legend>
        <label class="abtn abtn--file"><input type="file" accept="image/*" data-do="pick-photo" class="vh">${I.plus}Hisafidy sary</label>
        <ul class="aimgs" id="adm-photo"></ul></fieldset>`;
const formActs = `<div class="af__act"><button class="abtn abtn--primary" type="submit">Tahiry</button><button type="button" class="abtn" data-do="cancel">Foana</button></div>`;
const head = (title, kind, label) => `<div class="af__head"><h2 class="h3">${title}</h2><button type="button" class="abtn abtn--primary" data-do="new" data-kind="${kind}">${I.plus}${label}</button></div>`;

function peoplePanel() {
  const f = S.form?.kind === "person" ? S.form : null;
  const p = f?.id ? getPerson(f.id) : null;
  const groups = olonaGroups.filter((g) => g.kind !== "list");
  const form = f
    ? `<form class="af" data-form="person" novalidate><h3 class="h3">${p ? "Ovay ny olona" : "Olona vaovao"}</h3>
      ${field({ name: "name", label: "Anarana", required: true, value: p?.name || "" })}
      ${field({ name: "role", label: "Andraikitra", required: true, value: p?.role || "", hint: "Ohatra: Mpiandry, Mpiara-miasa, Mpitondra" })}
      ${field({ name: "when", label: "Taona na vanim-potoana", value: p?.when || "" })}
      ${field({ name: "note", label: "Fanamarihana", rows: 3, value: p?.note || "" })}
      ${!p || p.custom ? `<div class="af__f"><label class="af__l" for="f-group">Vondrona ao amin’ny pejin’ny olona</label><select class="af__in" id="f-group" name="group"><option value="">Olona nampiana</option>${groups.map((g) => `<option value="${g.id}"${p?.group === g.id ? " selected" : ""}>${esc(g.title)}</option>`).join("")}</select><p class="af__h"></p></div>` : ""}
      ${photoField()}${formActs}</form>`
    : head("Olona nampiana", "person", "Ampio olona");
  const mine = getCustomPeople();
  const base = allPersons().filter((q) => !q.custom);
  const pRow = (q) => row({ kind: "person", rec: q, title: q.name, sub: `${q.role}${entriesOfPerson(q.id).length ? ` · voalaza ao amin’ny zavatra ${entriesOfPerson(q.id).length}` : ""}` });
  return `${form}${mine.length ? `<ul class="alist">${mine.map(pRow).join("")}</ul>` : `<p class="aempty">Mbola tsy misy olona nampiana. Ireo olona efa ao amin’ny tantara dia azo isafidianana rehefa mameno zavatra.</p>`}
  <details class="adet"><summary>Olona efa ao (${base.length})</summary><ul class="alist">${base.map(pRow).join("")}</ul></details>`;
}

function pastorsPanel() {
  const f = S.form?.kind === "pastor" ? S.form : null;
  const p = f?.id ? getPastors().find((x) => x.id === f.id) : null;
  const form = f
    ? `<form class="af" data-form="pastor" novalidate><h3 class="h3">${p ? "Ovay ny mpitandrina" : "Mpitandrina vaovao"}</h3>
      ${field({ name: "name", label: "Anarana", required: true, value: p?.name || "", hint: "Ohatra: RAKOTO Jean" })}
      ${field({ name: "years", label: "Taona nanompoany", required: true, value: p?.years || "", hint: "Ohatra: 2017 – 2030 na 2031 – …" })}
      <label class="aimg__chk"><input type="checkbox" name="current"${p?.current ? " checked" : ""}> Mpitandrina ankehitriny</label>
      ${photoField()}${formActs}</form>`
    : head("Ireo mpitandrina", "pastor", "Ampio mpitandrina");
  return `${form}<ul class="alist">${getPastors().map((q) => row({ kind: "pastor", rec: q, title: q.name, sub: q.years + (q.current ? " · ankehitriny" : "") })).join("")}</ul>`;
}

const blockRows = () =>
  D.blocks
    .map(
      (b, i) => `<li class="ablock" data-b="${i}">
      <div class="af__f"><label class="af__l" for="bh-${i}">Lohateny</label><input class="af__in" id="bh-${i}" data-bk="h" value="${esc(b.h)}" autocomplete="off"></div>
      <div class="af__f"><label class="af__l" for="bp-${i}">Fehintsoratra</label><textarea class="af__in" id="bp-${i}" data-bk="p" rows="3">${esc(b.p)}</textarea><p class="af__h">Andalana vaovao = fehintsoratra vaovao.</p></div>
      <details class="adet adet--in"><summary>Lisitra, antsipiriany, fanampiny</summary>
        <div class="af__f"><label class="af__l" for="bu-${i}">Lisitra</label><textarea class="af__in" id="bu-${i}" data-bk="ul" rows="3">${esc(b.ul)}</textarea><p class="af__h">Anarana iray isaky ny andalana.</p></div>
        <div class="af__f"><label class="af__l" for="bk-${i}">Antsipiriany</label><textarea class="af__in" id="bk-${i}" data-bk="kv" rows="3">${esc(b.kv)}</textarea><p class="af__h">Lohateny: sanda, iray isaky ny andalana.</p></div>
        <div class="af__f"><label class="af__l" for="ba-${i}">Fanampiny aorian’ny lisitra</label><textarea class="af__in" id="ba-${i}" data-bk="after" rows="2">${esc(b.after)}</textarea></div>
      </details>
      <button type="button" class="abtn abtn--quiet abtn--dangertext" data-do="rm-block" data-i="${i}">${I.x}Esory ity fizarana ity</button></li>`
    )
    .join("");
const verseRows = () =>
  D.verses
    .map((v, i) => `<li class="afact"><input class="af__in" data-vt="${i}" value="${esc(v.text)}" placeholder="Teny" aria-label="Teny"><input class="af__in" data-vr="${i}" value="${esc(v.ref || "")}" placeholder="Toerana (Lioka 15:15)" aria-label="Toerana"><button type="button" class="abtn abtn--quiet abtn--dangertext" data-do="rm-verse" data-i="${i}" aria-label="Esory ny teny">${I.x}</button></li>`)
    .join("");

function sampanaPanel() {
  const f = S.form?.kind === "sampana" ? S.form : null;
  const p = f?.id ? getSampanaBySlug(f.id) : null;
  const form = f
    ? `<form class="af" data-form="sampana" novalidate><h3 class="h3">${p ? "Ovay ny sampana" : "Sampana vaovao"}</h3>
      <div class="af__pair">${field({ name: "code", label: "Anarana fohy", required: true, value: p?.code || "", hint: "Ohatra: SA, STK" })}${field({ name: "year", label: "Taona niorina", required: true, type: "number", value: p?.year || "" })}</div>
      ${field({ name: "name", label: "Karazana", value: p?.name || "", hint: "Ohatra: Sampana vehivavy" })}
      ${field({ name: "title", label: "Lohateny feno", value: p?.title || "", hint: "Aseho ao amin’ny pejy. Raha foana dia ilay anarana fohy." })}
      ${field({ name: "founded", label: "Daty niorina", value: p?.founded || "", hint: "Ohatra: 12 Martsa 2008" })}
      ${field({ name: "info", label: "Fanazavana fohy", required: true, rows: 3, value: p?.info || "", hint: "Aseho ao amin’ny lisitry ny sampana." })}
      <fieldset class="af__set"><legend class="af__l">Fizarana ao amin’ny pejy</legend><ul class="ablocks" id="adm-blocks"></ul><button type="button" class="abtn" data-do="add-block">${I.plus}Ampio fizarana</button></fieldset>
      <fieldset class="af__set"><legend class="af__l">Teny ao amin’ny Baiboly</legend><ul class="afacts" id="adm-verses"></ul><button type="button" class="abtn" data-do="add-verse">${I.plus}Ampio teny</button></fieldset>
      <fieldset class="af__set"><legend class="af__l">Sary</legend>
        <label class="abtn abtn--file"><input type="file" accept="image/*" multiple data-do="pick-images" class="vh">${I.plus}Hisafidy sary</label>
        <ul class="aimgs" id="adm-imgs"></ul></fieldset>
      ${formActs}</form>`
    : head("Ireo sampana", "sampana", "Ampio sampana");
  return `${form}<ul class="alist">${getSampana().map((m) => row({ kind: "sampana", rec: m, title: `${m.code}${m.name ? ` · ${m.name}` : ""}`, sub: String(m.year), link: { hash: `sampana-${m.id}`, attr: `data-sampana="${m.id}"` } })).join("")}</ul>`;
}

function dataPanel() {
  const used = storageSize();
  const pct = Math.min(100, Math.round((used / QUOTA) * 100));
  return `
  <section class="adata"><h2 class="h3">Tahirin-kevitra</h2>
    <p class="aempty">Ny zavatra ampidirinao dia voatahiry ao amin’ity navigateur ity ihany. Alaivo ny angona mba hitahiry azy na hamindra azy amin’ny fitaovana hafa.</p>
    <div class="ameter" role="img" aria-label="Toerana nampiasaina: ${pct} isan-jato"><span style="width:${pct}%"></span></div>
    <p class="af__h">Toerana nampiasaina: ${Math.max(1, Math.round(used / 1000))} Ko, ~${pct}%</p>
    <div class="af__act"><button type="button" class="abtn abtn--primary" data-do="export-save">Alaivo ny rakitra</button><button type="button" class="abtn" data-do="export-copy">Adikao</button></div>
    <textarea class="af__in adata__box" id="adm-export" readonly rows="4" aria-label="Angona alaina" hidden></textarea>
  </section>
  <section class="adata"><h2 class="h3">Ampidiro ny angona</h2>
    <label class="abtn abtn--file"><input type="file" accept=".json,application/json" data-do="pick-json" class="vh">Hisafidy rakitra</label>
    <div class="af__f"><label class="af__l" for="adm-import">Na apetraho eto ny angona</label><textarea class="af__in adata__box" id="adm-import" rows="4" aria-describedby="adm-import-e"></textarea><p class="af__e" id="adm-import-e" role="alert"></p></div>
    <button type="button" class="abtn" data-do="import">Ampidiro</button>
  </section>
  <section class="adata"><h2 class="h3">Hamafa ny zavatra rehetra nampiana</h2>
    <p class="aempty">Tsy mikasika ny tantara efa ao amin’ny tranokala izany.</p>
    ${S.del === "reset" ? `<span class="arow__confirm"><button type="button" class="abtn abtn--danger" data-do="del-yes" data-key="reset">Hamafiso ny famafana</button><button type="button" class="abtn" data-do="del-no">Aoka</button></span>` : `<button type="button" class="abtn abtn--dangertext" data-do="del" data-key="reset">Fafao ny zavatra rehetra</button>`}
  </section>`;
}

function render(focus) {
  const panel = { frise: timelinePanel, olona: peoplePanel, mpitandrina: pastorsPanel, sampana: sampanaPanel, angona: dataPanel }[S.tab]();
  $("#adm-body").innerHTML = `${tabs()}<div id="adm-panel" role="tabpanel" aria-labelledby="tab-${S.tab}" class="apanel">${panel}</div>`;
  if (S.form?.kind === "entry") {
    const ta = $("#f-text");
    if (ta?.dataset.max) countText(ta);
    $("#adm-imgs").innerHTML = imgRows();
    $("#adm-facts").innerHTML = factRows();
  }
  if (S.form?.kind === "sampana") {
    $("#adm-imgs").innerHTML = imgRows();
    $("#adm-blocks").innerHTML = blockRows();
    $("#adm-verses").innerHTML = verseRows();
  }
  if (S.form?.kind === "person" || S.form?.kind === "pastor") paintPhoto();
  if (focus) (typeof focus === "string" ? $(focus) : $("form .af__in"))?.focus();
}
const paintPhoto = () => {
  const el = $("#adm-photo");
  if (el) el.innerHTML = D.photo ? `<li class="aimg"><img src="${D.photo.src}" alt="" width="64" height="64"><div class="aimg__f"><label class="af__l" for="ph-cap">Fanazavana ny sary</label><input class="af__in" id="ph-cap" data-pcap value="${esc(D.photo.cap || "")}" autocomplete="off"></div><button type="button" class="abtn abtn--quiet abtn--dangertext" data-do="rm-photo" aria-label="Esory ny sary">${I.x}</button></li>` : "";
};

/* ------------------------- actions ------------------------- */
const lookup = {
  entry: (id) => getEntries(S.tl).find((x) => x.id === id),
  person: (id) => getPerson(id),
  pastor: (id) => getPastors().find((x) => x.id === id),
  sampana: (id) => getSampanaBySlug(id),
};
function openForm(kind, id = null) {
  S.form = { kind, id };
  S.del = null;
  Object.assign(D, { images: [], facts: [], photo: null, blocks: [], verses: [] });
  const rec = id && lookup[kind]?.(id);
  if (kind === "entry" && rec) {
    D.images = rec.images.map((x) => ({ ...x }));
    D.facts = rec.facts.map((f) => [...f]);
  }
  if ((kind === "person" || kind === "pastor") && rec) {
    const ph = kind === "person" ? personPhoto(rec) : rec.photo;
    D.photo = ph ? { src: ph.src, cap: ph.cap || "", w: ph.w, h: ph.h } : null;
  }
  if (kind === "sampana" && rec) {
    D.images = rec.photos.map((x) => ({ ...x }));
    D.verses = rec.verses.map((v) => ({ text: v.text, ref: v.ref || "" }));
    D.blocks = rec.blocks.map((b) => ({ h: b.h || "", p: (b.p || []).join("\n"), ul: (b.ul || []).join("\n"), kv: kvText(b.kv), after: (b.after || []).join("\n") }));
  }
  if (kind === "sampana" && !rec) D.blocks = [{ h: "", p: "", ul: "", kv: "", after: "" }];
  render(true);
  $("form")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}
function closeForm(focusSel) {
  S.form = null;
  render(focusSel);
}
const firstBad = (form, checks) => {
  clearInvalid(form);
  let first = null;
  for (const [name, bad, msg] of checks) if (bad) { const el = invalid(form, name, msg); first = first || el; }
  first?.focus();
  return !!first;
};
const afterSave = (ok, rec, existing) => ok && closeForm(existing ? `[data-id="${rec.id}"]` : `[data-do="new"]`);

function submitEntry(form) {
  const tl = getTimeline(S.tl);
  const label = form.elements.label.value.trim();
  const text = form.elements.text.value.trim();
  const existing = S.form.id ? lookup.entry(S.form.id) : null;
  const max = textMax(tl, existing);
  if (firstBad(form, [["label", !label, "Ampidiro ny taona na ny daty."], ["text", !text, "Soraty ny famaritana."], ["text", max && text.length > max, `Mihoatra ny ${max} litera ny famaritana. Fohazo kely azafady.`]])) return;
  const rec = {
    id: existing?.id || uid("e"),
    tl: tl.id,
    label,
    category: form.elements.category?.value || "",
    text,
    people: $$("#adm-people input:checked", form).map((c) => c.value),
    images: D.images.map((x) => ({ src: x.src, w: x.w, h: x.h, cap: (x.cap || "").trim(), alt: (x.cap || "").trim() || label })),
    facts: D.facts.map(([k, v]) => [k.trim(), v.trim()]).filter(([k, v]) => k && v),
  };
  afterSave(put("entry", "entries", rec, existing), rec, existing);
}

function submitTimeline(form) {
  const title = form.elements.title.value.trim();
  if (firstBad(form, [["title", !title, "Ampidiro ny lohateny."]])) return;
  const old = S.form.id ? getTimeline(S.form.id) : null;
  const id = old?.id || uid("t");
  const used = new Set();
  const categories = lines(form.elements.cats.value).map((label, i) => {
    let cid = old?.categories.find((c) => c.label === label)?.id || slug(label) || `c${i}`;
    while (used.has(cid)) cid += "-";
    used.add(cid);
    return { id: cid, label };
  });
  const rec = { id, title, intro: form.elements.intro.value.trim(), categoryLabel: "Sokajy", categories, layout: "list" };
  if (put("timeline", "timelines", rec, old)) {
    S.tl = id;
    closeForm();
  }
}

function submitPerson(form) {
  const name = form.elements.name.value.trim();
  const role = form.elements.role.value.trim();
  if (firstBad(form, [["name", !name, "Ampidiro ny anarana."], ["role", !role, "Ampidiro ny andraikitra."]])) return;
  const existing = S.form.id ? lookup.person(S.form.id) : null;
  const rec = { id: existing?.id || `p-${uid("")}`, name, role, when: form.elements.when.value.trim(), note: form.elements.note.value.trim(), photo: D.photo ? { src: D.photo.src, cap: (D.photo.cap || "").trim() || name, w: D.photo.w, h: D.photo.h } : null };
  if (form.elements.group) rec.group = form.elements.group.value;
  if (!D.photo && !existing) delete rec.photo;
  afterSave(put("person", "people", rec, existing), rec, existing);
}

function submitPastor(form) {
  const name = form.elements.name.value.trim();
  const years = form.elements.years.value.trim();
  if (firstBad(form, [["name", !name, "Ampidiro ny anarana."], ["years", !years, "Ampidiro ny taona nanompoany."]])) return;
  const existing = S.form.id ? lookup.pastor(S.form.id) : null;
  const rec = { id: existing?.id || `m-${uid("")}`, name, years, current: form.elements.current.checked, photo: D.photo ? { src: D.photo.src, cap: (D.photo.cap || "").trim() || name, w: D.photo.w, h: D.photo.h } : null };
  afterSave(put("pastor", "pastors", rec, existing), rec, existing);
}

function submitSampana(form) {
  const code = form.elements.code.value.trim();
  const year = form.elements.year.value.trim();
  const info = form.elements.info.value.trim();
  if (firstBad(form, [["code", !code, "Ampidiro ny anarana fohy."], ["year", !/^\d{4}$/.test(year), "Ampidiro ny taona misy tarehimarika 4, ohatra 2008."], ["info", !info, "Soraty ny fanazavana fohy."]])) return;
  const existing = S.form.id ? lookup.sampana(S.form.id) : null;
  const blocks = D.blocks
    .map((b) => ({ h: b.h.trim(), p: lines(b.p), ul: lines(b.ul), kv: kvParse(b.kv), after: lines(b.after) }))
    .filter((b) => b.h || b.p.length || b.ul.length || b.kv.length || b.after.length)
    .map(({ h, p, ul, kv, after }) => ({ h, ...(p.length ? { p } : {}), ...(kv.length ? { kv } : {}), ...(ul.length ? { ul } : {}), ...(after.length ? { after } : {}) }));
  const rec = {
    id: existing?.id || uniqueSlug(code, getSampana().map((x) => x.id)),
    code,
    name: form.elements.name.value.trim(),
    title: form.elements.title.value.trim() || code,
    year: Number(year),
    info,
    founded: form.elements.founded.value.trim(),
    blocks,
    verses: D.verses.map((v) => ({ text: v.text.trim(), ...(v.ref.trim() ? { ref: v.ref.trim() } : {}) })).filter((v) => v.text),
    photos: D.images.map((x) => ({ src: x.src, w: x.w, h: x.h, cap: (x.cap || "").trim() })),
  };
  afterSave(put("sampana", "sampana", rec, existing), rec, existing);
}

const COLL = { entry: "entries", person: "people", pastor: "pastors", sampana: "sampana", timeline: "timelines" };
function doDelete(key) {
  if (key === "reset") {
    const r = resetData();
    toast(r.ok ? "Voafafa." : "Tsy voafafa.");
    return;
  }
  const revert = key.startsWith("revert:");
  const [kind, id] = (revert ? key.slice(7) : key).split(":");
  const ok = save((o) => {
    if (revert) return void delete o.edits[`${kind}:${id}`];
    o[COLL[kind]] = o[COLL[kind]].filter((x) => x.id !== id);
    if (kind === "person") o.entries.forEach((e) => (e.people = (e.people || []).filter((x) => x !== id)));
    if (kind === "timeline") o.entries = o.entries.filter((x) => x.tl !== id);
  }, revert ? "Naverina." : "Voafafa.");
  if (ok && kind === "timeline") S.tl = "b";
}

async function addFiles(files, multiple) {
  const list = [...files];
  for (const f of list) {
    try {
      const im = await readImage(f);
      if (multiple) D.images.push({ ...im, cap: "" });
      else D.photo = { ...im, cap: "" };
    } catch {
      toast(`Tsy azoko ny sary “${f.name}”.`);
    }
  }
  if (multiple) $("#adm-imgs").innerHTML = imgRows();
  else paintPhoto();
}

const copy = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

async function onClick(e) {
  const t = e.target.closest("[data-tab],[data-do]");
  if (!t) return;
  if (t.dataset.tab) {
    S.tab = t.dataset.tab;
    S.form = null;
    S.del = null;
    return render(`#tab-${S.tab}`);
  }
  const d = t.dataset.do;
  if (t.tagName === "INPUT" || t.tagName === "SELECT") return;
  if (d === "new") return openForm(t.dataset.kind);
  if (d === "edit") return openForm(t.dataset.kind, t.dataset.id);
  if (d === "add-block") {
    D.blocks.push({ h: "", p: "", ul: "", kv: "", after: "" });
    $("#adm-blocks").innerHTML = blockRows();
    return $$("[data-bk='h']").at(-1)?.focus();
  }
  if (d === "rm-block") {
    D.blocks.splice(Number(t.dataset.i), 1);
    return ($("#adm-blocks").innerHTML = blockRows());
  }
  if (d === "add-verse") {
    D.verses.push({ text: "", ref: "" });
    $("#adm-verses").innerHTML = verseRows();
    return $$("[data-vt]").at(-1)?.focus();
  }
  if (d === "rm-verse") {
    D.verses.splice(Number(t.dataset.i), 1);
    return ($("#adm-verses").innerHTML = verseRows());
  }
  if (d === "cancel") return closeForm();
  if (d === "del") {
    S.del = t.dataset.key;
    return render(`[data-do="del-yes"]`);
  }
  if (d === "del-no") {
    S.del = null;
    return render();
  }
  if (d === "del-yes") {
    S.del = null;
    doDelete(t.dataset.key);
    return render();
  }
  if (d === "add-fact") {
    D.facts.push(["", ""]);
    $("#adm-facts").innerHTML = factRows();
    return $$("[data-fk]").at(-1)?.focus();
  }
  if (d === "rm-fact") {
    D.facts.splice(Number(t.dataset.i), 1);
    return ($("#adm-facts").innerHTML = factRows());
  }
  if (d === "rm-img") {
    D.images.splice(Number(t.dataset.i), 1);
    return ($("#adm-imgs").innerHTML = imgRows());
  }
  if (d === "rm-photo") {
    D.photo = null;
    return paintPhoto();
  }
  if (d === "quick-person") {
    const form = $("form");
    const name = form.elements["np-name"].value.trim();
    const role = form.elements["np-role"].value.trim();
    clearInvalid(form);
    if (!name) return invalid(form, "np-name", "Ampidiro ny anarana.").focus();
    if (!role) return invalid(form, "np-role", "Ampidiro ny andraikitra.").focus();
    const id = `p-${uid("")}`;
    if (!save((o) => void o.people.push({ id, name, role, when: "", note: "" }), "Voatahiry ny olona.")) return;
    // la liste de l'entrée en cours est conservée : on ajoute la ligne cochée, sans tout redessiner
    $("#adm-people").insertAdjacentHTML("afterbegin", personPick({ id, name, role }, true));
    form.elements["np-name"].value = form.elements["np-role"].value = "";
    return;
  }
  if (d === "export-save" || d === "export-copy") {
    const data = exportData();
    const box = $("#adm-export");
    box.hidden = false;
    box.value = data;
    if (d === "export-copy") {
      box.select();
      return toast((await copy(data)) ? "Voadika." : "Voafantina ny soratra: adikao amin’ny tanana.");
    }
    try {
      const dl = await window.claude?.use?.("downloads");
      if (!dl) throw new Error("none");
      await dl.save({ filename: "frise-antanetibe.json", data });
      return toast("Voatahiry ny rakitra.");
    } catch (err) {
      if (err?.code === "declined") return;
      box.select();
      return toast("Tsy afaka alaina ny rakitra eto. Adikao ny soratra eto ambany.");
    }
  }
  if (d === "import") {
    const box = $("#adm-import");
    const r = importData(box.value);
    if (!r.ok) {
      box.setAttribute("aria-invalid", "true");
      $("#adm-import-e").textContent = r.reason === "quota" ? "Lehibe loatra ho an’ny navigateur." : "Tsy mety ny angona. Ampiasao rakitra nalaina avy eto.";
      return box.focus();
    }
    toast("Voaray ny angona.");
    return render();
  }
}

function onChange(e) {
  const t = e.target;
  if (t.dataset.do === "pick-tl") {
    S.tl = t.value;
    S.form = null;
    return render("#f-tl");
  }
  if (t.dataset.do === "pick-images") return addFiles(t.files, true).then(() => (t.value = ""));
  if (t.dataset.do === "pick-photo") return addFiles(t.files, false).then(() => (t.value = ""));
  if (t.dataset.do === "pick-json") {
    const f = t.files[0];
    if (f) f.text().then((x) => ($("#adm-import").value = x));
    return;
  }
}

function onInput(e) {
  const t = e.target;
  if (t.dataset.cap !== undefined) D.images[Number(t.dataset.cap)].cap = t.value;
  else if (t.dataset.fk !== undefined) D.facts[Number(t.dataset.fk)][0] = t.value;
  else if (t.dataset.fv !== undefined) D.facts[Number(t.dataset.fv)][1] = t.value;
  else if (t.dataset.pcap !== undefined) D.photo.cap = t.value;
  else if (t.dataset.bk !== undefined) D.blocks[Number(t.closest("[data-b]").dataset.b)][t.dataset.bk] = t.value;
  else if (t.dataset.vt !== undefined) D.verses[Number(t.dataset.vt)].text = t.value;
  else if (t.dataset.vr !== undefined) D.verses[Number(t.dataset.vr)].ref = t.value;
  else if (t.id === "f-text" && t.dataset.max) countText(t);
  else if (t.id === "f-psearch") {
    const q = t.value.trim().toLowerCase();
    $$("#adm-people li").forEach((li) => (li.hidden = !!q && !li.dataset.name.includes(q)));
  }
}

function onSubmit(e) {
  e.preventDefault();
  const kind = e.target.dataset.form;
  if (kind === "entry") submitEntry(e.target);
  if (kind === "timeline") submitTimeline(e.target);
  if (kind === "person") submitPerson(e.target);
  if (kind === "pastor") submitPastor(e.target);
  if (kind === "sampana") submitSampana(e.target);
}

// flèches gauche/droite sur la barre d'onglets (comportement attendu d'un contrôle segmenté)
function onKey(e) {
  const b = e.target.closest?.("[data-tab]");
  if (!b || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  const all = $$("[data-tab]");
  const n = all[(all.indexOf(b) + (e.key === "ArrowRight" ? 1 : all.length - 1)) % all.length];
  S.tab = n.dataset.tab;
  S.form = null;
  render(`#tab-${S.tab}`);
}

/* ------------------------- page ------------------------- */
export function adminPage() {
  const html = `
  <div class="dwrap dwrap--admin">
    <a class="dback" href="#tantara">${I.back}Hiverina any amin’ny tranokala</a>
    <header class="dhead">
      <p class="when">Fitantanana</p>
      <h1 class="h1 dtitle" id="d-title" tabindex="-1">Fitantanana ny tantara</h1>
      <p class="olead">Ampio na ahitsio ny frise, ny olona, ny mpitandrina ary ny sampana, miaraka amin’ny famaritana sy ny sary. Ho hita ao amin’ny tranokala avy hatrany ny zavatra ampidirinao.</p>
      <span class="rule"></span>
    </header>
    <div id="adm" class="adm"><div id="adm-body"></div><p id="adm-toast" class="atoast" role="status" aria-live="polite"></p></div>
  </div>`;
  return {
    html,
    title: "Fitantanana · FJKM Antanetibe Fitiavana",
    photos: [],
    label: "",
    scene: "prayer",
    back: "#tantara",
    instant: true,
    onShow(detail) {
      root = $("#adm", detail);
      S.form = null;
      S.del = null;
      render();
      root.addEventListener("click", onClick);
      root.addEventListener("change", onChange);
      root.addEventListener("input", onInput);
      root.addEventListener("submit", onSubmit);
      root.addEventListener("keydown", onKey);
    },
  };
}
