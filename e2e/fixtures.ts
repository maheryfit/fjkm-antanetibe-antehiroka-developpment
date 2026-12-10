import { randomBytes } from 'node:crypto';
import { loadMessages } from '@fjkm/i18n';
import { expect, request, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_URL, MAIL_PATH, adminPassword } from './env';

export const fr = loadMessages('fr');
export const t = fr.admin;

export interface Account {
  id: string;
  name: string;
  email: string;
  password: string;
}
export const admin = () => ({ email: ADMIN_EMAIL, password: adminPassword() });

const suffix = () => randomBytes(4).toString('hex');
export const secret = () => `phrase ${randomBytes(12).toString('base64url')}`;

/** Session d'administrateur par l'API : prépare les données qui ne sont pas l'objet du test. */
export async function adminApi() {
  const context: APIRequestContext = await request.newContext({ baseURL: ADMIN_URL, extraHTTPHeaders: { Origin: ADMIN_URL } });
  const login = await context.post('/api/v1/auth/login', { data: { ...admin(), remember: false } });
  expect(login.status()).toBe(200);
  const csrf = (await login.json()).data.csrfToken as string;
  const send = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, data?: object, version?: number) =>
    context.fetch(`/api/v1${path}`, {
      method,
      ...(data && { data }),
      headers: { 'X-CSRF-Token': csrf, ...(version !== undefined && { 'If-Match': `"${version}"` }) },
    });
  const roleId = async (key: string) =>
    ((await (await send('GET', '/roles')).json()).data as { id: string; key: string }[]).find((role) => role.key === key)?.id ?? '';

  /** Invitation réelle : compte créé, courriel lu dans MailPit, mot de passe choisi. */
  async function createUser(role = 'viewer'): Promise<Account> {
    const tag = suffix();
    const account = { name: `Olona ${tag}`, email: `${tag}@e2e.test`, password: secret() };
    const created = await send('POST', '/users', { name: account.name, email: account.email, roleId: await roleId(role), uiLocale: 'fr' });
    expect(created.status()).toBe(201);
    const token = new URL((await mailedLink(account.email)).replace('/#/', '/')).searchParams.get('token');
    const accepted = await context.post('/api/v1/auth/invitations/accept', { data: { token, password: account.password } });
    expect(accepted.status()).toBe(204);
    return { id: (await created.json()).data.id as string, ...account };
  }

  return { send, roleId, createUser, close: () => context.dispose() };
}

/** Lien du dernier courriel reçu par cette adresse. */
export async function mailedLink(email: string): Promise<string> {
  const context = await request.newContext({ baseURL: ADMIN_URL });
  let link = '';
  await expect
    .poll(async () => {
      const found = await (await context.get(`${MAIL_PATH}/api/v1/search`, { params: { query: `to:${email}` } })).json();
      const latest = found.messages?.[0]?.ID;
      if (!latest) return '';
      const message = await (await context.get(`${MAIL_PATH}/api/v1/message/${latest}`)).json();
      link = /https?:\/\/\S+token=[\w-]+/.exec(message.Text)?.[0] ?? '';
      return link;
    })
    .toContain('token=');
  await context.dispose();
  return link;
}

export const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
export const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

export async function fillLogin(page: Page, who: { email: string; password: string }, remember = false) {
  await field(page, t.login.email).fill(who.email);
  await field(page, t.login.password).fill(who.password);
  if (remember) await page.getByRole('checkbox', { name: t.login.remember }).check();
  await button(page, t.login.submit).click();
}

export async function signIn(page: Page, who: { email: string; password: string }, remember = false) {
  await page.goto('/#/login');
  await fillLogin(page, who, remember);
  // On a narrow screen the account block sits in the side menu, closed behind the burger button.
  await expect(button(page, t.shell.signOut).or(button(page, t.shell.menu))).toBeVisible();
}

/** Opens the side menu when the screen is too narrow to show it. */
export async function openMenu(page: Page) {
  const burger = button(page, t.shell.menu);
  if (await burger.isVisible()) await burger.click();
}

export async function newPage(browser: Browser) {
  const context = await browser.newContext({ baseURL: ADMIN_URL, locale: 'fr-FR' });
  return context.newPage();
}
