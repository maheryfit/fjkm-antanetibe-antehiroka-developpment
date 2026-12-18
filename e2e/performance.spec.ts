import { expect, test } from '@playwright/test';
import { LANDING_URL } from './env';

/**
 * LP-16 : JavaScript initial de la landing ≤ 200 kB gzip, hors scènes 3D et animations (PRD §7). « Initial » = ce qui est
 * chargé avant l'événement `load` : three.js et gsap attendent ensuite l'inactivité du navigateur (voir motion/idle.ts).
 */
test.skip(({ browserName }) => browserName !== 'chromium', 'mesure de ressources : Chromium seulement');

const JS_BUDGET_KB = 200;
const BYTES_PER_KB = 1024;
/** Le cœur de React pèse ≈ 70 kB gzip ; three.js ≈ 148 kB : au-dessus de ce seuil, c'est la 3D. */
const HEAVY_SCRIPT_KB = 100;
const PAGES = ['/mg', '/mg/olona/rakotomanga-i-1886-1964'];

test.use({ baseURL: LANDING_URL });

for (const path of PAGES) {
  test(`${path} : JavaScript chargé avant « load » ≤ ${JS_BUDGET_KB} kB`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'load' });
    const measured = await page.evaluate(() => {
      const loadEnd = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).loadEventEnd;
      const scripts = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((entry) => /\.js(\?|$)/.test(entry.name));
      const before = scripts.filter((entry) => entry.responseEnd <= loadEnd);
      return { bytes: before.reduce((sum, entry) => sum + entry.encodedBodySize, 0), count: before.length };
    });
    expect(measured.count, 'des scripts doivent être chargés').toBeGreaterThan(0);
    expect(measured.bytes / BYTES_PER_KB).toBeLessThanOrEqual(JS_BUDGET_KB);
  });

  test(`${path} : aucun gros script (three.js) avant « load »`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'load' });
    const early = await page.evaluate((limit) => {
      const loadEnd = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).loadEventEnd;
      return (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
        .filter((entry) => /\.js(\?|$)/.test(entry.name) && entry.encodedBodySize > limit && entry.responseEnd <= loadEnd)
        .map((entry) => entry.name);
    }, HEAVY_SCRIPT_KB * BYTES_PER_KB);
    expect(early, 'les gros scripts arrivent après « load »').toEqual([]);
  });
}
