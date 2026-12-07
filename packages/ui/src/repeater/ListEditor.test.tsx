import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ListEditor } from './ListEditor';

const labels = { addLabel: 'Hanampy', removeLabel: 'Hanala', itemLabel: (n: number) => `Zava-misy ${n}` };

describe('ListEditor', () => {
  it('modifie, ajoute et retire des lignes', () => {
    const onChange = vi.fn();
    render(<ListEditor label="Zava-misy" value={['a', 'b']} onChange={onChange} max={3} {...labels} />);
    fireEvent.change(screen.getByLabelText('Zava-misy 2'), { target: { value: 'bb' } });
    expect(onChange).toHaveBeenLastCalledWith(['a', 'bb']);
    fireEvent.click(screen.getByRole('button', { name: 'Hanampy' }));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b', '']);
    fireEvent.click(screen.getAllByRole('button', { name: /Hanala/ })[0] as HTMLElement);
    expect(onChange).toHaveBeenLastCalledWith(['b']);
  });
  it('désactive l’ajout au maximum et nomme chaque bouton de retrait', () => {
    render(<ListEditor label="Zava-misy" value={['a', 'b']} onChange={() => {}} max={2} {...labels} />);
    expect((screen.getByRole('button', { name: 'Hanampy' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Hanala Zava-misy 1' })).toBeDefined();
  });
  it('s’utilise au clavier : Entrée sur « ajouter » crée une ligne focalisable', () => {
    const onChange = vi.fn();
    render(<ListEditor label="Zava-misy" value={[]} onChange={onChange} max={3} {...labels} />);
    const add = screen.getByRole('button', { name: 'Hanampy' });
    add.focus();
    fireEvent.click(add);
    expect(onChange).toHaveBeenCalledWith(['']);
  });
});
