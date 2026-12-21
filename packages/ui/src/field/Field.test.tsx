import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Field } from './Field';

describe('Field', () => {
  it('lie libellé, aide et erreur', () => {
    render(<Field label="Anarana" help="Anarana feno" error="Tsy maintsy fenoina" value="" onChange={() => {}} />);
    const input = screen.getByLabelText('Anarana');
    const described = (input.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
      .join(' ');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(described).toContain('Anarana feno');
    expect(described).toContain('Tsy maintsy fenoina');
  });
  it('affiche le compteur à partir de 80 % de maxLength', () => {
    const { rerender } = render(<Field label="Taona" maxLength={10} value="abcdefg" onChange={() => {}} />);
    expect(screen.queryByText('7/10')).toBeNull();
    rerender(<Field label="Taona" maxLength={10} value="abcdefgh" onChange={() => {}} />);
    expect(screen.queryByText('8/10')).not.toBeNull();
  });
  it('remonte la valeur saisie, aussi en zone de texte', () => {
    const onChange = vi.fn();
    render(<Field label="Famaritana" multiline value="" onChange={onChange} />);
    const area = screen.getByLabelText('Famaritana');
    fireEvent.change(area, { target: { value: 'Tantara' } });
    expect(area.tagName).toBe('TEXTAREA');
    expect(onChange).toHaveBeenCalledWith('Tantara');
  });
});
