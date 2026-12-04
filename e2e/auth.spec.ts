import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { ADMIN_URL, HEARTBEAT_SECONDS } from './env';
import { admin, adminApi, button, fillLogin, field, fr, heading, mailedLink, newPage, secret, signIn, t } from './fixtures';

const cookiesOf = async (context: BrowserContext) => (await context.cookies()).filter((cookie) => cookie.name.startsWith('fjkm_'));
const me = (page: Page) => page.evaluate(async () => (await fetch('/api/v1/auth/me', { credentials: 'include' })).status);

test('E1 : lien profond, rechargement et « se souvenir de moi »', async ({ page, context }) => {
  await page.goto('/#/users');
  await expect(page).toHaveURL(/#\/login\?next=%2Fusers/);
  await fillLogin(page, admin(), true);
  await expect(heading(page, t.nav.users)).toBeVisible();
  await page.reload();
  await expect(heading(page, t.nav.users)).toBeVisible();
  expect((await cookiesOf(context)).some((cookie) => cookie.expires > Date.now() / 1000 + 86_400)).toBe(true);
});

test('E4, S1, S2 : aucun jeton lisible ni stocké, cookies protégés @security', async ({ page, context, browserName }) => {
  const login = page.waitForResponse('**/api/v1/auth/login');
  await signIn(page, admin());
  const sent = (await (await login).headersArray()).filter((header) => header.name.toLowerCase() === 'set-cookie').map((header) => header.value).join(';');
  expect(sent.match(/HttpOnly/g)).toHaveLength(2);
  expect(sent.match(/SameSite=Strict/g)).toHaveLength(2);
  const readable = await page.evaluate(async () => ({
    cookie: document.cookie,
    local: JSON.stringify(localStorage),
    session: JSON.stringify(sessionStorage),
    databases: (await indexedDB.databases()).length,
  }));
  expect(readable).toEqual({ cookie: '', local: '{}', session: '{}', databases: 0 });
  const cookies = await cookiesOf(context);
  expect(cookies).toHaveLength(2);
  for (const cookie of cookies) {
    expect(cookie).toMatchObject({ httpOnly: true, domain: 'localhost' });
    // WebKit sous Windows rapporte « None » dans son magasin ; l'en-tête reçu est vérifié ci-dessus.
    if (!(browserName === 'webkit' && process.platform === 'win32')) expect(cookie.sameSite).toBe('Strict');
  }
});

test('E2 : la déconnexion d’un onglet déconnecte l’autre en moins de 2 s @security', async ({ page, context }) => {
  await signIn(page, admin());
  const other = await context.newPage();
  // Une vraie entrée d'historique, pour que « précédent » ait où revenir.
  await other.goto('/#/');
  await other.getByRole('link', { name: t.nav.users }).click();
  await expect(heading(other, t.nav.users)).toBeVisible();
  await button(page, t.shell.signOut).click();
  await expect(heading(other, t.login.title)).toBeVisible({ timeout: 2000 });
  expect(await me(other)).toBe(401);
  await other.goBack();
  await expect(heading(other, t.login.title)).toBeVisible();
  await expect(other.getByRole('table')).toHaveCount(0);
});

test('E2b : sans BroadcastChannel, l’autre onglet sort au retour de focus ou à la pulsation @security', async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(window, 'BroadcastChannel', { value: undefined }));
  await signIn(page, admin());
  const other = await context.newPage();
  await other.goto('/#/');
  await expect(button(other, t.shell.signOut)).toBeVisible();
  await button(page, t.shell.signOut).click();
  await expect(heading(page, t.login.title)).toBeVisible();
  await expect(heading(other, t.login.title)).toBeVisible({ timeout: (HEARTBEAT_SECONDS + 3) * 1000 });
});

test('E3 : échecs répétés puis verrou avec décompte ; compte désactivé refusé', async ({ page }) => {
  const api = await adminApi();
  const user = await api.createUser();
  const disabled = await api.createUser();
  expect((await api.send('PATCH', `/users/${disabled.id}`, { status: 'disabled' }, 1)).status()).toBe(200);
  await api.close();

  await page.goto('/#/login');
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await fillLogin(page, { email: user.email, password: 'faux mot de passe' });
    await expect(page.getByRole('alert')).toContainText(fr.common.errors.AUTH_INVALID_CREDENTIALS);
    await expect(field(page, t.login.password)).toHaveValue('');
  }
  await fillLogin(page, user);
  await expect(button(page, t.login.submit)).toBeDisabled();
  await expect(page.getByRole('alert')).toContainText(/\d/);
  await expect(button(page, t.login.submit)).toBeEnabled({ timeout: 15_000 });
  await fillLogin(page, disabled);
  await expect(page.getByRole('alert')).toContainText(fr.common.errors.AUTH_ACCOUNT_DISABLED);
});

test('S8 : aucune redirection hors du site @security', async ({ page }) => {
  for (const target of ['//evil.example', 'https://evil.example', '/%5C%5Cevil.example']) {
    await page.goto(`/#/login?next=${encodeURIComponent(target)}`);
    await fillLogin(page, admin());
    await expect(heading(page, t.nav.home)).toBeVisible();
    expect(new URL(page.url()).origin).toBe(ADMIN_URL);
    await button(page, t.shell.signOut).click();
    await expect(heading(page, t.login.title)).toBeVisible();
  }
});

test('invitation puis mot de passe oublié, par les courriels', async ({ page, browser }) => {
  const tag = `invite-${Date.now()}`;
  const email = `${tag}@e2e.test`;
  await signIn(page, admin());
  await page.getByRole('link', { name: t.nav.users }).click();
  await button(page, t.users.add).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel(t.users.name, { exact: true }).fill(tag);
  await sheet.getByLabel(t.users.email, { exact: true }).fill(email);
  await sheet.getByLabel(t.users.role, { exact: true }).selectOption({ label: 'Mpamaky' });
  await sheet.getByLabel(t.users.language, { exact: true }).selectOption('fr');
  await sheet.getByRole('button', { name: t.form.save }).click();
  await expect(page.getByText(t.users.created)).toBeVisible();

  const guest = await newPage(browser);
  const password = secret();
  await guest.goto(await mailedLink(email));
  await expect(heading(guest, t.password.inviteTitle)).toBeVisible();
  await field(guest, t.password.fresh).fill(password);
  await field(guest, t.password.confirm).fill(password);
  await button(guest, t.password.submit).click();
  await expect(guest.getByText(t.password.done)).toBeVisible();
  await signIn(guest, { email, password });
  await button(guest, t.shell.signOut).click();

  await guest.getByRole('link', { name: t.login.forgot }).click();
  await expect(heading(guest, t.forgot.title)).toBeVisible();
  await field(guest, t.login.email).fill(email);
  await button(guest, t.forgot.submit).click();
  await expect(guest.getByText(t.forgot.sent)).toBeVisible();
  await expect.poll(() => mailedLink(email)).toContain('/reset');
  const fresh = secret();
  await guest.goto(await mailedLink(email));
  await field(guest, t.password.fresh).fill(fresh);
  await field(guest, t.password.confirm).fill(fresh);
  await button(guest, t.password.submit).click();
  await expect(guest.getByText(t.password.done)).toBeVisible();
  await signIn(guest, { email, password: fresh });
  await guest.context().close();
});
