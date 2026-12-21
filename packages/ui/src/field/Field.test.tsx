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
  it('un champ numérique porte ses bornes et ne change pas de valeur à la molette', () => {
    render(<Field label="Taona" type="number" min={1500} max={2100} step={1} value="1873" onChange={() => {}} />);
    const input = screen.getByLabelText('Taona') as HTMLInputElement;
    expect([input.type, input.min, input.max, input.step]).toEqual(['number', '1500', '2100', '1']);
    input.focus();
    expect(document.activeElement).toBe(input);
    fireEvent.wheel(input);
    expect(document.activeElement).not.toBe(input);
  });
  it('les bornes ne s’appliquent qu’aux champs numériques', () => {
    render(<Field label="Anarana" min={1} max={2} step={3} value="" onChange={() => {}} />);
    const input = screen.getByLabelText('Anarana');
    expect(input.getAttribute('min')).toBeNull();
    expect(input.getAttribute('max')).toBeNull();
  });
});
