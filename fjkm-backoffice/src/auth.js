// Authentification du back office — PROTOTYPE.
// Les comptes viennent de la page « Mpampiasa sy zo » (localStorage) et tous partagent le mot de passe démo ci-dessous.
// En production : vérification côté serveur (mot de passe haché, cookie HttpOnly, 2FA, limitation de débit).
import { data, persist, setCurrentUser } from "./resources.js";
import { recordConn } from "./api.js";
import { h, $, esc, toast } from "./util.js";

export const DEMO_PASSWORD = "Fitiavana2026";
const SKEY = "fjkm.bo.session", LKEY = "fjkm.bo.lock";
const MAX_TRIES = 5, LOCK_S = 30, REMEMBER_DAYS = 30, EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const roleName = (id) => data("roles").find((r) => r.id === id)?.name || id;

// ---------- session ----------
function readStore(st) { try { return JSON.parse(st.getItem(SKEY) || "null"); } catch { return null; } }
export function getSession() {
  let s = readStore(sessionStorage), where = sessionStorage;
  if (!s) { s = readStore(localStorage); where = localStorage; }
  if (!s) return null;
  if (s.remember && Date.now() - s.at > REMEMBER_DAYS * 86400000) { try { where.removeItem(SKEY); } catch { /* ignore */ } return null; }
  const u = data("mpampiasa").find((x) => x.email === s.email);
  if (!u || u.status !== "published") { endSession(); return null; } // compte supprimé ou désactivé → session coupée
  return { ...s, name: u.name, role: u.role, roleName: roleName(u.role) };
}
function startSession(u, remember) {
  const s = { email: u.email, remember, at: Date.now() };
  try { sessionStorage.removeItem(SKEY); localStorage.removeItem(SKEY); (remember ? localStorage : sessionStorage).setItem(SKEY, JSON.stringify(s)); } catch { /* storage bloqué : la session ne vivra que dans cette page */ memory = s; }
  u.lastLogin = new Date().toISOString().slice(0, 19); persist();
  return { ...s, name: u.name, role: u.role, roleName: roleName(u.role) };
}
let memory = null;
function endSession() { memory = null; try { sessionStorage.removeItem(SKEY); localStorage.removeItem(SKEY); } catch { /* ignore */ } }
export function logout(session) {
  if (session) recordConn({ email: session.email, name: session.name, event: "logout" });
  endSession();
}

// ---------- verrouillage anti-force-brute ----------
const locks = () => { try { return JSON.parse(sessionStorage.getItem(LKEY) || "{}"); } catch { return {}; } };
const saveLocks = (o) => { try { sessionStorage.setItem(LKEY, JSON.stringify(o)); } catch { /* ignore */ } };
const lockLeft = (email) => Math.max(0, Math.ceil(((locks()[email]?.until || 0) - Date.now()) / 1000));
function fail(email) {
  const o = locks(); const e = (o[email] ||= { n: 0, until: 0 });
  if (e.until && e.until < Date.now()) e.n = 0;
  e.n++; if (e.n >= MAX_TRIES) { e.until = Date.now() + LOCK_S * 1000; e.n = 0; }
  saveLocks(o);
}
const clearLock = (email) => { const o = locks(); delete o[email]; saveLocks(o); };

// ---------- vérification (remplace l'appel serveur) ----------
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function check(email, password) {
  await delay(550);
  const u = data("mpampiasa").find((x) => x.email.toLowerCase() === email);
  if (!u || password !== DEMO_PASSWORD) return { ok: false, code: "bad" };
  if (u.status !== "published") return { ok: false, code: "off", user: u };
  return { ok: true, user: u };
}

