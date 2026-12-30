import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Skeleton } from './Skeleton';

describe('Skeleton', () => {
  it('annonce le chargement aux lecteurs d’écran et dessine des blocs', () => {
    const { container } = render(<Skeleton label="Chargement…" />);
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText('Chargement…')).not.toBeNull();
    expect(container.querySelectorAll('[aria-hidden="true"] > span')).toHaveLength(3);
  });

  it('dessine plus de blocs pour une liste en lignes', () => {
    const { container } = render(<Skeleton label="Chargement…" variant="table" />);
    expect(container.querySelectorAll('[aria-hidden="true"] > span')).toHaveLength(6);
  });
});
