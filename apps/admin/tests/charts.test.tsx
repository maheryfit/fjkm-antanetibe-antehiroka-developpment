import { loadMessages } from '@fjkm/i18n';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { IntlProvider } from 'use-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Cfg {
  type: string;
  data: { labels: string[]; datasets: { label: string; data: number[]; backgroundColor: string | string[]; borderColor: string }[] };
  options: { animation?: false; scales: { x: { display: boolean } }; plugins: { legend: { display: boolean } } };
}
const made = vi.hoisted(() => [] as { config: Cfg; destroy: ReturnType<typeof vi.fn> }[]);
vi.mock('chart.js', () => {
  class Chart {
    static register = vi.fn();
    destroy = vi.fn();
    constructor(_canvas: unknown, readonly config: Cfg) {
      made.push({ config, destroy: this.destroy });
    }
  }
  const element = vi.fn();
  return { Chart, ArcElement: element, BarElement: element, LineElement: element, PointElement: element, CategoryScale: element, LinearScale: element, DoughnutController: element, BarController: element, LineController: element, Tooltip: element, Legend: element, Filler: element };
});

import { Bars } from '../src/features/dashboard/charts/Bars';
import { Donut } from '../src/features/dashboard/charts/Donut';
import { Heatmap } from '../src/features/dashboard/charts/Heatmap';
import { Sparkline } from '../src/features/dashboard/charts/Sparkline';

const fr = loadMessages('fr');
const t = fr.admin.dashboard;
const wrap = (ui: React.ReactElement, locale = 'fr') => {
  const messages = loadMessages(locale as 'fr');
  return render(<IntlProvider locale={locale} messages={{ admin: messages.admin, common: messages.common }}>{ui}</IntlProvider>);
};
const root = document.documentElement;
const tokens: Record<string, string> = { '--chart-1': 'rgb(1, 1, 1)', '--chart-2': 'rgb(2, 2, 2)', '--chart-3': 'rgb(3, 3, 3)', '--chart-4': 'rgb(4, 4, 4)', '--chart-5': 'rgb(5, 5, 5)', '--chart-6': 'rgb(6, 6, 6)', '--chart-other': 'rgb(9, 9, 9)' };

beforeEach(() => {
  made.length = 0;
  for (const [name, value] of Object.entries(tokens)) root.style.setProperty(name, value);
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  for (const name of Object.keys(tokens)) root.style.removeProperty(name);
});

const countries = [{ label: 'Madagascar', value: 50 }, { label: 'France', value: 20 }, { label: t.other, value: 5, other: true }];

describe('anneau', () => {
  it('lit ses couleurs des jetons, « autres » sur son jeton dédié', () => {
    wrap(<Donut label="Pays" items={countries} />);
    expect(made[0]?.config.type).toBe('doughnut');
    expect(made[0]?.config.data.labels).toEqual(['Madagascar', 'France', t.other]);
    expect(made[0]?.config.data.datasets[0]?.data).toEqual([50, 20, 5]);
    expect(made[0]?.config.data.datasets[0]?.backgroundColor).toEqual(['rgb(1, 1, 1)', 'rgb(2, 2, 2)', 'rgb(9, 9, 9)']);
  });
  it('suit un jeton qui change : aucune couleur écrite en dur', () => {
    root.style.setProperty('--chart-1', 'rgb(200, 0, 0)');
    wrap(<Donut label="Pays" items={countries} />);
    expect(made[0]?.config.data.datasets[0]?.backgroundColor?.[0]).toBe('rgb(200, 0, 0)');
  });
  it('offre le même contenu en tableau, au clic', () => {
    wrap(<Donut label="Pays" items={countries} />);
    expect(screen.queryByRole('table')).toBeNull();
    const toggle = screen.getByRole('button', { name: t.showTable });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    const table = screen.getByRole('table', { name: 'Pays' });
    expect(within(table).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent))).toEqual([['Madagascar', '50'], ['France', '20'], [t.other, '5']]);
    expect(screen.getByRole('button', { name: t.showChart }).getAttribute('aria-pressed')).toBe('true');
  });
  it('décrit le graphique aux lecteurs d’écran', () => {
    wrap(<Donut label="Pays" items={countries} />);
    expect(screen.getByRole('img', { name: /Pays.*Madagascar.*50/ })).toBeTruthy();
  });
  it('détruit le graphique au démontage', () => {
    const view = wrap(<Donut label="Pays" items={countries} />);
    view.unmount();
    expect(made[0]?.destroy).toHaveBeenCalledTimes(1);
  });
  it('ne crée rien quand il n’y a pas de données', () => {
    wrap(<Donut label="Pays" items={[]} />);
    expect(made).toHaveLength(0);
    expect(screen.getByText(t.noData)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.showTable })).toBeNull();
  });
  it('coupe les animations quand la personne les réduit', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    wrap(<Donut label="Pays" items={countries} />);
    expect(made[0]?.config.options.animation).toBe(false);
  });
  it('anime sinon', () => {
    wrap(<Donut label="Pays" items={countries} />);
    expect(made[0]?.config.options.animation).not.toBe(false);
  });
});