// ---------- vue ----------
const EYE = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 10S4.5 4.500 10 4.500 18.500 10 18.500 10 15.500 15.500 10 15.500 1.500 10 1.500 10z"/><circle cx="10" cy="10" r="2.500"/></svg>`;
const EYE_OFF = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l14 14M8.200 4.800A8 8 0 0 1 10 4.500c5.500 0 8.500 5.500 8.500 5.500a14 14 0 0 1-2.600 3.200M5.600 6.400A14 14 0 0 0 1.500 10S4.500 15.500 10 15.500a8 8 0 0 0 3.300-.7"/><path d="M8.300 8.300a2.500 2.500 0 0 0 3.400 3.400"/></svg>`;
const ART = `<svg class="lg__svg" viewBox="0 0 440 330" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M0 292c60-26 110-30 170-14s120 12 270-26" opacity=".35"/><path d="M0 312h440" opacity=".5"/>
  <path d="M220 28v46M200 44h40"/><path d="M168 300V150l52-46 52 46v150"/><path d="M120 300V196l48-26M320 300V196l-48-26"/><path d="M60 300h320"/>
  <path d="M198 300v-58a22 22 0 0 1 44 0v58" class="lg__door"/><circle cx="220" cy="152" r="14"/><path d="M220 140v24M208 152h24" opacity=".6"/>
  <path d="M132 232v28M148 232v28M292 232v28M308 232v28" opacity=".6"/>
</svg>`;
const LOGO = `<svg width="40" height="40" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="9" fill="#6B4A2F"/><path d="M17 6v6M14 9h6M9 27V17l8-5 8 5v10z" fill="none" stroke="#FAF7F0" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M14.500 27v-6h5v6" fill="#2F6B5E"/></svg>`;

