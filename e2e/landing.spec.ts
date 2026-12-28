import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { validEnv } from '../apps/api/tests/helpers/config.js';
import { LANDING_URL, TRANSLATED_NOTE } from './env';
import { adminApi } from './fixtures';

test.use({ baseURL: LANDING_URL, locale: 'de-DE' });

const TRANSLATED = '/olona/rakotomanga-i-1886-1964';
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`);
const robots = (page: Page) => page.locator('meta[name="robots"]');
const canonical = (page: Page) => page.locator('link[rel="canonical"]').getAttribute('href');
const hreflangs = (page: Page) =>
  page
    .locator('link[rel="alternate"][hreflang]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('hreflang')).sort());
const untranslated = async (page: Page) => {
  await page.goto('/mg/olona');
  const hrefs = await page
    .locator('main a[href^="/mg/olona/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  return (hrefs.find((href) => !href.endsWith(TRANSLATED)) ?? '').replace(/^\/mg/, '');
};
const main = (page: Page) => page.getByRole('main');

test('E15 : toutes les rubriques se parcourent, sans aucun script d’analyse', async ({ page }) => {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/mg');
  // Le nom d'abord, puis le complément local lu par les moteurs de recherche (Antehiroka).
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^FJKM Antanetibe Fitiavana — .*Antehiroka/);
  const menu = page.getByRole('navigation', { name: 'Fitetezana' });
  for (const name of ['Fiainana', 'Tantara']) {
    await menu.getByRole('link', { name, exact: true }).click();
    await expect(main(page).getByRole('listitem').first()).toBeVisible();
    await main(page).getByRole('link', { name: 'Hijery ny antsipiriany' }).first().click();
    await expect(main(page).getByRole('heading', { level: 1 })).toBeVisible();
  }
  await menu.getByRole('link', { name: 'Olona' }).click();
  await main(page).getByRole('link', { name: 'RAKOTOMANGA I', exact: true }).click();
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('RAKOTOMANGA I');
  await menu.getByRole('link', { name: 'Mpitandrina' }).click();
  await expect(main(page).getByText('Ankehitriny')).toHaveCount(1);
  await menu.getByRole('link', { name: 'Sampana' }).click();
  await main(page).getByRole('link', { name: 'Sekoly Alahady' }).click();
  await expect(main(page).locator('img').first()).toBeVisible();
  await menu.getByRole('link', { name: 'Jobily' }).click();
  await expect(main(page).getByRole('heading', { level: 2 })).toHaveCount(7);
  await menu.getByRole('link', { name: 'Toerana' }).click();
  await expect(main(page).getByRole('link', { name: 'Làlana mankany' })).toHaveAttribute(
    'href',
    /destination=-18\.834934,47\.467408/,
  );
  // En malgache, la carte OpenStreetMap libre est intégrée (chargée à l'approche de l'écran) ; aucun autre tiers n'est appelé.
  await expect(page.locator('iframe')).toHaveCount(1);
  await expect(page.locator('iframe')).toHaveAttribute(
    'src',
    /^https:[/][/]www[.]openstreetmap[.]org[/]export[/]embed[.]html/,
  );
  await expect(page.locator('iframe')).toHaveAttribute('loading', 'lazy');
  await expect(page.locator('script[src*="googletagmanager"], script[src*="google-analytics"]')).toHaveCount(0);
  expect(failures).toEqual([]);
});

test('E17 : la langue suit le navigateur puis le choix mémorisé, et changer de langue garde la page', async ({
  browser,
}) => {
  const french = await browser.newContext({ baseURL: LANDING_URL, locale: 'fr-FR' });
  const page = await french.newPage();
  await page.goto('/');
  await expect(page).toHaveURL(/\/fr$/);
  await page.goto('/fr/olona');
  const switcher = page.getByRole('navigation', { name: 'Langue' });
  await switcher.locator('summary').click();
  await expect(switcher.getByRole('link')).toHaveText(['MG Malagasy', 'FR Français', 'EN English']);
  // Précharger les liens des autres langues ne doit pas changer le choix mémorisé.
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  expect((await french.cookies()).find((cookie) => cookie.name === 'fjkm_locale')?.value).toBe('fr');
  await switcher.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/olona$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.waitForLoadState('networkidle');
  expect((await french.cookies()).find((cookie) => cookie.name === 'fjkm_locale')?.value).toBe('en');
  await page.goto('/');
  await expect(page).toHaveURL(/\/en$/);
  await french.close();

  const other = await browser.newContext({ baseURL: LANDING_URL, locale: 'de-DE' });
  const fresh = await other.newPage();
  await fresh.goto('/');
  await expect(fresh).toHaveURL(/\/mg$/);
  const unknown = await fresh.goto('/xx');
  expect(unknown?.status()).toBe(404);
  await other.close();
});

test('E18 : une fiche sans traduction s’affiche en malgache, signalée et non indexée ; la traduite non', async ({
  page,
  request,
}) => {
  await page.goto(`/fr${TRANSLATED}`);
  await expect(main(page).getByText(TRANSLATED_NOTE)).toBeVisible();
  await expect(main(page).getByRole('status')).toHaveCount(0);
  await expect(robots(page)).toHaveCount(0);
  expect(await canonical(page)).toBe(`${LANDING_URL}/fr${TRANSLATED}`);
  expect(await hreflangs(page)).toEqual(['fr', 'mg', 'x-default']);

  const other = await untranslated(page);
  await page.goto(`/fr${other}`);
  await expect(main(page).getByRole('status')).toContainText('n’est pas encore disponible en français');
  await expect(robots(page)).toHaveAttribute('content', /noindex/);
  expect(await canonical(page)).toBe(`${LANDING_URL}/mg${other}`);
  // Noindex : aucun hreflang (sinon la canonique vers /mg pointerait vers une autre langue de la même liste).
  expect(await hreflangs(page)).toEqual([]);

  const sitemap = await (await request.get(`${LANDING_URL}/sitemap.xml`)).text();
  expect(sitemap).toContain(`<loc>${LANDING_URL}/fr${TRANSLATED}</loc>`);
  expect(sitemap).not.toContain(`<loc>${LANDING_URL}/fr${other}</loc>`);
  expect(sitemap).not.toContain(`<loc>${LANDING_URL}/en${TRANSLATED}</loc>`);
});

test('une publication apparaît sur la landing en moins de 60 s, la dépublication la retire', async ({ page }) => {
  test.setTimeout(150_000);
  const api = await adminApi();
  const group = ((await (await api.send('GET', '/groups')).json()).data as { id: string }[])[0]?.id;
  const name = `Olona ${Math.random().toString(36).slice(2, 8)}`;
  const created = await api.send('POST', '/persons', { name, groupId: group });
  const id = (await created.json()).data.id as string;
  const shows = async () => {
    await page.goto('/mg/olona');
    return page.getByRole('link', { name, exact: true }).count();
  };
  // La page est en cache avant la publication.
  expect(await shows()).toBe(0);
  expect((await api.send('POST', `/persons/${id}/publish`)).status()).toBe(200);
  await expect.poll(shows, { timeout: 60_000 }).toBe(1);
  expect((await api.send('POST', `/persons/${id}/unpublish`)).status()).toBe(200);
  await expect.poll(shows, { timeout: 60_000 }).toBe(0);
  await api.close();
});

test('accessibilité de l’accueil et d’une fiche dans chaque langue publique', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const locale of ['mg', 'fr', 'en']) {
    for (const path of [`/${locale}`, `/${locale}${TRANSLATED}`]) {
      await page.goto(path);
      expect(await serious(page), path).toEqual([]);
    }
  }
});

test('@mobile aucune page ne déborde horizontalement', async ({ page }) => {
  for (const path of ['/mg', '/fr/olona', '/mg/fiangonana', '/mg/sampana/sa', '/mg/jobily', '/mg/toerana']) {
    await page.goto(path);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      path,
    ).toBeLessThanOrEqual(0);
  }
});

test('le secret de revalidation n’est dans aucun fichier envoyé au navigateur', () => {
  const folder = fileURLToPath(new URL('../apps/web/.next/static', import.meta.url));
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) =>
      statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : [join(dir, name)],
    );
  const secret = validEnv.REVALIDATE_SECRET ?? '';
  expect(secret).not.toBe('');
  expect(files(folder).filter((file) => readFileSync(file, 'utf8').includes(secret))).toEqual([]);
});

test('les écrans de chargement s’ouvrent au clic puis laissent la page', async ({ page }) => {
  test.setTimeout(90_000);
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  const screen = page.getByRole('status').filter({ hasText: '…' });
  const menu = () => page.getByRole('navigation', { name: 'Fitetezana' });

  await page.goto('/mg/sampana');
  await main(page).getByRole('link', { name: 'Sekoly Alahady' }).click();
  await expect(screen).toContainText('Eo am-panorenana ny tantaran’ny SA…');
  await expect(screen).toHaveCount(0, { timeout: 20_000 });
  await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Sekoly Alahady');

  await menu().getByRole('link', { name: 'Jobily' }).click();
  await expect(screen).toContainText('jobily');
  await expect(screen).toHaveCount(0, { timeout: 20_000 });

  await menu().getByRole('link', { name: 'Olona' }).click();
  await expect(screen).toContainText('Mivavaka');
  await page.keyboard.press('Escape');
  await expect(screen).toHaveCount(0);
  expect(failures).toEqual([]);
});

test('la politique de contenu à nonce ne bloque rien de ce que le site utilise', async ({ page }) => {
  test.setTimeout(90_000);
  const violations: string[] = [];
  await page.exposeFunction('reportViolation', (text: string) => violations.push(text));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      void (window as unknown as { reportViolation: (text: string) => void }).reportViolation(
        `${event.violatedDirective} ${event.blockedURI}`,
      );
    });
  });
  const first = await page.goto('/mg');
  const policy = first?.headers()['content-security-policy'] ?? '';
  expect(policy).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+'/);
  const second = (await page.goto('/mg'))?.headers()['content-security-policy'];
  expect(second).not.toBe(policy);

  // Le script a bien démarré : le sélecteur et les liens sont vivants (hydratation).
  await page.goto('/mg/sampana/sa');
  await expect(main(page).locator('img').first()).toBeVisible();
  const photo = main(page).locator('img').first();
  // Les photos se chargent à l'approche de l'écran : on la fait venir, puis on attend que la politique l'ait laissée passer.
  await photo.scrollIntoViewIfNeeded();
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0))
    .toBe(true);
  await page.goto('/mg/toerana');
  // La carte est déjà dans la page : on l'amène à l'écran et la politique de contenu doit la laisser passer.
  await expect(page.locator('iframe')).toHaveCount(1);
  await page.locator('iframe').scrollIntoViewIfNeeded();
  expect(violations).toEqual([]);
});
