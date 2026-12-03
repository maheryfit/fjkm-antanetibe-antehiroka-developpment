// identifiants stables (lisibles dans l'URL et dans les données)
export const slug = (s) =>
  String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** donne un id stable à chaque personne : nom + date, suffixé si doublon */
export function assignPersonIds(list) {
  const used = new Set();
  for (const p of list) {
    const base = slug(`${p.name}-${p.when || ""}`) || "olona";
    let id = base;
    let n = 2;
    while (used.has(id)) id = `${base}-${n++}`;
    used.add(id);
    p.id = id;
  }
  return list;
}

/** identifiant unique pour une création faite depuis l'interface */
export const uid = (prefix) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
