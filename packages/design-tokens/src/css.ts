import type { Tokens } from './tokens.js';

const declarations = (values: Record<string, string>, indent: string) =>
  Object.entries(values)
    .map(([name, value]) => `${indent}${name}: ${value};`)
    .join('\n');

export function toCss(source: Tokens): string {
  return [
    '/* Fichier généré par @fjkm/design-tokens : ne pas modifier. */',
    ':root {',
    declarations(source.base, '  '),
    '}',
    '@media (prefers-reduced-motion: reduce) {',
    '  :root {',
    declarations(source.reducedMotion, '    '),
    '  }',
    '}',
    '',
  ].join('\n');
}