describe('histogramme par année', () => {
  const values = { '2025': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], '2026': [0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 6, 7] };
  it('trace une série par année avec ses douze mois dans la langue de l’interface', () => {
    wrap(<Bars label="Visiteurs" years={[2025, 2026]} values={values} />);
    const config = made[0]?.config;
    expect(config?.type).toBe('bar');
    expect(config?.data.labels).toHaveLength(12);
    expect(config?.data.labels[0]).toMatch(/janv/i);
    expect(config?.data.datasets.map((set) => set.label)).toEqual(['2025', '2026']);
  });
  it('garde la couleur d’une année quand on filtre les autres', () => {
    const view = wrap(<Bars label="Visiteurs" years={[2025, 2026]} values={values} />);
    const both = made[0]?.config.data.datasets.map((set) => set.backgroundColor);
    view.unmount();
    wrap(<Bars label="Visiteurs" years={[2026]} values={values} />);
    expect(made.at(-1)?.config.data.datasets[0]?.backgroundColor).toBe(both?.[1]);
  });
  it('donne un tableau année × mois', () => {
    wrap(<Bars label="Visiteurs" years={[2025, 2026]} values={values} />);
    fireEvent.click(screen.getByRole('button', { name: t.showTable }));
    const rows = within(screen.getByRole('table', { name: 'Visiteurs' })).getAllByRole('row');
    expect(rows).toHaveLength(13);
    expect(within(rows[10] as HTMLElement).getAllByRole('cell').map((cell) => cell.textContent)).toEqual([expect.any(String), '10', '5']);
  });
  it('est vide sans année', () => {
    wrap(<Bars label="Visiteurs" years={[]} values={{}} />);
    expect(made).toHaveLength(0);
    expect(screen.getByText(t.noData)).toBeTruthy();
  });
});

describe('carte de chaleur', () => {
  const rows = [{ name: '/olona', days: [10, 0, 0, 0, 0, 0, 4] }, { name: '/', days: [0, 0, 0, 7, 0, 0, 0] }];
  it('imprime la valeur dans chaque case, lundi en premier', () => {
    wrap(<Heatmap label="Pages" rows={rows} />);
    const table = screen.getByRole('table', { name: 'Pages' });
    const head = within(table).getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(head[1]).toMatch(/lun/i);
    expect(head[7]).toMatch(/dim/i);
    const first = within(within(table).getAllByRole('row')[1] as HTMLElement).getAllByRole('cell').map((cell) => cell.textContent);
    expect(first).toEqual(['10', '0', '0', '0', '0', '0', '4']);
  });
  it('nuance les cases avec un jeton, jamais une couleur écrite', () => {
    wrap(<Heatmap label="Pages" rows={rows} />);
    const cell = within(screen.getByRole('table')).getAllByRole('cell')[0] as HTMLElement;
    expect(cell.style.getPropertyValue('--weight')).toBe('1');
    expect((within(screen.getByRole('table')).getAllByRole('cell')[1] as HTMLElement).style.getPropertyValue('--weight')).toBe('0');
  });
  it('n’échoue pas quand tout vaut zéro', () => {
    wrap(<Heatmap label="Pages" rows={[{ name: '/', days: [0, 0, 0, 0, 0, 0, 0] }]} />);
    expect((within(screen.getByRole('table')).getAllByRole('cell')[0] as HTMLElement).style.getPropertyValue('--weight')).toBe('0');
  });
  it('est vide sans page', () => {
    wrap(<Heatmap label="Pages" rows={[]} />);
    expect(screen.getByText(t.noData)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('courbe de carte', () => {
  it('trace une ligne sans axes ni légende, décrite en texte', () => {
    wrap(<Sparkline label="Visiteurs, six mois" values={[1, 2, 3, 4, 5, 6]} />);
    const config = made[0]?.config;
    expect(config?.type).toBe('line');
    expect(config?.options.scales.x.display).toBe(false);
    expect(config?.options.plugins.legend.display).toBe(false);
    expect(screen.getByRole('img', { name: /Visiteurs, six mois.*1.*6/ })).toBeTruthy();
    expect(config?.data.datasets[0]?.borderColor).toBe('rgb(1, 1, 1)');
  });
});
