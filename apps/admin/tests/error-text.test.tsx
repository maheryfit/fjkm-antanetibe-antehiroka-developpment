import { loadMessages } from '@fjkm/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import { IntlProvider } from 'use-intl';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError } from '../src/api/client';
import { useErrorText } from '../src/api/error-text';

const fr = loadMessages('fr');
afterEach(cleanup);

function Shown({ error }: { error: unknown }) {
  return <p>{useErrorText()(error)}</p>;
}
const shown = (error: unknown) => {
  render(
    <IntlProvider locale="fr" messages={fr}>
      <Shown error={error} />
    </IntlProvider>,
  );
  return screen.getByRole('paragraph').textContent;
};

describe('texte d’une erreur', () => {
  it('donne la référence d’une panne du serveur', () => {
    const text = shown(new ApiError(500, 'INTERNAL_ERROR', { requestId: '01ABC' }));
    expect(text).toBe(`${fr.common.errors.INTERNAL_ERROR} ${fr.common.errorReference.replace('{id}', '01ABC')}`);
  });
  it('ne l’ajoute pas à un refus attendu', () => {
    expect(shown(new ApiError(403, 'FORBIDDEN', { requestId: '01ABC' }))).toBe(fr.common.errors.FORBIDDEN);
  });
});
