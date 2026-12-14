import { DEFAULT_ROLES, monthOf } from '@fjkm/contracts';
import { loadMessages } from '@fjkm/i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('chart.js', () => {
  class Chart {
    static register = vi.fn();
    destroy = vi.fn();
  }
  const element = vi.fn();
  return { Chart, ArcElement: element, BarElement: element, LineElement: element, PointElement: element, CategoryScale: element, LinearScale: element, PieController: element, BarController: element, LineController: element, Tooltip: element, Legend: element, Filler: element };
});

import { App } from '../src/App';
import { createApi } from '../src/api/client';
import { AuthProvider } from '../src/auth/AuthProvider';
import { createSessionChannel } from '../src/auth/session-channel';
import { LocalizedIntl } from '../src/i18n/LocalizedIntl';

const BASE = 'http://api.test/api/v1';
const fr = loadMessages('fr');
const t = fr.admin.dashboard;
const server = setupServer();
const ZONE = 'Indian/Antananarivo';
const thisMonth = () => monthOf(new Date(), ZONE);
const thisYear = () => Number(thisMonth().slice(0, 4));
void DEFAULT_ROLES;

const series = (values: number[]) => values;
const overview = {
  month: '2026-12',
  previousMonth: '2026-11',
  visitors: { value: 120, prev: 100, series: series([0, 0, 0, 60, 100, 120]) },
  actions: { value: 30, prev: 60, perVisitor: 0.25, series: series([0, 0, 0, 0, 60, 30]), top: [{ id: 'directions', label: 'directions', clicks: 20 }, { id: 'show_map', label: 'show_map', clicks: 10 }] },
  incidents: { value: 0, prev: 0, series: series([0, 0, 0, 0, 0, 0]) },
  // Secondes moyennes par visiteur : 95 s = 1 min 35 s ; `null` = pas de durée mesurée ce mois-là.
  engagement: { value: 95, prev: 80, series: [null, null, null, 70, 80, 95] as (number | null)[] },
};
const empty = { ...overview, visitors: { value: 0, prev: 0, series: [0, 0, 0, 0, 0, 0] }, actions: { value: 0, prev: 0, perVisitor: 0, series: [0, 0, 0, 0, 0, 0], top: [] } };
const pageTimes = [{ pageId: '/olona', name: '/olona', seconds: 72 }, { pageId: '/', name: '/', seconds: 45 }];

let rights: object;
let calls: { method: string; url: URL }[];
let state: { overview: object; status: object; countries: object[]; sync: () => Response };
const iso = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
const count = (path: string) => calls.filter((call) => call.url.pathname.endsWith(path)).length;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  rights = { dashboard: { view: true } };
  calls = [];
  state = { overview, status: { configured: true, status: 'ok', syncedAt: iso(1), attemptedAt: iso(1) }, countries: [{ code: 'MG', name: 'Madagasikara', visits: 50 }, { code: 'other', name: 'Hafa', visits: 5 }], sync: () => HttpResponse.json({ data: { status: 'started' } }, { status: 202 }) };
  const read = (path: string, body: () => unknown) =>
    http.get(`${BASE}${path}`, ({ request }) => {
      calls.push({ method: 'GET', url: new URL(request.url) });
      return HttpResponse.json({ data: body() });
    });
  server.use(
    http.get(`${BASE}/auth/me`, () => HttpResponse.json({ data: { user: { id: 'me', name: 'Rasoa', email: 'r@example.test', uiLocale: null, role: { name: 'x' } }, permissions: rights, csrfToken: 'c', session: {} } })),
    read('/analytics/overview', () => state.overview),
    read('/analytics/countries', () => state.countries),
    read('/analytics/pages-heatmap', () => [{ pageId: '/olona', name: '/olona', days: [10, 0, 0, 0, 0, 0, 4] }]),
    read('/analytics/monthly', () => ({ years: [thisYear()], values: { [thisYear()]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] } })),
    read('/analytics/buttons', () => [{ id: 'directions', label: 'directions', clicks: 20 }]),
    read('/analytics/pages-engagement', () => pageTimes),
    read('/analytics/status', () => state.status),
    read('/translations/coverage', () => [
      { locale: 'fr', entityType: 'person', total: 2, approved: 1, machine: 0, draft: 0, missing: 1, outdated: 0 },
      { locale: 'fr', entityType: 'place', total: 0, approved: 0, machine: 0, draft: 0, missing: 0, outdated: 0 },
    ]),
    http.post(`${BASE}/analytics/sync`, ({ request }) => {
      calls.push({ method: 'POST', url: new URL(request.url) });
      return state.sync();
    }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.unstubAllEnvs();
});
afterAll(() => server.close());

