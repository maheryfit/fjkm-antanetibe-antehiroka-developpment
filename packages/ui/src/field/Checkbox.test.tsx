import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';
import { Field } from './Field';

describe('Checkbox et champs typés', () => {
  it('nomme la case et remonte son état', () => {
    const onChange = vi.fn();
    render(<Checkbox label="Tsarovy ahy" checked={false} onChange={onChange} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Tsarovy ahy' }));
    expect(onChange).toHaveBeenCalledWith(true);
  });
  it('transmet le mode de saisie', () => {
    render(<Field label="Taona" inputMode="numeric" value="" onChange={() => {}} />);
    expect(screen.getByLabelText('Taona').getAttribute('inputmode')).toBe('numeric');
  });
  it('transmet le type, la saisie automatique et la référence', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Field label="Teny miafina" type="password" autoComplete="current-password" inputRef={ref} value="" onChange={() => {}} />);
    expect(ref.current?.type).toBe('password');
    expect(ref.current?.getAttribute('autocomplete')).toBe('current-password');
  });
});
