/**
 * Traductions du contenu historique, écrites à partir du malgache (langue source) par l'assistant : elles sont chargées à
 * l'état « machine » (à relire) et ne deviennent publiques qu'après approbation par une personne.
 * Ces fichiers amorcent une base vide ; ensuite la base (écran « Traductions » du back office) fait foi.
 * Les noms propres (FJKM, Antanetibe Fitiavana, personnes, lieux) ne sont pas traduits.
 */
export type Fields = Record<string, unknown>;

/** Une fiche : ses champs traduits par code de langue (la liste des langues vient de la table `languages`, pas d'ici). */
export type Translated = Record<string, Fields>;

/** Clé naturelle de la fiche source (slug, numéro, `frise#rang`) → traductions. */
export type TranslationSet = Record<string, Translated>;
