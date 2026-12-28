import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ADMIN_URL, LANDING_URL } from './env';
import { admin, signIn } from './fixtures';

/**
 * Accessibilité WCAG 2.2 AA (DESIGN.md §6) : ce que `axe` seul ne dit pas. Chromium seulement : Firefox plante pendant l'analyse axe
 * de certaines pages (voir consent.spec.ts) et les mesures de mise en page ne dépendent pas du moteur.
 */
test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'mesures de mise en page et analyse axe : Chromium seulement',
);

const LANDING = ['/mg', '/fr', '/en', '/mg/olona', '/mg/toerana', '/mg/sampana/sa'];
const ADMIN_PAGES = [
  '/',
  '/persons',
  '/translations',
  '/languages',
  '/glossary',
  '/logs',
  '/users',
  '/roles',
  '/monitor',
  '/profile',
];
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
/** Une animation ou transition plus longue que cela n'est pas « réduite ». */
const MAX_REDUCED_SECONDS = 0.011;

/** Attend la fin des animations finies : axe mesurerait sinon un texte encore à moitié transparent. */
const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );

const axe = async (page: Page) => {
  await settled(page);
  return (await new AxeBuilder({ page }).withTags(RULES).analyze()).violations.map(
    (violation) =>
      `${violation.impact ?? '?'} ${violation.id}: ${violation.nodes
        .map((node) => node.target.join(' '))
        .slice(0, 4)
        .join(' | ')}`,
  );
};

/** Faute de focus visible, de piège ou de déplacement : une ligne par problème. */
async function keyboardProblems(page: Page, steps = 45): Promise<string[]> {
  const problems: string[] = [];
  let previous = '';
  let repeats = 0;
  const seen = new Set<string>();
  for (let i = 0; i < steps; i += 1) {
    await page.keyboard.press('Tab');
    const state = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      const outline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
      const shadow = style.boxShadow !== 'none';
      const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
      const type = el instanceof HTMLInputElement ? el.type : '';
      return {
        // Un champ date ou mois a plusieurs arrêts internes (jour, mois, année), et une page intégrée (la carte) a les siens : pendant
        // qu'on y tabule, `activeElement` reste l'iframe. Ce ne sont pas des pièges, tant que le nombre d'arrêts reste borné.
        allowed:
          el instanceof HTMLIFrameElement
            ? 8
            : ['date', 'month', 'time', 'datetime-local', 'week'].includes(type)
              ? 4
              : 0,
        id: `${el.tagName.toLowerCase()}|${label}|${Math.round(rect.x)},${Math.round(rect.y)}`,
        // Le focus à l'intérieur d'une page intégrée d'un autre site est montré par cette page, que le test ne peut pas lire.
        visible: outline || shadow || el instanceof HTMLIFrameElement,
        label: `${el.tagName.toLowerCase()}${type ? `[${type}]` : ''} « ${label || el.id || el.getAttribute('name') || '?'} »`,
        offscreen: rect.width === 0 || rect.height === 0,
      };
    });
    if (!state) continue;
    repeats = state.id === previous ? repeats + 1 : 0;
    if (repeats > state.allowed) problems.push(`piège possible sur ${state.label}`);
    previous = state.id;
    seen.add(state.id);
    if (!state.visible) problems.push(`focus invisible sur ${state.label}`);
    if (state.offscreen) problems.push(`focus sur un élément sans taille : ${state.label}`);
  }
  if (seen.size < 3) problems.push(`le clavier n'atteint que ${seen.size} élément(s)`);
  return [...new Set(problems)];
}