const api = () => createApi({ basePath: BASE, lockName: 'canal-refresh', locks: undefined });
function open(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider api={api()} channel={createSessionChannel('canal-dashboard')} heartbeatSeconds={60}>
        <LocalizedIntl fallback="fr">
          <MemoryRouter initialEntries={['/']}>
            <App />
          </MemoryRouter>
        </LocalizedIntl>
      </AuthProvider>
    </QueryClientProvider>,
  );
}
const syncButton = async () => {
  const button = (await screen.findByRole('button', { name: t.sync })) as HTMLButtonElement;
  await waitFor(() => expect(button.disabled).toBe(false));
  return button;
};
const card = async (title: string) => within((await screen.findByRole('heading', { name: title })).closest('section') as HTMLElement);

describe('cartes', () => {
  it('montrent la valeur, la variation en toutes lettres et le mois précédent', async () => {
    open();
    const visitors = (await card(t.visitors));
    expect((await visitors.findByText('120')).textContent).toBe('120');
    expect(visitors.getByText(/En hausse de 20/)).toBeTruthy();
    expect(visitors.getByText(/Mois précédent : 100/)).toBeTruthy();
    const actions = (await card(t.actions));
    expect(actions.getByText('30')).toBeTruthy();
    expect(actions.getByText(/En baisse de 50/)).toBeTruthy();
    expect(actions.getByText(/0,25 action/)).toBeTruthy();
    expect(actions.getByText('directions')).toBeTruthy();
    expect((await card(t.incidents)).getByText(t.flat)).toBeTruthy();
  });
  it('décrivent chaque courbe en texte', async () => {
    open();
    await (await card(t.visitors)).findByText('120');
    expect((await card(t.visitors)).getByRole('img', { name: /Visiteurs.*six derniers mois.*0, 0, 0, 60, 100, 120/ })).toBeTruthy();
  });
  it('donne le temps moyen d’un visiteur en minutes et secondes, avec la variation et la mise en garde sur le consentement', async () => {
    open();
    const time = await card(t.engagement);
    expect((await time.findByText('1 min 35 s')).textContent).toBe('1 min 35 s');
    expect(time.getByText(/En hausse de 19/)).toBeTruthy();
    expect(time.getByText(/Mois précédent : 1 min 20 s/)).toBeTruthy();
    expect(time.getByText(t.engagementNote)).toBeTruthy();
    expect(time.getByRole('img', { name: /Temps moyen d’un visiteur.*six derniers mois.*70, 80, 95/ })).toBeTruthy();
  });
  it('dit « pas de donnée » quand aucune durée n’a été mesurée, sans zéro, NaN ni variation', async () => {
    state.overview = { ...overview, engagement: { value: null, prev: null, series: [null, null, null, null, null, null] } };
    open();
    const time = await card(t.engagement);
    expect(await time.findByText(t.noMeasure)).toBeTruthy();
    expect(time.queryByText(/En hausse|En baisse|Stable/)).toBeNull();
    expect(time.queryByText(t.noBaseline)).toBeNull();
    expect(document.body.textContent).not.toMatch(/NaN|Infinity|0 min 0 s/);
  });
  it('affiche moins d’une minute en secondes seulement', async () => {
    state.overview = { ...overview, engagement: { value: 45, prev: null, series: [null, null, null, null, null, 45] } };
    open();
    expect((await (await card(t.engagement)).findByText('45 s')).textContent).toBe('45 s');
  });
  it('n’affiche jamais NaN ni une variation inventée quand le mois précédent est vide', async () => {
    state.overview = { ...overview, visitors: { value: 5, prev: 0, series: [0, 0, 0, 0, 0, 5] } };
    open();
    const visitors = (await card(t.visitors));
    expect(await visitors.findByText(t.noBaseline)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/NaN|Infinity/);
  });
});

describe('temps moyen par page', () => {
  it('propose le graphique et son alternative tableau, la page la plus longue d’abord', async () => {
    open();
    const panel = await card(t.pageTime);
    fireEvent.click(await panel.findByRole('button', { name: t.showTable }));
    const table = panel.getByRole('table', { name: t.pageTime });
    const rows = within(table).getAllByRole('row').map((row) => row.textContent);
    expect(rows).toEqual([`${t.page}${t.averageTime}`, '/olona1 min 12 s', '/45 s']);
  });
  it('dit « aucune donnée » quand aucune page n’a de durée', async () => {
    server.use(http.get(`${BASE}/analytics/pages-engagement`, () => HttpResponse.json({ data: [] })));
    open();
    expect(await (await card(t.pageTime)).findByText(t.noData)).toBeTruthy();
  });
});

