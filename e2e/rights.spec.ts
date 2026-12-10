import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { admin, adminApi, button, field, fr, heading, newPage, signIn, t, openMenu } from './fixtures';

const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`);
const status = (page: Page, path: string) => page.evaluate(async (url) => (await fetch(url, { credentials: 'include' })).status, path);

test('E8 : un lecteur a un menu réduit, une page 403 et une API fermée @security', async ({ page }) => {
  const api = await adminApi();
  const viewer = await api.createUser('viewer');
  await api.close();
  await signIn(page, viewer);
  await expect(page.getByRole('navigation').getByRole('link', { name: t.nav.users })).toHaveCount(0);
  await page.goto('/#/users');
  await expect(heading(page, t.forbidden.title)).toBeVisible();
  expect(await status(page, '/api/v1/users')).toBe(403);
});

test('E9 : un nouveau rôle, assigné, ferme la session puis donne les nouveaux droits', async ({ page, browser }) => {
  const api = await adminApi();
  const user = await api.createUser('viewer');
  await api.close();
  const name = `Andraikitra ${Date.now()}`;

  await signIn(page, admin());
  await page.getByRole('link', { name: t.nav.roles }).click();
  await button(page, t.roles.add).click();
  await page.getByRole('dialog').getByLabel(t.roles.name, { exact: true }).fill(name);
  await page.getByRole('dialog').getByRole('button', { name: t.form.save }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByLabel(t.roles.choose, { exact: true }).locator('option:checked')).toHaveText(name);
  const cell = (action: string) => page.getByRole('checkbox', { name: `${t.modules.mpampiasa} — ${action}`, exact: true });
  await cell(t.actions.create).check();
  await expect(cell(t.actions.view)).toBeChecked();
  await button(page, t.roles.saveRights).click();
  await expect(page.getByText(t.roles.saved)).toBeVisible();

  const theirs = await newPage(browser);
  await signIn(theirs, user);
  await page.getByRole('link', { name: t.nav.users }).click();
  await field(page, t.users.search).fill(user.email);
  await page.getByRole('row').filter({ hasText: user.email }).getByRole('button', { name: t.users.edit }).click();
  await page.getByRole('dialog').getByLabel(t.users.role, { exact: true }).selectOption({ label: name });
  await page.getByRole('dialog').getByRole('button', { name: t.form.save }).click();
  await expect(page.getByText(t.users.saved)).toBeVisible();

  await theirs.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(heading(theirs, t.login.title)).toBeVisible();
  await signIn(theirs, user);
  await expect(theirs.getByRole('navigation').getByRole('link', { name: t.nav.users })).toBeVisible();
  await theirs.context().close();
});

test('E10 : le dernier administrateur et son propre compte sont protégés', async ({ page }) => {
  await signIn(page, admin());
  await page.getByRole('link', { name: t.nav.users }).click();
  await field(page, t.users.search).fill(admin().email);
  const own = page.getByRole('row').filter({ hasText: admin().email });
  await expect(own.getByRole('button', { name: t.users.delete })).toHaveCount(0);
  await own.getByRole('button', { name: t.users.edit }).click();
  await page.getByRole('dialog').getByLabel(t.users.status, { exact: true }).selectOption('disabled');
  await page.getByRole('dialog').getByRole('button', { name: t.form.save }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(fr.common.errors.LAST_ADMIN_PROTECTED);
  const api = await adminApi();
  const self = (await (await api.send('GET', `/users?q=${encodeURIComponent(admin().email)}`)).json()).data[0];
  const refused = await api.send('DELETE', `/users/${self.id}`, undefined, self.version);
  expect((await refused.json()).code).toBe('SELF_DELETE_FORBIDDEN');
  await api.close();
});

test('accessibilité : connexion, utilisateurs, rôles et tiroir @mobile', async ({ page }) => {
  await page.goto('/#/login');
  await expect(heading(page, t.login.title)).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await signIn(page, admin());
  for (const [link, title] of [
    [t.nav.users, t.nav.users],
    [t.nav.roles, t.nav.roles],
  ] as const) {
    await openMenu(page);
    await page.getByRole('link', { name: link }).click();
    await expect(heading(page, title)).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();
    expect(await serious(page)).toEqual([]);
    // Aucun défilement horizontal, à toute largeur (E16 pour les écrans livrés).
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test('clavier : le tiroir garde le focus, Échap le ferme et le rend', async ({ page }) => {
  await signIn(page, admin());
  await page.getByRole('link', { name: t.nav.users }).click();
  const opener = button(page, t.users.add);
  await opener.focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByLabel(t.users.name, { exact: true })).toBeFocused();
  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press('Tab');
    // Un dialogue modal rend le reste de la page inerte : le focus reste dedans (ou sort vers le navigateur).
    expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest('dialog')))).toBe(true);
  }
  await sheet.getByLabel(t.users.name, { exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(opener).toBeFocused();
});
