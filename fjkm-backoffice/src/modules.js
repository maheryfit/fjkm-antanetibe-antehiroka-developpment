// Modules du back office et droits possibles (utilisé par la matrice des droits).
export const ACTS = [["view", "Hijery"], ["create", "Hamorona"], ["edit", "Hanova"], ["delete", "Hamafa"], ["publish", "Hamoaka"]];
const ALL = ACTS.map((a) => a[0]);
export const MODS = [
  { id: "dashboard", label: "Tabilao fanaraha-maso", acts: ["view"] },
  { id: "olona", label: "Olona", acts: ALL },
  { id: "mpitandrina", label: "Mpitandrina", acts: ALL },
  { id: "fiainana", label: "Ny fiainan’ny tanàna sy ny fiangonana", acts: ALL },
  { id: "fiangonana", label: "Ny fiangonana (fanorenana)", acts: ALL },
  { id: "sampana", label: "Sampana", acts: ALL },
  { id: "jobily", label: "Jobily", acts: ALL },
  { id: "logs", label: "Logs", acts: ["view"] },
  { id: "mpampiasa", label: "Mpampiasa sy zo", acts: ["view", "create", "edit", "delete"] },
  { id: "monitor", label: "Fanaraha-maso ny tranonkala", acts: ["view", "edit"] },
  { id: "toerana", label: "Toerana (Google Maps)", acts: ["view", "edit", "publish"] },
];
const CONTENT = ["olona", "mpitandrina", "fiainana", "fiangonana", "sampana", "jobily"];
export function buildPerms(rule) { const p = {}; for (const m of MODS) { p[m.id] = {}; for (const a of m.acts) p[m.id][a] = !!rule(m.id, a); } return p; }
export const DEFAULT_ROLES = [
  { id: "admin", name: "Administratera", locked: true, desc: "Zo rehetra, ao anatin’izany ny mpampiasa sy ny toerana.", perms: buildPerms(() => true) },
  { id: "editor", name: "Mpanova", desc: "Mamorona, manova ary mamoaka votoatiny. Tsy afaka mamafa.", perms: buildPerms((m, a) => (m === "dashboard" || m === "monitor" || m === "toerana" ? a === "view" || (m === "toerana" && a === "edit") : CONTENT.includes(m) ? a !== "delete" : false)) },
  { id: "viewer", name: "Mpamaky", desc: "Mijery fotsiny ny votoatiny sy ny tabilao.", perms: buildPerms((m, a) => a === "view" && m !== "mpampiasa" && m !== "logs") },
];
