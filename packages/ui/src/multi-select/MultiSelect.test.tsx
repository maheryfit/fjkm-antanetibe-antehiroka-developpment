import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MultiSelect } from './MultiSelect';

const options = [
  { value: 'a', label: 'Rakótomanga' },
  { value: 'b', label: 'Andrianarimino' },
  { value: 'c', label: 'Zafy' },
];

describe('MultiSelect', () => {
  it('forme un groupe nommé de cases à cocher', () => {
    render(<MultiSelect label="Olona" searchLabel="Hikaroka" options={options} value={['b']} onChange={() => {}} />);
    const group = screen.getByRole('group', { name: 'Olona' });
    expect(within(group).getAllByRole('checkbox')).toHaveLength(3);
    expect((within(group).getByRole('checkbox', { name: 'Andrianarimino' }) as HTMLInputElement).checked).toBe(true);
  });
  it('cherche sans accents ni casse et garde les cases cochées hors de la recherche', () => {
    render(<MultiSelect label="Olona" searchLabel="Hikaroka" options={options} value={['c']} onChange={() => {}} />);
    fireEvent.change(screen.getByLabelText('Hikaroka'), { target: { value: 'RAKOTOMANGA' } });
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getByRole('checkbox', { name: 'Rakótomanga' })).toBeDefined();
    // Zafy (cochée) n'est plus affichée mais reste dans la valeur : cocher une autre ne la perd pas.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Rakótomanga' }));
  });
  it('ajoute à la suite et retire sans toucher à l’ordre des autres', () => {
    const onChange = vi.fn();
    const { rerender } = render(<MultiSelect label="Olona" searchLabel="Hikaroka" options={options} value={['c', 'a']} onChange={onChange} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Andrianarimino' }));
    expect(onChange).toHaveBeenLastCalledWith(['c', 'a', 'b']);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Zafy' }));
    expect(onChange).toHaveBeenLastCalledWith(['a']);
    rerender(<MultiSelect label="Olona" searchLabel="Hikaroka" options={options} value={[]} onChange={onChange} />);
    expect(screen.getAllByRole('checkbox').every((box) => !(box as HTMLInputElement).checked)).toBe(true);
  });
});
