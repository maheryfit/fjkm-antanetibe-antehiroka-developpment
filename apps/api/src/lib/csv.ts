/** Un tableur exécute une cellule qui commence ainsi : une apostrophe la désarme (injection de formules). */
const FORMULA = /^[=+\-@\t\r]/;

export function csvLine(values: readonly unknown[]): string {
  const cell = (value: unknown) => {
    const text = value == null ? '' : value instanceof Date ? value.toISOString() : String(value);
    return `"${(FORMULA.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
  };
  return `${values.map(cell).join(',')}\r\n`;
}

/** Marque d'ordre des octets : les tableurs lisent alors l'UTF-8. */
export const csvDocument = (head: readonly string[], rows: readonly (readonly unknown[])[]): string => `\uFEFF${[head, ...rows].map(csvLine).join('')}`;
