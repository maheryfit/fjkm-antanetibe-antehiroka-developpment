/** Ports et adresses de la pile jetable des E2E ; surchargés au besoin par l'environnement. */
const port = (name: string, fallback: number) => Number(process.env[name] ?? fallback);

export const API_PORT = port('E2E_API_PORT', 4570);
export const ADMIN_PORT = port('E2E_ADMIN_PORT', 4573);
export const ADMIN_URL = `http://localhost:${ADMIN_PORT}`;
export const LANDING_PORT = port('E2E_LANDING_PORT', 4576);
export const LANDING_URL = `http://localhost:${LANDING_PORT}`;
/** Fiche traduite en français par la pile (les autres sont en repli). */
export const TRANSLATED_NOTE = 'Note traduite pour les tests';
/** MailPit passe par le serveur du back office : aucun port fixe à libérer entre deux lancements. */
export const MAIL_PATH = '/__mail';
/** Faux webhook de la landing : les appels de revalidation reçus sont lisibles ici (GET) et effaçables (DELETE). */
export const REVALIDATIONS_PATH = '/__revalidations';
export const ADMIN_EMAIL = 'admin@e2e.test';
/** Erreur enregistrée par la pile, lue dans les journaux (E14). */
export const SEEDED_ERROR = 'Panne provoquee pour les tests';
/** Mesure d'audience : identifiant de la landing et chiffres que le faux GA4 renvoie (aucun appel réel à Google). */
export const GA4_MEASUREMENT_ID = 'G-E2ETEST01';
export const GA4_FAKE = {
  visitors: 11,
  clicks: 4,
  country: 'MG',
  /** 715 s d'engagement pour 11 visiteurs : 65 s chacun, soit 1 min 5 s. */
  engagementSeconds: 715,
  averageMinutes: 1,
  averageSeconds: 5,
} as const;
/** Verrou raccourci pour attendre sa levée. */
export const LOCK_SECONDS = 3;
export const HEARTBEAT_SECONDS = 5;

/** Mot de passe du premier administrateur, tiré au hasard à chaque lancement (playwright.config.ts). */
export function adminPassword(): string {
  const value = process.env.E2E_ADMIN_PASSWORD;
  if (!value) throw new Error('E2E_ADMIN_PASSWORD absent : lancer les tests par playwright.config.ts');
  return value;
}
