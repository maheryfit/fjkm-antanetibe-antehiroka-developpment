import { writeFileSync } from 'node:fs';
import { checkContrast } from './contrast.js';
import { toCss } from './css.js';
import { tokens } from './tokens.js';

writeFileSync(new URL('./tokens.css', import.meta.url), toCss(tokens));

for (const failure of checkContrast()) {
  console.error(`Contraste insuffisant : ${failure.pair} = ${failure.ratio.toFixed(2)} (min ${failure.min})`);
  process.exitCode = 1;
}