describe('mois', () => {
  it('propose le mois courant du fuseau d’affichage et recharge au changement', async () => {
    open();
    const input = (await screen.findByLabelText(t.month)) as HTMLInputElement;
    expect(input.value).toBe(thisMonth());
    await waitFor(() => expect(calls.find((call) => call.url.pathname.endsWith('/overview'))?.url.searchParams.get('month')).toBe(thisMonth()));
    fireEvent.change(input, { target: { value: '2026-10' } });
    await waitFor(() => expect(calls.some((call) => call.url.searchParams.get('month') === '2026-10')).toBe(true));
  });
  it('ignore un mois mal formé', async () => {
    open();
    const input = (await screen.findByLabelText(t.month)) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '2026-13' } });
    expect(input.value).toBe(thisMonth());
  });
});

describe('états', () => {
  it('sans GA4 configuré : l’explique et laisse tout à zéro, sans erreur', async () => {
    state.status = { configured: false, status: 'not_configured', syncedAt: null };
    state.overview = empty;
    state.countries = [];
    open();
    expect((await screen.findByText(t.notConfigured)).textContent).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(await screen.findAllByText(t.noData)).not.toHaveLength(0);
  });
  it('donne la date des données quand elles sont fraîches', async () => {
    open();
    expect((await screen.findByText(/Données du/)).textContent).toMatch(/Données du .*\d/);
  });
  it('signale des données obsolètes au-delà du délai configuré', async () => {
    state.status = { configured: true, status: 'ok', syncedAt: iso(200) };
    open();
    expect((await screen.findByText(/obsolètes/)).textContent).toMatch(/dernière synchronisation le/);
  });
  it('dit quand la dernière synchronisation a échoué, sans cacher les chiffres', async () => {
    state.status = { configured: true, status: 'failed', syncedAt: iso(2), error: 'GA4_UNAVAILABLE' };
    open();
    expect((await screen.findByText(/en échec \(GA4_UNAVAILABLE\)/)).textContent).toMatch(/Données du/);
    expect(await (await card(t.visitors)).findByText('120')).toBeTruthy();
  });
  it('dit qu’il n’y a encore rien synchronisé', async () => {
    state.status = { configured: true, status: 'never', syncedAt: null };
    open();
    expect(await screen.findByText(t.never)).toBeTruthy();
  });
  it('montre une erreur du serveur avec un nouvel essai', async () => {
    server.use(http.get(`${BASE}/analytics/overview`, () => HttpResponse.json({ status: 500, code: 'INTERNAL_ERROR', requestId: 'r' }, { status: 500 })));
    open();
    expect((await screen.findByRole('alert')).textContent).toContain(fr.common.errors.INTERNAL_ERROR);
    expect(screen.getByRole('button', { name: fr.common.error.retry })).toBeTruthy();
  });
});

describe('graphiques', () => {
  it('range « autres pays » sous le libellé de l’interface et offre un tableau', async () => {
    open();
    const section = (await screen.findByRole('heading', { name: t.countries })).closest('section') as HTMLElement;
    fireEvent.click(await within(section).findByRole('button', { name: t.showTable }));
    expect(within(section).getByRole('cell', { name: t.other })).toBeTruthy();
    expect(within(section).getByRole('cell', { name: 'Madagasikara' })).toBeTruthy();
  });
  it('montre la carte de chaleur, l’histogramme et les boutons', async () => {
    open();
    expect(await screen.findByRole('table', { name: t.heatmap })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: t.monthly })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: t.buttons })).toBeTruthy();
  });
  it('filtre les années : les trois dernières par défaut, jamais de demande sans année', async () => {
    open();
    await screen.findByRole('heading', { name: t.monthly });
    await waitFor(() => expect(calls.find((call) => call.url.pathname.endsWith('/monthly'))?.url.searchParams.get('years')).toBe(`${thisYear() - 2},${thisYear() - 1},${thisYear()}`));
    const before = count('/monthly');
    for (const year of [thisYear() - 2, thisYear() - 1, thisYear()]) fireEvent.click(screen.getByRole('checkbox', { name: String(year) }));
    expect(count('/monthly')).toBe(before);
    fireEvent.click(screen.getByRole('checkbox', { name: String(thisYear() - 1) }));
    await waitFor(() => expect(calls.filter((call) => call.url.pathname.endsWith('/monthly')).at(-1)?.url.searchParams.get('years')).toBe(String(thisYear() - 1)));
  });
});

