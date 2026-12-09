import { jsonLdText } from '../lib/seo';

/** Données structurées de la page. Le contenu est du JSON échappé (voir `jsonLdText`), jamais du HTML saisi. */
export function JsonLd({ data }: { data: unknown }) {
  // eslint-disable-next-line no-restricted-syntax -- exception accordée le 2026-12-08 : React échapperait les guillemets du JSON ; jsonLdText neutralise <, >, & (testé).
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />;
}
