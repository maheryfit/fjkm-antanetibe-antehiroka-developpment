import { mountResource, data, save, rows } from "./resources.js";
import { MODS, ACTS, buildPerms } from "./modules.js";
import { esc, $, $$, h, toast, confirmDialog } from "./util.js";

export function mountAccess(root) {
  let tab = "users"; let roleId = "editor";
  root.innerHTML = `<header class="ph"><div><h1>Mpampiasa sy zo</h1><p class="ph__sub">Iza no afaka miditra ao amin’ny back office, ary inona no azony atao.</p></div></header>
    <div class="seg seg--tabs" role="tablist" aria-label="Fizarana"><button role="tab" type="button" data-t="users" aria-selected="true">Mpampiasa</button><button role="tab" type="button" data-t="roles" aria-selected="false">Andraikitra sy zo</button></div>
    <div id="ac-panel"></div>`;
  const panel = $("#ac-panel", root);
  const roles = () => data("roles");
  const usersOf = (id) => rows("mpampiasa").filter((u) => u.role === id).length;
  const drawRoles = () => {
    const R = roles().find((r) => r.id === roleId) || roles()[0]; roleId = R.id;
    const total = MODS.reduce((n, m) => n + m.acts.length, 0), on = MODS.reduce((n, m) => n + m.acts.filter((a) => R.perms[m.id]?.[a]).length, 0);
    panel.innerHTML = `<div class="roles">
      <aside class="card roles__list" aria-label="Lisitry ny andraikitra"><ul>${roles().map((r) => `<li><button type="button" class="role${r.id === R.id ? " is-on" : ""}" data-r="${r.id}" aria-pressed="${r.id === R.id}"><b>${esc(r.name)}</b><small>${usersOf(r.id)} mpampiasa${r.locked ? " · voaaro" : ""}</small></button></li>`).join("")}</ul><button type="button" class="btn btn--sm" id="r-new">Ampio andraikitra</button></aside>
      <section class="card roles__m">
        <header class="roles__h"><div>${R.locked ? `<h2>${esc(R.name)}</h2>` : `<label class="sr" for="r-name">Anaran’ny andraikitra</label><input id="r-name" class="roles__n" value="${esc(R.name)}" maxlength="40">`}<p class="muted">${esc(R.desc || "Andraikitra manokana.")}</p></div>
          <div class="roles__s"><b>${on}</b> / ${total} zo${R.locked ? "" : ` <button type="button" class="btn btn--sm btn--danger-o" id="r-del">Fafao</button>`}</div></header>
        ${R.locked ? `<p class="note" role="note"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.500 7V5a2.500 2.500 0 0 1 5 0v2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg><span>Ny administratera dia manana zo rehetra foana, tsy azo ovaina.</span></p>` : ""}
        <div class="tbl-wrap"><table class="tbl tbl--plain tbl--perm"><caption class="sr">Zo ho an’ny andraikitra ${esc(R.name)}</caption><thead><tr><th scope="col">Module</th>${ACTS.map((a) => `<th scope="col" class="c">${a[1]}</th>`).join("")}</tr></thead>
          <tbody>${MODS.map((m) => `<tr><th scope="row">${esc(m.label)}</th>${ACTS.map(([a, l]) => (m.acts.includes(a) ? `<td class="c"><input type="checkbox" data-m="${m.id}" data-a="${a}" ${R.perms[m.id]?.[a] ? "checked" : ""} ${R.locked ? "disabled" : ""} aria-label="${esc(R.name)} : ${esc(m.label)} — ${l}"></td>` : `<td class="c na" aria-label="Tsy ampiasaina"><span aria-hidden="true">—</span></td>`)).join("")}</tr>`).join("")}</tbody></table></div>
        <p class="foot">Hijery no ilaina mba hahafahana manao zavatra hafa. Raha esorina ny « Hijery », esorina koa ny zo hafa amin’io module io.</p>
      </section></div>`;
    $$(".role", panel).forEach((b) => b.addEventListener("click", () => { roleId = b.dataset.r; drawRoles(); $(`.role[data-r="${roleId}"]`, panel)?.focus(); }));
    $$("input[data-m]", panel).forEach((c) => c.addEventListener("change", () => {
      const p = R.perms[c.dataset.m]; const a = c.dataset.a; p[a] = c.checked;
      if (a === "view" && !c.checked) Object.keys(p).forEach((k) => (p[k] = false)); else if (a !== "view" && c.checked && "view" in p) p.view = true;
      save(); drawRoles(); $(`input[data-m="${c.dataset.m}"][data-a="${a}"]`, panel)?.focus();
    }));
    $("#r-name", panel)?.addEventListener("change", (e) => { const v = e.target.value.trim(); if (!v) { e.target.value = R.name; return toast("Tsy maintsy misy anarana"); } if (roles().some((r) => r.id !== R.id && r.name.toLowerCase() === v.toLowerCase())) { e.target.value = R.name; return toast("Efa misy io anarana io"); } R.name = v; save(); toast("Voatahiry"); drawRoles(); });
    $("#r-del", panel)?.addEventListener("click", async () => {
      if (usersOf(R.id)) return toast(`Misy mpampiasa ${usersOf(R.id)} mbola manana an’io andraikitra io. Ovay aloha ny andraikiny.`);
      if (!(await confirmDialog({ title: "Fafana ve ny andraikitra?", body: `<b>${esc(R.name)}</b> dia hofafana.`, ok: "Fafao", danger: true }))) return;
      const i = roles().indexOf(R); roles().splice(i, 1); save(); roleId = "editor"; drawRoles(); toast("Voafafa ny andraikitra");
    });
    $("#r-new", panel).addEventListener("click", newRole);
  };
  const newRole = () => {
    const d = h(`<dialog class="dlg"><form method="dialog" novalidate><h3>Andraikitra vaovao</h3>
      <div class="fld"><label for="nr-n">Anarana</label><input id="nr-n" type="text" maxlength="40" autocomplete="off"><small class="err" id="nr-e" role="alert" hidden></small></div>
      <div class="fld"><label for="nr-c">Hanomboka avy amin’ny</label><select id="nr-c">${roles().map((r) => `<option value="${r.id}"${r.id === "viewer" ? " selected" : ""}>${esc(r.name)}</option>`).join("")}</select></div>
      <div class="dlg__row"><button class="btn" value="no" formnovalidate>Foano</button><button class="btn btn--primary" value="yes" id="nr-ok">Ampio</button></div></form></dialog>`);
    document.body.appendChild(d);
    $("#nr-ok", d).addEventListener("click", (e) => {
      const v = $("#nr-n", d).value.trim(); const err = $("#nr-e", d);
      const msg = !v ? "Tsy maintsy fenoina." : roles().some((r) => r.name.toLowerCase() === v.toLowerCase()) ? "Efa misy io anarana io." : "";
      if (msg) { e.preventDefault(); err.textContent = msg; err.hidden = false; $("#nr-n", d).focus(); }
    });
    d.addEventListener("close", () => {
      if (d.returnValue === "yes") { const src = roles().find((r) => r.id === $("#nr-c", d).value); const id = "role-" + Date.now().toString(36); roles().push({ id, name: $("#nr-n", d).value.trim(), desc: `Mitovy amin’ny « ${src.name} » amin’ny voalohany.`, perms: structuredClone(src.perms) }); save(); roleId = id; drawRoles(); toast("Nampiana ny andraikitra"); }
      d.remove();
    });
    d.showModal(); $("#nr-n", d).focus();
  };
  const show = (t) => { tab = t; $$("[role=tab]", root).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.t === t))); panel.innerHTML = ""; if (t === "users") mountResource(panel, "mpampiasa", { compact: true }); else drawRoles(); };
  $$("[role=tab]", root).forEach((b) => b.addEventListener("click", () => show(b.dataset.t)));
  show("users");
}