describe('cache d’une heure', () => {
  it('ne redemande rien en revenant sur la page', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = open(client);
    await (await card(t.visitors)).findByText('120');
    await screen.findByRole('table', { name: t.heatmap });
    const first = calls.filter((call) => call.url.pathname.includes('/analytics/') && !call.url.pathname.endsWith('/status')).length;
    view.unmount();
    open(client);
    await (await card(t.visitors)).findByText('120');
    expect(calls.filter((call) => call.url.pathname.includes('/analytics/') && !call.url.pathname.endsWith('/status')).length).toBe(first);
  });
  it('garde une heure par défaut', async () => {
    const { parseAdminEnv } = await import('../src/config/env');
    expect(parseAdminEnv({ VITE_API_BASE_PATH: '/api/v1', VITE_DEFAULT_LOCALE: 'mg' })).toMatchObject({ analytics: { staleSeconds: 3600, outdatedHours: 36, statusPollSeconds: 3, yearsShown: 5, defaultYears: 3 } });
  });
});

describe('synchronisation', { timeout: 15_000 }, () => {
  it('n’est pas proposée sans le droit', async () => {
    open();
    await (await card(t.visitors)).findByText('120');
    expect(screen.queryByRole('button', { name: t.sync })).toBeNull();
  });
  it('dit que les données sont déjà fraîches', async () => {
    rights = { dashboard: { view: true, edit: true } };
    state.sync = () => HttpResponse.json({ data: { status: 'fresh', syncedAt: iso(0.2) } }, { status: 202 });
    open();
    fireEvent.click(await syncButton());
    expect(await screen.findByText(t.syncFresh)).toBeTruthy();
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1);
  });
  it('lance, attend la fin, puis recharge les chiffres', async () => {
    vi.stubEnv('VITE_ANALYTICS_STATUS_POLL_SECONDS', '1');
    rights = { dashboard: { view: true, edit: true } };
    open();
    await (await card(t.visitors)).findByText('120');
    const before = count('/overview');
    fireEvent.click(await syncButton());
    expect(await screen.findByText(t.syncStarted)).toBeTruthy();
    await waitFor(() => expect((screen.getByRole('button', { name: t.syncing }) as HTMLButtonElement).disabled).toBe(true));
    state.status = { configured: true, status: 'ok', syncedAt: iso(0), attemptedAt: iso(0) };
    expect(await screen.findByText(t.syncDone, {}, { timeout: 5000 })).toBeTruthy();
    await waitFor(() => expect(count('/overview')).toBeGreaterThan(before));
    expect((screen.getByRole('button', { name: t.sync }) as HTMLButtonElement).disabled).toBe(false);
  });
  it('signale un échec de GA4 sans erreur de page', async () => {
    vi.stubEnv('VITE_ANALYTICS_STATUS_POLL_SECONDS', '1');
    rights = { dashboard: { view: true, edit: true } };
    open();
    fireEvent.click(await syncButton());
    await screen.findByText(t.syncStarted);
    state.status = { configured: true, status: 'failed', syncedAt: iso(30), attemptedAt: iso(0), error: 'GA4_QUOTA' };
    expect(await screen.findByText(/échoué \(GA4_QUOTA\)/, {}, { timeout: 5000 })).toBeTruthy();
  });
  it('explique la limite de débit', async () => {
    rights = { dashboard: { view: true, edit: true } };
    state.sync = () => HttpResponse.json({ status: 429, code: 'RATE_LIMITED', requestId: 'r' }, { status: 429 });
    open();
    fireEvent.click(await syncButton());
    expect((await screen.findByRole('alert')).textContent).toMatch(/trop/i);
  });
  it('dit quand GA4 n’est pas configuré', async () => {
    rights = { dashboard: { view: true, edit: true } };
    state.sync = () => HttpResponse.json({ data: { status: 'not_configured' } }, { status: 202 });
    open();
    fireEvent.click(await syncButton());
    expect(await screen.findByText(t.syncNotConfigured)).toBeTruthy();
  });
});

describe('couverture des traductions', () => {
  it('n’est pas demandée sans le droit', async () => {
    open();
    await (await card(t.visitors)).findByText('120');
    expect(screen.queryByRole('heading', { name: t.coverage })).toBeNull();
    expect(count('/coverage')).toBe(0);
  });
  it('donne, par langue et type, le nombre approuvé, le total et le pourcentage', async () => {
    rights = { dashboard: { view: true }, fiteny: { view: true } };
    open();
    const section = (await screen.findByRole('heading', { name: t.coverage })).closest('section') as HTMLElement;
    expect(await within(section).findByText('1 / 2 (50 %)')).toBeTruthy();
    expect(within(section).getByText(/FR : 50 % approuvé/)).toBeTruthy();
    expect(within(section).getByRole('rowheader', { name: t.entity.person })).toBeTruthy();
  });
});
