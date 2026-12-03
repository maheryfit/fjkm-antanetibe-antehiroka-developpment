import { IntlMessageFormat } from 'intl-messageformat';

type Tree = { [key: string]: string | Tree };

/** { 'espace.groupe.cle': message } */
export function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === 'string' ? [[`${prefix}${key}`, value]] : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  );
}

interface Node {
  type: number;
  value?: unknown;
  options?: Record<string, { value: Node[] }>;
  children?: Node[];
}
const LITERAL = 0;
const POUND = 7;

function variables(nodes: Node[]): string[] {
  return nodes.flatMap((node) => [
    ...(node.type !== LITERAL && node.type !== POUND && typeof node.value === 'string' ? [node.value] : []),
    ...Object.values(node.options ?? {}).flatMap((option) => variables(option.value)),
    ...variables(node.children ?? []),
  ]);
}

/** Parité des clés, syntaxe ICU et variables identiques entre les langues. */
export function checkMessages(catalog: Record<string, Tree>): string[] {
  const flat = Object.entries(catalog).map(([locale, tree]) => [locale, flatten(tree)] as const);
  const keys = [...new Set(flat.flatMap(([, messages]) => Object.keys(messages)))];
  const problems: string[] = [];
  for (const key of keys) {
    let reference: string | undefined;
    for (const [locale, messages] of flat) {
      const message = messages[key];
      if (message === undefined) {
        problems.push(`${locale}: clé absente ${key}`);
        continue;
      }
      try {
        const ast = new IntlMessageFormat(message, locale).getAst() as unknown as Node[];
        const found = [...new Set(variables(ast))].sort().join(', ');
        reference ??= found;
        if (found !== reference) problems.push(`${locale}: variables différentes ${key} (${found} / ${reference})`);
      } catch (error) {
        problems.push(`${locale}: ICU invalide ${key} (${(error as Error).message})`);
      }
    }
  }
  return problems;
}

// ponytail: recherche textuelle du dernier segment de la clé ; passer à une extraction par l'AST si une clé morte échappe.
export function findUnusedKeys(keys: string[], sources: string): string[] {
  return keys.filter((key) => {
    const leaf = key.slice(key.lastIndexOf('.') + 1);
    return !new RegExp(`['".]${leaf}(?![A-Za-z0-9_])`).test(sources);
  });
}
