import { loadMessages } from '@fjkm/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'use-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ColumnFilters, filled, type FilterSpec } from '../src/features/ColumnFilters';
import { Pagination } from '../src/features/Pagination';

const fr = loadMessages('fr');
const f = fr.admin.filters;
const p = fr.admin.pagination;
afterEach(cleanup);

const shown = (node: ReactNode) =>
  render(
    <IntlProvider locale="fr" messages={fr}>
      {node}
    </IntlProvider>,
  );

const specs: FilterSpec[] = [
  { param: 'filter[name]', label: 'Nom' },
  { param: 'filter[yearFrom]', label: f.yearFrom, type: 'year' },
  { param: 'from', label: f.from, type: 'date' },
  { param: 'filter[type]', label: 'Type', type: 'select', options: [{ value: 'church', label: 'Temple' }] },
];

describe('filtres par colonne', () => {
  it('n’envoie que les filtres remplis, et une année seulement une fois entière', () => {
    expect(filled(specs, { 'filter[name]': 'rak', 'filter[yearFrom]': '19', from: '', 'filter[type]': 'church' })).toEqual({ 'filter[name]': 'rak', 'filter[type]': 'church' });
    expect(filled(specs, { 'filter[yearFrom]': '1957' })).toEqual({ 'filter[yearFrom]': '1957' });
  });

  it('rend un champ par colonne et permet de tout effacer', () => {
    const onChange = vi.fn();
    const onReset = vi.fn();
    shown(<ColumnFilters specs={specs} values={{ 'filter[name]': 'rak' }} onChange={onChange} onReset={onReset} />);
    fireEvent.change(screen.getByLabelText(f.from), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'church' } });
    expect(onChange.mock.calls).toEqual([['from', '2026-12-01'], ['filter[type]', 'church']]);
    expect((screen.getByLabelText(f.from) as HTMLInputElement).type).toBe('date');
    fireEvent.click(screen.getByRole('button', { name: f.reset }));
    expect(onReset).toHaveBeenCalled();
  });
});

describe('pagination', () => {
  it('annonce le total, change de page et de taille', () => {
    const onPage = vi.fn();
    const onPageSize = vi.fn();
    shown(<Pagination page={2} totalPages={3} total={45} pageSize={20} onPage={onPage} onPageSize={onPageSize} />);
    expect(screen.getByText('45 résultats')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: p.next }));
    fireEvent.click(screen.getByRole('button', { name: p.previous }));
    fireEvent.change(screen.getByLabelText(p.size), { target: { value: '50' } });
    expect([onPage.mock.calls, onPageSize.mock.calls]).toEqual([[[3], [1]], [[50]]]);
  });
});
