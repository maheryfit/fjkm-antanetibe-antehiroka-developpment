// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadMessages } from '@fjkm/i18n';
import { DetailPage } from '../../src/components/Detail';
import { breadcrumbLd } from '../../src/lib/seo';
import { stubEnv, testEnv } from '../helpers';
import { renderIn } from './render';

beforeEach(() => stubEnv(testEnv('http://api.test')));
afterEach(() => vi.unstubAllEnvs());

describe('fil d’Ariane des moteurs de recherche', () => {
  it('donne une adresse absolue par niveau, dans la langue de la page', () => {
    expect(
      breadcrumbLd('mg', [
        { name: 'Accueil', path: '/' },
        { name: 'Olona', path: '/olona' },
      ]),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Accueil', item: 'http://web.test/mg' },
        { '@type': 'ListItem', position: 2, name: 'Olona', item: 'http://web.test/mg/olona' },
      ],
    });
  });

  it('une page de détail déclare accueil, rubrique et page ; sans fil, aucune donnée structurée', () => {
    const { container } = renderIn(
      'fr',
      <DetailPage
        title="Pasteur"
        crumbs={[
          { name: 'Personnes', path: '/olona' },
          { name: 'Pasteur', path: '/olona/pasteur' },
        ]}
      >
        <p>texte</p>
      </DetailPage>,
    );
    const data = JSON.parse(container.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}');
    expect(data.itemListElement.map((item: { name: string }) => item.name)).toEqual([
      loadMessages('fr').common.appName,
      'Personnes',
      'Pasteur',
    ]);
    expect(data.itemListElement[2].item).toBe('http://web.test/fr/olona/pasteur');
    expect(data.itemListElement.map((item: { position: number }) => item.position)).toEqual([1, 2, 3]);
  });

  it('sans fil d’Ariane, aucune donnée structurée', () => {
    const { container } = renderIn('fr', <DetailPage title="Pasteur">texte</DetailPage>);
    expect(container.querySelector('script[type="application/ld+json"]')).toBeNull();
  });
});
