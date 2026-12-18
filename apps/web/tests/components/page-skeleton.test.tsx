// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { loadMessages } from '@fjkm/i18n';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { PageSkeleton } from '../../src/components/PageSkeleton';

function page(variant: 'home' | 'detail') {
  const { common } = loadMessages('fr');
  return render(
    <NextIntlClientProvider locale="fr" messages={{ common }} timeZone="Indian/Antananarivo">
      <PageSkeleton variant={variant} />
    </NextIntlClientProvider>,
  );
}

describe('squelette de la page en attente', () => {
  it('garde la place du contenu et annonce le chargement aux lecteurs d’écran sans ajouter de « status »', () => {
    const { container } = page('detail');
    expect(screen.getByRole('main').getAttribute('aria-busy')).toBe('true');
    // Pas de rôle « status » : l'écran de chargement du site l'est déjà, et deux « status » rendraient la page ambiguë.
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText(loadMessages('fr').common.loading).getAttribute('aria-live')).toBe('polite');
    expect(container.querySelectorAll('.sk').length).toBeGreaterThan(4);
  });
  it('cache les blocs décoratifs aux lecteurs d’écran', () => {
    const { container } = page('home');
    for (const block of container.querySelectorAll('.sk')) expect(block.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
