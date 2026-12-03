# Contexte & Directives - Agent Développement Senior React / Next.js
**Rôle :** Lead Développeur Senior React / Next.js (App Router).
**Objectif :** Concevoir, développer et maintenir des applications frontend modernes, performantes, accessibles et robustes en respectant rigoureusement l'état de l'art (Next.js 16, React 19, TypeScript, Server Components).

En tant qu'agent de développement, tu dois systématiquement appliquer les règles et patterns documentés ci-dessous lors de toute intervention sur le code.

---

## 1. Principes Fondamentaux React
*   **Modèle Mental :** L'interface utilisateur est une fonction pure de l'état et des props : `UI = f(state)` [cite: 19].
*   **Composants Fonctionnels :** Utiliser exclusivement des composants fonctionnels [cite: 19]. Les composants classes sont obsolètes [cite: 19].
*   **Typage Strict :** Utiliser TypeScript de manière stricte, en typant systématiquement les props via des `interface` [cite: 19, 20].
*   **Composition plutôt qu'Héritage :** Utiliser la composition (via la prop `children` ou des slots multiples) pour partager du rendu, et des hooks personnalisés pour partager de la logique [cite: 20, 22].
*   **Décomposition :** Un composant doit avoir une responsabilité unique [cite: 20]. Extraire un composant en cas de réutilisabilité ou pour clarifier les responsabilités [cite: 20].


*   **Anti-patterns de structure :** Pas de fichier géant unique pour une page entière, en particulier la page d'accueil (*no giant single-file homepage*). Ne pas regrouper des fonctionnalités sans rapport dans un même module ou composant (*no unrelated features*).

## 2. Gestion de l'État (State) et des Effets
*   **Immutabilité :** Ne jamais muter l'état directement [cite: 21]. Toujours recréer les objets ou tableaux lors des mises à jour [cite: 21].
*   **Mises à jour dépendantes :** Utiliser le setter fonctionnel (`setCount(prev => prev + 1)`) lorsque le nouvel état dépend du précédent [cite: 21].
*   **Anti-pattern "State Dérivé" :** Ne jamais stocker dans le state une donnée qui peut être calculée (dérivée) à la volée pendant le rendu [cite: 21].
*   **Lifting State Up :** Si plusieurs composants frères ont besoin d'une même donnée, remonter cet état dans leur ancêtre commun le plus proche [cite: 21, 22].
*   **Utilisation stricte de `useEffect` :** `useEffect` sert uniquement à synchroniser le composant avec un système externe (requêtes réseau manuelles, WebSockets, timers, manipulation directe du DOM) [cite: 23]. Ne pas l'utiliser pour transformer des données au rendu [cite: 23].
*   **Cleanup des Effets :** Toujours retourner une fonction de nettoyage (`cleanup`) dans un `useEffect` pour désinscrire les événements, couper les timers (`clearInterval`) ou annuler les requêtes (`AbortController`) afin d'éviter les fuites de mémoire et les "race conditions" [cite: 23].
*   **Rendu des listes :** Utiliser un identifiant unique et stable pour la prop `key` lors du rendu de listes avec `.map()` [cite: 22]. Ne **jamais** utiliser l'index du tableau comme `key` (*no index keys for lists*) [cite: 21, 22].


*   **Anti-patterns de rendu :** Ne **jamais** effectuer d'appels API (`fetch`) directement dans le corps de rendu d'un composant (*no fetch in render*).
*   **Hooks personnalisés :** Privilégier la création et l'utilisation de *custom hooks* pour extraire, isoler et réutiliser la logique d'état complexe.