const motionOffenders = (page: Page) =>
  page.evaluate((max) => {
    const seconds = (value: string) =>
      value.split(',').map((part) => parseFloat(part) * (part.trim().endsWith('ms') ? 0.001 : 1));
    const bad: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('*')) {
      const style = getComputedStyle(el);
      const animated = style.animationName !== 'none' && seconds(style.animationDuration).some((d) => d > max);
      const transitioned =
        style.transitionProperty !== 'none' && seconds(style.transitionDuration).some((d) => d > max);
      if (animated || transitioned) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`);
    }
    return [...new Set(bad)].slice(0, 12);
  }, MAX_REDUCED_SECONDS);

const smallTargets = (page: Page, min: number) =>
  page.evaluate((size) => {
    const bad: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(
      'button, [role="button"], select, summary, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])',
    )) {
      // Taille de mise en page : `getBoundingClientRect` suit les transformations (menu mobile fermé réduit, appui en cours).
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      if (width === 0 || height === 0) continue;
      if (width < size || height < size)
        bad.push(
          `${el.tagName.toLowerCase()} « ${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)} » ${width}×${height}`,
        );
    }
    return [...new Set(bad)].slice(0, 12);
  }, min);

const horizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('landing', () => {
  test.use({ baseURL: LANDING_URL, locale: 'de-DE' });

  for (const path of LANDING) {
    test(`${path} : axe WCAG 2.2 AA, clavier, mouvement réduit, 320 px`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status(), `${path} doit exister`).toBe(200);
      expect(await axe(page), 'axe').toEqual([]);

      const locale = path.split('/')[1] ?? '';
      expect(await page.locator('html').getAttribute('lang'), 'lang du document').toBe(locale);
      expect(await page.locator('html').getAttribute('dir'), 'dir du document').toMatch(/^(ltr|rtl)$/);
      expect((await page.title()).trim(), 'titre').not.toBe('');
      // Chaque langue du sélecteur est écrite dans sa langue et déclarée comme telle.
      const untagged = await page
        .locator('[data-language-switcher] a:not([lang]), nav[aria-label*="angue" i] a:not([lang])')
        .count();
      expect(untagged, 'entrées du sélecteur de langue sans attribut lang').toBe(0);

      expect(await keyboardProblems(page), 'clavier').toEqual([]);

      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.reload();
      expect(await motionOffenders(page), 'animations non réduites').toEqual([]);

      await page.setViewportSize({ width: 320, height: 640 });
      await page.reload();
      expect(await horizontalScroll(page), 'défilement horizontal à 320 px').toBeLessThanOrEqual(0);
    });
  }

  test('cibles tactiles ≥ 44 px sur un écran de téléphone', async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: LANDING_URL,
      locale: 'de-DE',
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    for (const path of ['/mg', '/mg/toerana']) {
      await page.goto(path);
      expect(await smallTargets(page, 44), `cibles trop petites sur ${path}`).toEqual([]);
    }
  });
});

test.describe('back office', () => {
  test.use({ baseURL: ADMIN_URL, locale: 'fr-FR' });

  test('connexion : axe, clavier, mouvement réduit, 320 px', async ({ page }) => {
    await page.goto('/#/login');
    await expect(page.getByRole('button').first()).toBeVisible();
    expect(await axe(page), 'axe').toEqual([]);
    expect(await keyboardProblems(page, 12), 'clavier').toEqual([]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    expect(await motionOffenders(page), 'animations non réduites').toEqual([]);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.reload();
    expect(await horizontalScroll(page), 'défilement horizontal à 320 px').toBeLessThanOrEqual(0);
  });

  for (const path of ADMIN_PAGES) {
    test(`${path} : axe WCAG 2.2 AA, clavier, mouvement réduit, 320 px`, async ({ page }) => {
      await signIn(page, admin());
      await page.goto(`/#${path}`);
      await expect(page.getByRole('main')).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await axe(page), 'axe').toEqual([]);
      expect(await keyboardProblems(page), 'clavier').toEqual([]);

      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.reload();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await motionOffenders(page), 'animations non réduites').toEqual([]);

      await page.setViewportSize({ width: 320, height: 640 });
      await page.reload();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await horizontalScroll(page), 'défilement horizontal à 320 px').toBeLessThanOrEqual(0);
    });
  }

  test('cibles tactiles ≥ 44 px sur un écran de téléphone', async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: ADMIN_URL,
      locale: 'fr-FR',
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await signIn(page, admin());
    for (const path of ['/persons', '/translations']) {
      await page.goto(`/#${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await smallTargets(page, 44), `cibles trop petites sur ${path}`).toEqual([]);
    }
  });
});
