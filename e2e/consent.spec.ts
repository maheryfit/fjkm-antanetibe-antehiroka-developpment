import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { GA4_MEASUREMENT_ID, LANDING_URL } from './env';
import { fr } from './fixtures';

test.use({ baseURL: LANDING_URL, locale: 'fr-FR' });
const c = fr.landing.consent;
const GOOGLE = /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/;

/** Page avec trace des requêtes vers Google (rien ne sort vers le vrai Google : les réponses sont simulées) et des violations de CSP. */
async function watched(page: Page) {
  const requests: string[] = [];
  const violations: string[] = [];
  page.on('request', (request) => {
    if (GOOGLE.test(request.url())) requests.push(request.url());
  });
  await page.route(GOOGLE, (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.route(/google\.com\/maps|openstreetmap\.org/, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p></p>' }),
  );
  await page.exposeFunction('reportViolation', (text: string) => violations.push(text));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      void (window as unknown as { reportViolation: (text: string) => void }).reportViolation(
        `${event.violatedDirective} ${event.blockedURI}`,
      );
    });
  });
  return { requests, violations };
}
const layer = (page: Page) =>
  page.evaluate(() => {
    const queue = (window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer;
    return queue ? queue.map((entry) => Array.from(entry)) : null;
  });
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`);

test('aucune requête vers Google avant l’accord ; après, page vue et clic mesurés ; le retrait coupe tout', async ({
  page,
  browserName,
}) => {
  test.setTimeout(90_000);
  const seen = await watched(page);
  // Comme les autres parcours d'accessibilité : sans animation, la scène 3D de l'accueil ne fait pas planter Firefox pendant l'analyse.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/fr');
  const banner = page.getByRole('dialog', { name: c.title });
  await expect(banner).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(seen.requests).toEqual([]);
  expect(await layer(page)).toBeNull();

  // Accessibilité du bandeau. Firefox (content process) plante pendant l'analyse axe de cette page : analyse faite sur Chromium et WebKit.
  if (browserName !== 'firefox') expect(await serious(page)).toEqual([]);

  // Le bandeau ne bloque rien : on navigue par le menu sans répondre.
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Lieux' }).click();
  await expect(page).toHaveURL(/\/fr\/toerana$/);
  expect(seen.requests).toEqual([]);

  await banner.getByRole('button', { name: c.accept }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.locator('script[src*="googletagmanager.com/gtag/js"]')).toHaveCount(1);
  expect(seen.requests.some((url) => url.includes(`gtag/js?id=${GA4_MEASUREMENT_ID}`))).toBe(true);
  expect((await layer(page))?.some((entry) => entry[0] === 'event' && entry[1] === 'page_view')).toBe(true);

  // Le clic sur « Itinéraire » est mesuré ; la navigation du lien est annulée pour ne pas ouvrir le vrai Google Maps.
  await page.evaluate(() =>
    document.querySelector('a[data-track="directions"]')?.addEventListener('click', (event) => event.preventDefault()),
  );
  await page.getByRole('link', { name: 'Itinéraire' }).click();
  await expect.poll(async () => (await layer(page))?.some((entry) => entry[1] === 'button_click')).toBe(true);
  expect(seen.violations).toEqual([]);

  // Le choix survit au rechargement : plus de bandeau, la mesure reprend.
  await page.reload();
  await expect(page.getByRole('dialog', { name: c.title })).toHaveCount(0);
  await expect(page.locator('script[src*="googletagmanager.com/gtag/js"]')).toHaveCount(1);

  // Retrait de l'accord : script retiré, file vidée, bandeau de retour.
  await page.getByRole('button', { name: c.manage }).click();
  await expect(page.locator('script[src*="googletagmanager.com/gtag/js"]')).toHaveCount(0);
  expect(await layer(page)).toBeNull();
  await expect(page.getByRole('dialog', { name: c.title })).toBeVisible();
});

test('refuser ne laisse aucune trace de mesure sur plusieurs pages', async ({ page }) => {
  const seen = await watched(page);
  await page.goto('/fr');
  await page.getByRole('dialog', { name: c.title }).getByRole('button', { name: c.refuse }).click();
  for (const path of ['/fr/olona', '/fr/jobily', '/fr']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(seen.requests).toEqual([]);
  expect(await layer(page)).toBeNull();
  await expect(page.locator('script[src*="googletagmanager.com"]')).toHaveCount(0);
  expect((await page.context().cookies()).find((cookie) => cookie.name === 'fjkm_consent')?.value).toBe('denied');
});
