import AxeBuilder from '@axe-core/playwright';
import { expect, request, test, type Page } from '@playwright/test';
import { ADMIN_URL, REVALIDATIONS_PATH } from './env';
import { admin, adminApi, button, fr, heading, newPage, signIn, t, openMenu } from './fixtures';

const c = t.content;
/** Image valide d'un pixel : assez pour passer le ré-encodage de l'API. */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const unique = (prefix: string) => `${prefix} ${Math.random().toString(36).slice(2, 8)}`;

const row = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name });
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`);

async function createPerson(name: string) {
  const api = await adminApi();
  const group = ((await (await api.send('GET', '/groups')).json()).data as { id: string }[])[0]?.id;
  const created = await api.send('POST', '/persons', { name, groupId: group });
  expect(created.status()).toBe(201);
  const id = (await created.json()).data.id as string;
  await api.close();
  return id;
}
async function openPersons(page: Page, name?: string) {
  await openMenu(page);
  await page.getByRole('link', { name: t.nav.persons }).click();
  await expect(heading(page, t.nav.persons)).toBeVisible();
  if (name) await page.getByLabel(c.search, { exact: true }).fill(name);
}
const revalidations = async () => {
  const context = await request.newContext({ baseURL: ADMIN_URL });
  const calls = (await (await context.get(REVALIDATIONS_PATH)).json()) as { tags: string[]; secret?: string }[];
  await context.dispose();
  return calls;
};
const clearRevalidations = async () => {
  const context = await request.newContext({ baseURL: ADMIN_URL });
  await context.delete(REVALIDATIONS_PATH);
  await context.dispose();
};

test('E5 : un éditeur crée, ajoute une photo, publie, puis dépublie ; la landing est prévenue', async ({ page }) => {
  const api = await adminApi();
  const editor = await api.createUser('editor');
  await api.close();
  const name = unique('Olona');
  await signIn(page, editor);
  await openPersons(page);
  await clearRevalidations();

  await button(page, c.add).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel(c.field.name, { exact: true }).fill(name);
  await sheet.getByLabel(c.field.groupId, { exact: true }).selectOption({ index: 1 });
  await sheet.getByRole('button', { name: t.form.save }).click();
  await expect(page.getByText(c.created)).toBeVisible();
  await page.getByLabel(c.search, { exact: true }).fill(name);
  await expect(row(page, name)).toContainText(c.status.draft);
  expect(await revalidations()).toEqual([]);

  await row(page, name).getByRole('button', { name: c.actions.edit }).click();
  await page.getByLabel(c.photos.choose).setInputFiles({ name: 'sary.png', mimeType: 'image/png', buffer: PIXEL });
  await expect(page.getByText(c.photos.uploaded)).toBeVisible();
  const photo = page.getByRole('dialog').locator('img').first();
  await expect(photo).toBeVisible();
  const served = await page.request.get(new URL((await photo.getAttribute('src')) ?? '').pathname);
  expect([served.status(), served.headers()['content-type']]).toEqual([200, 'image/webp']);
  await page.getByRole('dialog').getByRole('button', { name: t.form.close }).click();

  await row(page, name).getByRole('button', { name: c.actions.publish }).click();
  await expect(row(page, name)).toContainText(c.status.published);
  await expect.poll(revalidations).toEqual([{ tags: ['persons'], secret: expect.any(String) }]);
  await row(page, name).getByRole('button', { name: c.actions.unpublish }).click();
  await expect(row(page, name)).toContainText(c.status.draft);
  await expect.poll(async () => (await revalidations()).length).toBe(2);
});

test('E6 : suppression annulée par le toast, puis suppression et restauration par la corbeille', async ({ page }) => {
  const name = unique('Olona');
  await createPerson(name);
  await signIn(page, admin());
  await openPersons(page, name);

  await row(page, name).getByRole('button', { name: c.actions.delete }).click();
  await page.getByRole('dialog').getByRole('button', { name: c.actions.delete }).click();
  await expect(page.getByText(c.deleted)).toBeVisible();
  await expect(row(page, name)).toHaveCount(0);
  await button(page, c.undo).click();
  await expect(page.getByText(c.restored)).toBeVisible();
  await expect(row(page, name)).toHaveCount(1);

  await row(page, name).getByRole('button', { name: c.actions.delete }).click();
  await page.getByRole('dialog').getByRole('button', { name: c.actions.delete }).click();
  await expect(row(page, name)).toHaveCount(0);
  await page.getByRole('tab', { name: c.tabs.trash }).click();
  await expect(row(page, name)).toHaveCount(1);
  await row(page, name).getByRole('button', { name: c.actions.restore }).click();
  await page.getByRole('tab', { name: c.tabs.list }).click();
  await expect(row(page, name)).toHaveCount(1);
});

test('E7 : deux personnes modifient la même fiche, la seconde voit le conflit', async ({ page, browser }) => {
  const name = unique('Olona');
  await createPerson(name);
  await signIn(page, admin());
  const other = await newPage(browser);
  await signIn(other, admin());
  for (const p of [page, other]) {
    await openPersons(p, name);
    await row(p, name).getByRole('button', { name: c.actions.edit }).click();
  }

  await page.getByRole('dialog').getByLabel(c.field.note, { exact: true }).fill('Première version');
  await page.getByRole('dialog').getByRole('button', { name: t.form.save }).click();
  await expect(page.getByText(c.saved)).toBeVisible();

  await other.getByRole('dialog').getByLabel(c.field.note, { exact: true }).fill('Seconde version');
  await other.getByRole('dialog').getByRole('button', { name: t.form.save }).click();
  await expect(other.getByRole('dialog').getByRole('alert')).toContainText(fr.common.errors.CONFLICT_VERSION);
  await other.getByRole('dialog').getByRole('button', { name: t.form.reload }).click();
  await expect(other.getByRole('dialog').getByLabel(c.field.note, { exact: true })).toHaveValue('Première version');
  await other.context().close();
});

test('accessibilité : liste et tiroir de création @mobile', async ({ page }) => {
  await createPerson(unique('Olona'));
  await signIn(page, admin());
  await openPersons(page);
  await expect(page.getByRole('table')).toBeVisible();
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await button(page, c.add).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
