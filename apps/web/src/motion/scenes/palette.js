// Couleurs des scènes : les mêmes jetons que le CSS (DESIGN.md §2), convertis pour Three.js.
import { tokens } from '@fjkm/design-tokens';

const color = (name) => Number.parseInt(tokens.base[name].slice(1), 16);

export const C = {
  brand: color('--palette-brown-600'),
  background: color('--palette-sand-50'),
  accent: color('--palette-teal-600'),
  ink: color('--palette-ink-900'),
  stone: color('--palette-sand-100'),
  inkMuted: color('--palette-ink-600'),
  line: color('--palette-sand-300'),
};