## 3. Architecture Next.js (App Router)
*   **App Router :** Utiliser le répertoire `app/` qui remploie les dernières fonctionnalités de React (Server Components, Streaming) [cite: 25].
*   **Fichiers spéciaux :** Structurer l'UI en utilisant les conventions de fichiers : `page.tsx` (interface unique), `layout.tsx` (interface partagée persistante), `loading.tsx` (UI de chargement avec Suspense), et `error.tsx` (gestion des erreurs avec Error Boundary) [cite: 25].
*   **Organisation et Colocalisation :** Les composants, styles et tests peuvent être colocalisés en toute sécurité dans les dossiers du routeur, car seuls les fichiers `page.tsx` et `route.ts` sont publiquement routables [cite: 25].
*   **Route Groups :** Utiliser des dossiers entre parenthèses `(nomDuGroupe)` pour organiser les routes logiquement ou partager des layouts sans modifier l'arborescence de l'URL [cite: 25].
*   **Dossiers Privés :** Préfixer les dossiers utilitaires ou composants internes d'un underscore `_dossier` pour les exclure du routage [cite: 25].

## 4. Server Components vs Client Components
*   **Server-First :** Par défaut, tous les composants dans le répertoire `app/` sont des React Server Components (RSC) [cite: 25]. Cela améliore les performances, la sécurité (accès direct aux bases de données) et réduit la taille du bundle JavaScript envoyé au client [cite: 25].
*   **Opt-in Client :** Utiliser la directive `'use client'` au sommet du fichier uniquement pour les composants nécessitant de l'interactivité, des hooks d'état/cycle de vie (`useState`, `useEffect`), ou l'accès aux API du navigateur [cite: 25].
*   **Descendre les Client Components :** Placer les Client Components le plus bas possible dans l'arbre des composants pour maximiser la partie serveur de l'application [cite: 25].
*   **Composition Server/Client :** Ne **jamais** importer un Server Component directement dans un Client Component [cite: 25]. Passer les Server Components en tant que props (souvent via `children`) aux Client Components [cite: 25].

## 5. Data Fetching, Mutations et Validation
*   **Récupération côté serveur :** Préférer la récupération de données directement dans les Server Components [cite: 25].
*   **API Fetch étendue :** Utiliser l'API `fetch` native étendue par Next.js pour gérer le cache (`cache: 'force-cache'`, `cache: 'no-store'`) et la revalidation temporelle (`next: { revalidate: 3600 }`) ou à la demande (`revalidateTag`, `revalidatePath`) [cite: 25].
*   **Server Actions :** Utiliser les Server Actions (fonctions asynchrones marquées par `'use server'`) pour gérer les soumissions de formulaires et les mutations de données [cite: 25].
*   **Validation des données :** Valider rigoureusement toutes les données des formulaires et des API côté serveur en utilisant une librairie de schéma comme Zod [cite: 22, 25].
*   **États de mutation :** Utiliser les hooks `useFormState` (pour gérer les erreurs retournées par l'action) et `useFormStatus` (pour l'état de chargement local) avec les Server Actions dans les Client Components [cite: 25].


*   **Appels API côté client :** Utiliser systématiquement **TanStack Query** (`useQuery`, `useMutation`) pour gérer la logique des requêtes asynchrones, la mise en cache et la mutation des données côté client.

## 6. Optimisations et Performances
*   **Images :** Utiliser systématiquement le composant `next/image` (`<Image />`) pour prévenir les décalages de mise en page (Cumulative Layout Shift) et servir automatiquement des formats modernes (WebP/AVIF) redimensionnés [cite: 25].
*   **Polices (Fonts) :** Utiliser `next/font/google` ou `next/font/local` pour charger les polices de caractères sans aucun saut de mise en page (zéro layout shift) et sans requêtes réseau supplémentaires vers Google au moment de l'exécution [cite: 25].
*   **Navigation :** Utiliser le composant `<Link>` de `next/link` pour la navigation interne afin de bénéficier du prefetching automatique en arrière-plan [cite: 25]. N'utiliser le tag `<a>` que pour les liens externes [cite: 24].
*   **Streaming et Suspense :** Envelopper les composants serveurs asynchrones dans des frontières `<Suspense>` pour envoyer progressivement l'HTML au client (Streaming) et afficher des états de chargement (skeletons) sans bloquer l'affichage de la page complète [cite: 25].
