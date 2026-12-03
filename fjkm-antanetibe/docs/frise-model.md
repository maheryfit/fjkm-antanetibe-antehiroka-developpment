# Modèle des frises

Toutes les frises (intégrées ou ajoutées dans « Fitantanana ») partagent le même modèle (`src/store.js`).

- **Frise** : `{ id, title, intro?, layout: "stage" | "list", categoryLabel, categories: [{id,label}] }`
- **Entrée** : `{ id, label, category, text, people: [idOlona], images: [{src, alt?, cap?, w?, h?}], facts: [[clé, valeur]] }`
- **Olona** : `{ id, name, role, when?, note?, photo? }`

Une seule page de détail (`entryPage`, route `#taona-<id>`) et un seul rendu d'accueil (`home-timelines.js`) servent toutes les frises.
Les frises intégrées sont dans `src/timelines-data.js` ; les ajouts sont gardés dans `localStorage` (`fjkm.custom.v1`) et exportables en JSON.
Les photos n'apparaissent jamais dans les frises d'accueil : seulement dans la page de détail de chaque entrée.

## Mpitandrina, olona, sampana

Le même principe vaut pour les autres listes (toutes servies par `src/store.js`) :

- **Mpitandrina** : `{ id, name, years, photo?: {src,cap?}, current? }`
- **Sampana** : `{ id (slug), code, name?, title, year, info, founded, blocks:[{h,p?,kv?,ul?,after?}], verses:[{text,ref?}], photos:[{src,cap?}] }`
- **Olona** : `group` choisit le groupe de la page « Olona » (sinon « Olona nampiana »).

Les éléments intégrés restent intacts : une correction faite dans « Fitantanana » est gardée à part (`edits["genre:id"]`) et peut être annulée (« Averina »).
