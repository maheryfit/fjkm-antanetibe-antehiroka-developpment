import { publicSiteSchema } from '@fjkm/contracts';
import { cache } from 'react';
import { publicGet } from '../lib/api';
import { LANDING_TAGS, tagsOf } from '../lib/tags';

/** Profil et textes fixes du site, lus une fois par rendu (accueil, jubilés, pied de page). */
export const readSite = cache((locale: string) => publicGet('/site', publicSiteSchema, { locale, tags: tagsOf(LANDING_TAGS.site, locale) }));
