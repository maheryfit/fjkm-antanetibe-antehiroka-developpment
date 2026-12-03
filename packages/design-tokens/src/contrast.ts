import { tokens } from './tokens.js';

const values: Record<string, string> = tokens.base;
const reference = /^var\((--[\w-]+)\)$/;
const mix = /^color-mix\(in srgb, var\((--[\w-]+)\) (\d+)%, var\((--[\w-]+)\)\)$/;

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** Couleur hexadécimale finale d'un jeton (références et color-mix suivis). */
export function resolve(name: string): string {
  const value = values[name];
  if (value === undefined) throw new Error(`jeton inconnu : ${name}`);
  const direct = reference.exec(value);
  if (direct?.[1]) return resolve(direct[1]);
  const mixed = mix.exec(value);
  if (mixed?.[1] && mixed[2] && mixed[3]) {
    const share = Number(mixed[2]) / 100;
    const under = channels(resolve(mixed[3]));
    const blended = channels(resolve(mixed[1])).map((c, i) => Math.round(c * share + (under[i] ?? 0) * (1 - share)));
    return `#${blended.map((c) => c.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  }
  if (!/^#[0-9A-F]{6}$/i.test(value)) throw new Error(`jeton sans couleur : ${name}`);
  return value;
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fg: string, bg: string): number {
  const [light = 0, dark = 0] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/** Paires et seuils de DESIGN.md §2.3. */
const PAIRS: readonly (readonly [string, string, number])[] = [
  ['--color-text', '--color-background', 7],
  ['--color-text', '--color-surface', 7],
  ['--color-text-muted', '--color-background', 4.5],
  ['--color-on-action', '--color-action', 4.5],
  ['--color-success-text', '--color-success-bg', 4.5],
  ['--color-danger-text', '--color-danger-bg', 4.5],
  ['--color-warning-text', '--color-warning-bg', 4.5],
  ['--color-border-control', '--color-surface', 3],
  ['--color-border-control', '--color-background', 3],
  ['--color-focus-ring', '--color-surface', 3],
  ['--color-focus-ring', '--color-background', 3],
];

export interface ContrastFailure {
  pair: string;
  ratio: number;
  min: number;
}

export function checkContrast(): ContrastFailure[] {
  return PAIRS.map(([fg, bg, min]) => ({ pair: `${fg} / ${bg}`, ratio: contrastRatio(resolve(fg), resolve(bg)), min })).filter(
    (result) => result.ratio < result.min,
  );
}
