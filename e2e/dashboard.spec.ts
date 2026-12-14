import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { GA4_FAKE } from './env';
import { admin, adminApi, newPage, signIn, t } from './fixtures';

const d = t.dashboard;
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`);
const panel = (page: Page, title: string) =>
  page.getByRole('heading', { level: 2, name: title, exact: true }).locator('xpath=ancestor::section[1]');

test('E11 : l’administrateur synchronise GA4 puis lit les chiffres ; le lecteur lit sans pouvoir synchroniser', async ({
  page,
  browser,
  browserName,
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signIn(page, admin());
  await expect(page.getByRole('heading', { level: 2, name: d.visitors, exact: true })).toBeVisible();

  // Les projets Playwright partagent la pile : selon l'ordre, les chiffres sont déjà là (« fresh ») ou vont être synchronisés.
  await page.getByRole('button', { name: d.sync, exact: true }).click();
  await expect(page.getByText(new RegExp(`${d.syncStarted}|${d.syncFresh}`))).toBeVisible();
  const visitors = panel(page, d.visitors);
  await expect(visitors.getByText(String(GA4_FAKE.visitors), { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(panel(page, d.actions).getByText('directions')).toBeVisible();
  await expect(page.getByText(new RegExp(d.dataOf.replace('{date}', '.+')))).toBeVisible();

  // Temps moyen d'un visiteur : 715 s ÷ 11 visiteurs = 65 s ; et par page, la page la plus longue d'abord (50 s puis 20 s).
  const minutes = (count: number, seconds: number) =>
    d.durationMinutes.replace('{minutes}', String(count)).replace('{seconds}', String(seconds));
  await expect(
    panel(page, d.engagement).getByText(minutes(GA4_FAKE.averageMinutes, GA4_FAKE.averageSeconds), { exact: true }),
  ).toBeVisible();
  const pageTime = panel(page, d.pageTime);
  await pageTime.getByRole('button', { name: d.showTable }).click();
  const timeRows = pageTime.getByRole('row');
  await expect(timeRows.nth(1)).toContainText(d.durationSeconds.replace('{seconds}', '50'));
  await expect(timeRows.nth(2)).toContainText(d.durationSeconds.replace('{seconds}', '20'));

  // Chaque graphique a son tableau équivalent.
  const countries = panel(page, d.countries);
  await countries.getByRole('button', { name: d.showTable }).click();
  await expect(countries.getByRole('cell', { name: String(GA4_FAKE.visitors), exact: true })).toBeVisible();

  // Accessibilité du tableau de bord. Firefox (content process) plante pendant l'analyse axe de cette page : analyse faite sur Chromium et WebKit.
  if (browserName !== 'firefox') expect(await serious(page)).toEqual([]);

  const api = await adminApi();
  const viewer = await api.createUser('viewer');
  await api.close();
  const reader = await newPage(browser);
  await signIn(reader, viewer);
  await expect(reader.getByRole('heading', { level: 2, name: d.visitors, exact: true })).toBeVisible();
  await expect(reader.getByRole('button', { name: d.sync, exact: true })).toHaveCount(0);
  await reader.context().close();
});
