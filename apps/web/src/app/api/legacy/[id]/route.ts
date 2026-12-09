import { CONTENT_TAGS, PUBLIC_PATHS, publicTimelineWithEntriesSchema } from '@fjkm/contracts';
import { LEGACY_ENTRIES } from '../../../../legacy/table';
import { PublicApiError, publicGet } from '../../../../lib/api';
import { siteLocales } from '../../../../lib/locales';
import { tagsOf } from '../../../../lib/tags';

// Adresse relative : l'hôte de la redirection n'est jamais tiré de la requête.
const redirect = (location: string, status: 307 | 308) => new Response(null, { status, headers: { Location: location } });

/** Ancien lien `#taona-<id>` du prototype : retrouve l'entrée dans la base et y envoie ; sinon, l'accueil. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const { languages, source } = await siteLocales();
  const wanted = new URL(request.url).searchParams.get('lang');
  const locale = languages.find((language) => language.code === wanted)?.code ?? source;
  const target = Object.hasOwn(LEGACY_ENTRIES, id) ? LEGACY_ENTRIES[id] : undefined;
  if (target) {
    try {
      // La table décrit les textes d'origine : on cherche dans la langue source.
      const { data } = await publicGet(`/timelines/${target.timeline}`, publicTimelineWithEntriesSchema, {
        locale: source,
        tags: tagsOf(CONTENT_TAGS.timeline(target.timeline), source),
      });
      const found = data.entries.find((entry) => entry.label === target.label && entry.text.startsWith(target.start));
      if (found) return redirect(`/${locale}${PUBLIC_PATHS.timelines[target.timeline]}/${found.id}`, 308);
    } catch (error) {
      // API indisponible : un ancien lien mène à l'accueil plutôt qu'à une erreur.
      if (!(error instanceof PublicApiError)) throw error;
    }
  }
  return redirect(`/${locale}`, 307);
}
