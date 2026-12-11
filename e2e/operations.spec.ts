import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { LANDING_URL, SEEDED_ERROR } from './env';
import { admin, adminApi, button, field, fillLogin, heading, newPage, openMenu, signIn, t } from './fixtures';

const m = t.monitor;
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`);
const panel = (page: Page, title: string) =>
  page.getByRole('heading', { level: 2, name: title, exact: true }).locator('xpath=ancestor::section[1]');
async function open(page: Page, name: string) {
  await openMenu(page);
  await page.getByRole('link', { name }).click();
  await expect(heading(page, name)).toBeVisible();
}

test('E12 : supervision, périodes, vérification à la demande, seuil trop strict', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signIn(page, admin());
  await open(page, t.nav.monitor);
  await button(page, m.runAll).click();
  await expect(page.getByText(m.checked, { exact: true })).toBeVisible();
  await expect(page.getByText(m.banner.ok, { exact: true })).toBeVisible();

  const times = panel(page, m.responseTimes);
  for (const range of [m.range['7d'], m.range['30d'], m.range['24h']]) {
    await times.getByRole('button', { name: range, exact: true }).click();
    await expect(times.getByRole('button', { name: range, exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await times.getByRole('button', { name: t.dashboard.showTable }).click();
  await expect(times.getByRole('cell', { name: / ms$/ }).first()).toBeVisible();
  // Firefox plante pendant l'analyse axe des pages à graphiques (voir E11).
  if (browserName !== 'firefox') expect(await serious(page)).toEqual([]);

  // Un seul échec dans l'historique seedé : 100 % est trop strict, 99,5 % ne l'est pas.
  await field(page, m.uptimeMin).fill('100');
  await button(page, m.save).click();
  await expect(page.getByText(m.banner.degraded, { exact: true })).toBeVisible();
  await field(page, m.uptimeMin).fill('99.5');
  await button(page, m.save).click();
  await expect(page.getByText(m.banner.ok, { exact: true })).toBeVisible();
});

test('E13 : un seul lieu principal publié, et la landing mène vers lui', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const api = await adminApi();
  const list = async () =>
    (await (await api.send('GET', '/places?pageSize=100')).json()).data as {
      id: string;
      isMain: boolean;
      version: number;
    }[];
  const previous = (await list()).find((place) => place.isMain);
  expect(previous).toBeDefined();
  const created = await api.send('POST', '/places', {
    name: 'Lalana E13',
    type: 'church',
    lat: -18.9,
    lng: 47.5,
    isMain: true,
  });
  expect(created.status()).toBe(201);
  const id = (await created.json()).data.id as string;
  try {
    expect((await api.send('POST', `/places/${id}/publish`)).status()).toBe(200);
    expect((await list()).filter((place) => place.isMain).map((place) => place.id)).toEqual([id]);

    await signIn(page, admin());
    await open(page, t.nav.places);
    await expect(page.getByRole('row').filter({ hasText: 'Lalana E13' })).toBeVisible();

    const visitor = await newPage(browser);
    await expect
      .poll(
        async () => {
          await visitor.goto(`${LANDING_URL}/mg/toerana`);
          return visitor.getByRole('link', { name: 'Làlana mankany' }).getAttribute('href');
        },
        { timeout: 60_000 },
      )
      .toContain('destination=-18.9,47.5');
    await visitor.context().close();
  } finally {
    // La pile est partagée : le lieu principal d'origine revient.
    const before = (await list()).find((place) => place.id === previous?.id);
    expect((await api.send('PATCH', `/places/${before?.id}`, { isMain: true }, before?.version)).status()).toBe(200);
    const mine = (await list()).find((place) => place.id === id);
    expect((await api.send('DELETE', `/places/${id}`, undefined, mine?.version)).status()).toBe(204);
    await api.close();
  }
});

test('E14 : une connexion refusée et une erreur apparaissent dans les journaux', async ({ page, browser }) => {
  const stranger = `inconnu-${Date.now()}@e2e.test`;
  const intruder = await newPage(browser);
  await intruder.goto('/#/login');
  // Mot de passe tiré de l'adresse : il ne correspond à aucun compte.
  await fillLogin(intruder, { email: stranger, password: `phrase ${stranger}` });
  await expect(intruder.getByRole('alert')).toBeVisible();
  await intruder.context().close();

  await signIn(page, admin());
  await open(page, t.nav.logs);
  const refused = page.getByRole('row').filter({ hasText: stranger });
  await expect(refused).toContainText(t.logs.event.failed);
  await page.getByRole('tab', { name: t.logs.errors }).click();
  await expect(page.getByRole('row').filter({ hasText: SEEDED_ERROR })).toBeVisible();
});