export function mountLogin(root, { onSuccess, notice = "" }) {
  document.title = "Hiditra · FJKM Antanetibe back office";
  const users = data("mpampiasa");
  const demo = [["admin", "Administratera"], ["editor", "Mpanova"], ["viewer", "Mpijery"]].map(([r, l]) => [l, users.find((u) => u.role === r && u.status === "published")]).filter(([, u]) => u);
  const off = users.find((u) => u.status !== "published"); if (off) demo.push(["Kaonty najanona", off]);
  root.innerHTML = `
    <div class="lg">
      <aside class="lg__art"><div class="lg__artin">${ART}<div class="lg__txt"><p class="lg__k">Back office</p><p class="lg__d">Ny votoatiny, ny mpampiasa ary ny tranonkala, eo am-pelatanana.</p></div></div></aside>
      <main class="lg__main" id="main" tabindex="-1">
        <form class="lg__card" id="lg-f" novalidate aria-labelledby="lg-h">
          <div class="lg__brand">${LOGO}<div><b>FJKM Antanetibe</b><span>Fitiavana · Antehiroka</span></div></div>
          <h1 id="lg-h">Hiditra</h1>
          <p class="lg__sub">Ampidiro ny adiresy mailaka sy ny teny miafina ao amin’ny kaontinao.</p>
          <p class="lg__notice" id="lg-n" role="status" ${notice ? "" : "hidden"}>${esc(notice)}</p>
          <div class="lg__alert" id="lg-a" role="alert" hidden></div>
          <div class="fld lg__fld" data-f="email"><label for="lg-e">Adiresy mailaka</label><input id="lg-e" name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" required aria-describedby="lg-e-err"><span class="err" id="lg-e-err" hidden></span></div>
          <div class="fld lg__fld" data-f="password"><label for="lg-p">Teny miafina</label>
            <div class="pw"><input id="lg-p" name="password" type="password" autocomplete="current-password" required aria-describedby="lg-p-err lg-caps"><button type="button" class="pw__t" id="lg-t" aria-pressed="false" aria-label="Asehoy ny teny miafina">${EYE}</button></div>
            <span class="help lg__caps" id="lg-caps" hidden>Miasa ny Caps Lock.</span><span class="err" id="lg-p-err" hidden></span></div>
          <div class="lg__row"><label class="chk"><input type="checkbox" id="lg-r" name="remember"><span>Tsarovy ahy (${REMEMBER_DAYS} andro)</span></label><button type="button" class="lnk" id="lg-forgot">Hadino ny teny miafina?</button></div>
          <button class="btn btn--primary lg__go" id="lg-go" type="submit"><span class="lg__spin" aria-hidden="true"></span><span id="lg-go-t">Hiditra</span></button>
          <details class="lg__demo"><summary>Kaonty fanandramana <em>prototype</em></summary>
            <p class="help">Misafidiha kaonty hamenoana ny mailaka sy ny teny miafina (<code>${esc(DEMO_PASSWORD)}</code>). Ho soloina fanamarinana ao amin’ny serivisy rehefa tena mandeha ny rafitra.</p>
            <ul>${demo.map(([l, u]) => `<li><button type="button" class="lg__pick" data-e="${esc(u.email)}"><b>${esc(l)}</b><span>${esc(u.email)}</span></button></li>`).join("")}</ul></details>
        </form>
        <p class="lg__foot">© 2026 FJKM Antanetibe Fitiavana · Antehiroka, Antananarivo</p>
      </main>
    </div>`;
  const f = $("#lg-f", root), em = $("#lg-e", root), pw = $("#lg-p", root), go = $("#lg-go", root), goT = $("#lg-go-t", root), alertEl = $("#lg-a", root), noteEl = $("#lg-n", root);
  let busy = false, timer = 0;
  const setErr = (k, msg) => { const fld = $(`[data-f=${k}]`, root), e = $(`#lg-${k === "email" ? "e" : "p"}-err`, root); fld.classList.toggle("is-bad", !!msg); e.hidden = !msg; e.textContent = msg || ""; (k === "email" ? em : pw).setAttribute("aria-invalid", msg ? "true" : "false"); };
  const setAlert = (msg) => { alertEl.hidden = !msg; alertEl.textContent = msg || ""; if (msg) noteEl.hidden = true; };
  const setBusy = (b) => { busy = b; f.classList.toggle("is-busy", b); go.disabled = b || !!timer; goT.textContent = b ? "Miditra…" : "Hiditra"; };
  const tickLock = (email) => { // compte à rebours du verrouillage
    clearInterval(timer); timer = 0;
    const left = lockLeft(email); if (!left) { go.disabled = busy; goT.textContent = "Hiditra"; return; }
    const draw = () => { const s = lockLeft(email); if (!s) { clearInterval(timer); timer = 0; go.disabled = false; goT.textContent = "Hiditra"; setAlert(""); return; } go.disabled = true; goT.textContent = `Andraso ${s} s`; setAlert(`Be loatra ny fanandramana diso. Andramo indray afaka ${s} segondra.`); };
    timer = setInterval(() => { if (!root.isConnected) return clearInterval(timer); draw(); }, 1000); draw();
  };
  const clearOnInput = (k) => () => { setErr(k, ""); if (!timer) setAlert(""); };
  em.addEventListener("input", clearOnInput("email")); pw.addEventListener("input", clearOnInput("password"));
  const caps = (e) => { $("#lg-caps", root).hidden = !(e.getModifierState && e.getModifierState("CapsLock")); };
  pw.addEventListener("keyup", caps); pw.addEventListener("keydown", caps); pw.addEventListener("blur", () => ($("#lg-caps", root).hidden = true));
  $("#lg-t", root).addEventListener("click", (e) => { const show = pw.type === "password"; pw.type = show ? "text" : "password"; e.currentTarget.setAttribute("aria-pressed", String(show)); e.currentTarget.setAttribute("aria-label", show ? "Afeno ny teny miafina" : "Asehoy ny teny miafina"); e.currentTarget.innerHTML = show ? EYE_OFF : EYE; pw.focus(); });
  root.querySelectorAll(".lg__pick").forEach((b) => b.addEventListener("click", () => { em.value = b.dataset.e; pw.value = DEMO_PASSWORD; setErr("email", ""); setErr("password", ""); setAlert(""); tickLock(b.dataset.e.toLowerCase()); go.focus(); }));
  em.addEventListener("blur", () => { const v = em.value.trim().toLowerCase(); if (v && EMAIL_RE.test(v)) tickLock(v); });

  f.addEventListener("submit", async (e) => {
    e.preventDefault(); if (busy || timer) return;
    const email = em.value.trim().toLowerCase(), password = pw.value; setAlert("");
    const bad = [];
    if (!email) { setErr("email", "Ampidiro ny adiresy mailaka."); bad.push(em); } else if (!EMAIL_RE.test(email)) { setErr("email", "Tsy mety ny endrika mailaka (ohatra : anarana@fjkm-antanetibe.mg)."); bad.push(em); } else setErr("email", "");
    if (!password) { setErr("password", "Ampidiro ny teny miafina."); bad.push(pw); } else setErr("password", "");
    if (bad.length) return bad[0].focus();
    if (lockLeft(email)) return tickLock(email);
    setBusy(true); const r = await check(email, password);
    if (!root.isConnected) return;
    if (r.ok) {
      clearLock(email); const s = startSession(r.user, $("#lg-r", root).checked);
      recordConn({ email: r.user.email, name: r.user.name, event: "login" }); setCurrentUser(r.user); setBusy(true); clearInterval(timer);
      return onSuccess(s);
    }
    setBusy(false);
    if (r.code === "off") { recordConn({ email, name: r.user.name, event: "failed", reason: "Kaonty najanona" }); setAlert("Najanona ity kaonty ity. Mifandraisa amin’ny administratera mba hamerenana azy."); pw.select(); return; }
    recordConn({ email, name: users.find((u) => u.email === email)?.name || email, event: "failed", reason: "Teny miafina diso" });
    fail(email); pw.value = ""; pw.focus();
    if (lockLeft(email)) return tickLock(email);
    const left = MAX_TRIES - (locks()[email]?.n || 0);
    setAlert(`Diso ny adiresy mailaka na ny teny miafina.${left <= 2 ? ` Mbola ${left} fanandramana alohan’ny hanidiana vetivety ny fidirana.` : ""}`);
  });

  $("#lg-forgot", root).addEventListener("click", () => {
    const d = h(`<dialog class="dlg" aria-labelledby="fg-h"><form method="dialog" novalidate><h3 id="fg-h">Hanavao ny teny miafina</h3><p>Ampidiro ny adiresy mailaka. Handefa rohy fanavaozana izahay raha misy kaonty mifandray aminy.</p>
      <div class="fld" style="margin:16px 0 0"><label for="fg-e">Adiresy mailaka</label><input id="fg-e" type="email" autocomplete="email" inputmode="email" required><span class="err" id="fg-err" hidden></span></div>
      <div class="dlg__row"><button class="btn" value="no" formnovalidate>Foano</button><button class="btn btn--primary" value="yes">Alefaso ny rohy</button></div></form></dialog>`);
    document.body.appendChild(d); const inp = $("#fg-e", d), err = $("#fg-err", d); inp.value = EMAIL_RE.test(em.value.trim()) ? em.value.trim() : "";
    d.addEventListener("close", () => d.remove());
    $("form", d).addEventListener("submit", (ev) => {
      if (ev.submitter?.value !== "yes") return;
      const v = inp.value.trim(); if (!EMAIL_RE.test(v)) { ev.preventDefault(); err.hidden = false; err.textContent = "Ampidiro mailaka mety."; inp.setAttribute("aria-invalid", "true"); inp.focus(); return; }
      toast("Raha misy ilay kaonty, voalefa ny rohy fanavaozana. Jereo ny boaty mailakao.");
    });
    d.showModal(); inp.focus();
  });
  const left0 = EMAIL_RE.test(em.value) ? lockLeft(em.value.toLowerCase()) : 0; if (left0) tickLock(em.value.toLowerCase());
  em.focus();
  return () => { clearInterval(timer); };
}
