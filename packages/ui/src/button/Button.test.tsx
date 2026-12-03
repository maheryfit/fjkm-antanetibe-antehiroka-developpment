import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('en chargement, ignore le clic même avec disabled={false}', () => {
    const onClick = vi.fn();
    render(
      <Button loading disabled={false} onClick={onClick}>
        Tehirizo
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Tehirizo' });
    fireEvent.click(button);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(onClick).not.toHaveBeenCalled();
  });
  it('est de type button par défaut', () => {
    render(<Button>Foana</Button>);
    expect(screen.getByRole('button').getAttribute('type')).toBe('button');
  });
});
