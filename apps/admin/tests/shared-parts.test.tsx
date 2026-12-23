import { loadMessages } from '@fjkm/i18n';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'use-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/api/client';
import { FormFailure, SaveActions } from '../src/features/FormParts';
import { QueryStatus } from '../src/features/QueryStatus';
import { useAttempt } from '../src/features/useAttempt';
import { usePagedFilters } from '../src/features/usePagedFilters';

const fr = loadMessages('fr');
afterEach(cleanup);

const shown = (node: ReactNode) =>
  render(
    <IntlProvider locale="fr" messages={fr}>
      {node}
    </IntlProvider>,
  );

describe('usePagedFilters', () => {
  const initial = { q: '', page: 1, pageSize: 20 };

  it('change un filtre en revenant à la première page', () => {
    const { result } = renderHook(() => usePagedFilters(initial));
    act(() => result.current.setFilters({ ...result.current.filters, page: 3 }));
    act(() => result.current.change({ q: 'rak' }));
    expect(result.current.filters).toEqual({ q: 'rak', page: 1, pageSize: 20 });
  });

  it('donne au pied de page le total, les pages et les actions de changement', () => {
    const { result } = renderHook(() => usePagedFilters(initial));
    const paging = result.current.paging({ total: 42, totalPages: 3 });
    expect(paging).toMatchObject({ page: 1, pageSize: 20, total: 42, totalPages: 3 });
    act(() => paging.onPage(2));
    expect(result.current.filters.page).toBe(2);
    act(() => result.current.paging(undefined).onPageSize(50));
    expect(result.current.filters).toMatchObject({ page: 1, pageSize: 50 });
  });

  it('sans réponse de l’API, la liste est vide sur une seule page', () => {
    const { result } = renderHook(() => usePagedFilters(initial));
    expect(result.current.paging(undefined)).toMatchObject({ total: 0, totalPages: 1 });
  });
});

describe('useAttempt', () => {
  it('retient l’échec, l’efface à l’essai suivant et prévient toujours l’appelant', async () => {
    const settled = vi.fn();
    const { result } = renderHook(() => useAttempt(settled));
    await act(() => result.current.attempt(() => Promise.reject(new Error('échec'))));
    expect(result.current.failure).toBeInstanceOf(Error);
    await act(() => result.current.attempt(() => Promise.resolve()));
    expect(result.current.failure).toBeUndefined();
    expect(settled).toHaveBeenCalledTimes(2);
  });
});

describe('QueryStatus', () => {
  it('affiche l’échec avec « Réessayer », puis le chargement', () => {
    const onRetry = vi.fn();
    shown(<QueryStatus error={new ApiError(500, 'INTERNAL_ERROR')} pending onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe(fr.common.loading);
    fireEvent.click(screen.getByRole('button', { name: fr.common.error.retry }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('sans échec ni chargement, n’affiche rien ; sans onRetry, pas de bouton', () => {
    const { container } = shown(<QueryStatus pending={false} />);
    expect(container.textContent).toBe('');
    cleanup();
    shown(<QueryStatus error={new Error('x')} pending={false} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('éléments communs des formulaires', () => {
  it('propose « Recharger » seulement en cas de conflit de version', () => {
    const onReload = vi.fn();
    shown(<FormFailure failure={new Error('x')} conflict={false} onReload={onReload} />);
    expect(screen.queryByRole('button', { name: fr.admin.form.reload })).toBeNull();
    cleanup();
    shown(<FormFailure failure={new Error('x')} conflict onReload={onReload} />);
    fireEvent.click(screen.getByRole('button', { name: fr.admin.form.reload }));
    expect(onReload).toHaveBeenCalledOnce();
  });

  it('sans échec, aucune alerte', () => {
    const { container } = shown(<FormFailure failure={undefined} conflict={false} onReload={vi.fn()} />);
    expect(container.textContent).toBe('');
  });

  it('le bouton Enregistrer valide le formulaire', () => {
    shown(
      <form>
        <SaveActions busy={false} />
      </form>,
    );
    expect((screen.getByRole('button', { name: fr.admin.form.save }) as HTMLButtonElement).type).toBe('submit');
  });
});
