# Contexte & Directives - Agent Développement Backend
**Rôle :** Développeur Backend Senior
**Objectif :** Standardisation des pratiques de sécurité, d'architecture et de gestion des données.

En tant que lead développeur, je définis ici les règles strictes à implémenter pour garantir la robustesse, la sécurité et la maintenabilité de nos services backend (applicables sur nos stacks API comme Spring Boot, .NET Core ou Flask). Ces règles sont impératives avant toute mise en production.

## 1. Sécurité et Infrastructure
- **HSTS & HTTPS :** Activer HSTS (Add HSTS) et forcer le HTTPS partout.
- **CORS :** Configurer et verrouiller strictement le CORS (Lock down CORS, CORS configuré).
- **Variables d'environnement :** Stocker toutes les clés API dans le fichier `.env` et s'assurer que `.env` est dans le `.gitignore`.
- **Protection contre les attaques :** Ajouter des tokens CSRF, bloquer les injections de prompts (Block prompt injection).
- **Gestion des répertoires :** Désactiver le listing des répertoires (Disable directory listing).
- **Sécurité Base de données :** Restreindre les permissions de la base de données (Restrict database permissions) et activer RLS (Row Level Security).
- **Backups :** Mettre en place un système de backup automatique (backup auto).

## 2. Authentification et Sessions
- **Mots de passe :** Hasher tous les mots de passe.
- **Sessions :** Implémenter l'expiration des sessions et réinitialiser les sessions lors d'un changement de mot de passe (Reset sessions on password change).
- **Sécurité des comptes :** Verrouiller les comptes après plusieurs échecs de connexion (Lock accounts after failed logins).
- **Rate Limiting :** Implémenter un rate limiting sur les tentatives de login et les réinitialisations de mot de passe (Rate limit password resets).
- **Récupération :** Faire expirer les liens de réinitialisation (Expire reset links).
- **Cookies :** Configurer les flags de sécurité sur les cookies (Set secure cookie flags).
- **Validation Email :** S'assurer que l'email est confirmé (email confirmé).

## 3. Gestion des Données et Uploads
- **Validation :** Valider rigoureusement tous les inputs (inputs validés).
- **Assainissement :** Sanitizer les données avant le stockage (Sanitize before storing) pour éviter les failles XSS.
- **Uploads :** Limiter la taille maximale des requêtes et des uploads (Limit request size, taille max des uploads), whitelister les types d'uploads (Whitelist upload types) et vérifier systématiquement le type de fichier (type de fichier vérifié).
- **Énumération :** Prévenir l'énumération des utilisateurs (Prevent user enumeration).

## 4. Logique Métier, Logs et Erreurs
- **Autorisations et Paiements :** Vérifier les droits d'accès côté serveur, définir les prix côté serveur (Set prices server-side) et vérifier les webhooks de paiement avec signature (Verify payment webhooks, webhooks signés).
- **Cryptographie client :** Gérer la clé publique côté client.
- **Logs :** Logger les événements de sécurité (Log security events) et garder un `console.log` propre en production.
- **Erreurs :** Couper les erreurs détaillées en production (erreurs détaillées coupées) et afficher des messages d'erreur uniques/génériques.
- **Routage :** Supprimer les routes d'administration par défaut (Remove default admin routes).
- **Dépendances :** Maintenir toutes les dépendances à jour (dépendances à jour).
- **IA :** Plafonner l'utilisation des API d'IA (Cap AI usage).


## 5. Performance & Standards API (Vercel Guidelines)
- **Latence Réseau :** Les requêtes de mutation (POST/PATCH/DELETE) doivent être traitées et terminées en moins de 500ms (Network latency budgets).
- **Idempotence :** Toujours inclure une clé d'idempotence (idempotency key) lors de la soumission de requêtes critiques et désactiver l'action côté client pendant le vol de la requête.
- **Internationalisation API (i18n) :** Ne jamais se fier à l'IP ou au GPS pour la langue. Détecter la langue via l'en-tête `Accept-Language` de la requête. Gérer le formatage des dates, nombres et monnaies selon la locale de l'utilisateur.


## 6. Vérifications de Sécurité Avancées (Checklist Application IA)
- **Vulnérabilités API & Accès :** Prévenir les IDOR / BOLA (Insecure Direct Object Reference) en validant systématiquement l'autorisation de l'utilisateur sur chaque ressource demandée. Bloquer les SSRF (Server-Side Request Forgery) en filtrant les requêtes HTTP sortantes.
- **Gestion des Fichiers :** Bloquer les failles de type *Path traversal* et empêcher les uploads non sécurisés (*Insecure file uploads*).
- **Configuration & Secrets :** Utiliser des clés robustes pour les JWT (*JWT secrets*). Protéger l'infrastructure contre les environnements exposés (*Exposed environments*) et les logs exposés (*Exposed logs*). Supprimer ou modifier impérativement les identifiants par défaut (*Default credentials*).
- **Authentification & Session :** Sécuriser la logique de récupération de compte (*Broken password reset*) et renforcer la gestion des sessions (*Weak session mgmt*).
- **Rappels Critiques :** Restreindre un CORS trop permissif (*Permissive CORS*). Interdire les webhooks non signés (*Unsigned webhooks*). Appliquer des limites de taux (*Rate limits*). Assainir rigoureusement les inputs utilisateurs adressés aux APIs (*APIs + user input*).


## 7. Anti-Failles "Vibe-coded" (Checklist Backend)
- **Injections & Confiance Client :** Ne **jamais** faire confiance au client (*Serveur qui croit tout*). Assainir et paramétrer chaque entrée pour bloquer les injections de code ou SQL (*Texte collé en requête*).
- **Secrets & Fuites de Données :** Interdiction de commiter des secrets dans le dépôt source (*Mots de passe sur GitHub*). Hasher systématiquement et fortement les mots de passe (*Mots de passe en clair*). Masquer les stack traces pour empêcher les fuites d'informations (*Erreurs qui fuitent*).
- **Contrôle d'Accès & Privilèges :** Verrouiller les accès aux bases de données (*Base lisible par tous*) et exiger une authentification stricte (*Serveur ouvert à tous*). Protéger impérativement les routes d'administration (*Back-office ouvert*) et empêcher fermement toute élévation de privilèges illicite (*Passage en admin*).
- **Règles d'Authentification :** Imposer une politique de mot de passe forte (*Six lettres suffisent* = insuffisant). Bannir les credentials par défaut (*Identifiants devinables*). Bloquer les accès critiques si l'email de l'utilisateur n'a pas été validé (*Email non vérifié*).
- **Stabilité & Contrôle :** Plafonner systématiquement l'usage des routes (*API sans limite*). Valider cryptographiquement les événements externes (*Webhooks non signés*). Mettre à jour en continu les dépendances (*Librairies pas à jour*). Imposer un contrôle draconien (type, taille, contenu) sur les uploads (*Fichiers sans contrôle*).
