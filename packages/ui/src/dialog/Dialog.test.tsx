import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ResponsiveTable } from '../table/ResponsiveTable';
import { Toaster, useToast } from '../toast/Toaster';
import { ConfirmDialog, Sheet } from './Dialog';

describe('Sheet et ConfirmDialog', () => {
  it('prend le focus sur le premier champ, ferme à Échap et rend le focus', () => {
    const opener = document.body.appendChild(document.createElement('button'));
    opener.focus();
    const onClose = vi.fn();
    const view = render(
      <Sheet title="Fiche" closeLabel="Fermer" onClose={onClose}>
        <input aria-label="Nom" />
      </Sheet>,
    );
    expect(document.activeElement).toBe(screen.getByLabelText('Nom'));
    fireEvent(screen.getByRole('dialog', { name: 'Fiche' }), new Event('cancel', { cancelable: true }));
    expect(onClose).toHaveBeenCalledOnce();
    view.unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });
  it('met le focus sur Annuler pour une action destructrice', () => {
    const onConfirm = vi.fn();
    render(<ConfirmDialog title="Supprimer ?" text="Définitif" confirmLabel="Supprimer" cancelLabel="Annuler" onConfirm={onConfirm} onCancel={() => {}} />);
    expect(document.activeElement?.textContent).toBe('Annuler');
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

describe('ResponsiveTable', () => {
  it('annonce le tri et le demande à l’inverse', () => {
    const onSort = vi.fn();
    render(
      <ResponsiveTable
        caption="Personnes"
        columns={[{ key: 'name', header: 'Nom', sortKey: 'name', cell: (row: { id: string }) => row.id }]}
        rows={[{ id: 'a' }]}
        rowKey={(row) => row.id}
        sort="name"
        onSort={onSort}
      />,
    );
    expect(screen.getByRole('columnheader').getAttribute('aria-sort')).toBe('ascending');
    fireEvent.click(screen.getByRole('button', { name: 'Nom' }));
    expect(onSort).toHaveBeenCalledWith('-name');
    expect(screen.getByRole('cell').getAttribute('data-label')).toBe('Nom');
  });
});

describe('Toaster', () => {
  function Trigger({ run }: { run?: () => void }) {
    const toast = useToast();
    return (
      <button type="button" onClick={() => toast({ text: 'Supprimé', ...(run && { action: { label: 'Annuler', run } }) })}>
        go
      </button>
    );
  }
  it('disparaît après 5 s, 8 s avec une action, et attend tant qu’on le survole', () => {
    vi.useFakeTimers();
    const run = vi.fn();
    render(
      <Toaster closeLabel="Fermer">
        <Trigger run={run} />
      </Toaster>,
    );
    fireEvent.click(screen.getByText('go'));
    act(() => vi.advanceTimersByTime(7000));
    fireEvent.mouseEnter(screen.getByText('Supprimé'));
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.queryByText('Supprimé')).not.toBeNull();
    fireEvent.mouseLeave(screen.getByText('Supprimé'));
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.queryByText('Supprimé')).toBeNull();
    fireEvent.click(screen.getByText('go'));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(run).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});
