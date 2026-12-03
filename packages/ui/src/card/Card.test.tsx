import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Card } from './Card';

describe('Card', () => {
  it('rend ses enfants', () => {
    render(<Card>Votoatiny</Card>);
    expect(screen.queryByText('Votoatiny')).not.toBeNull();
  });
});
