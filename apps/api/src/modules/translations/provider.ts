import type { Config } from '../../config/env.js';
import type { Clock } from '../../lib/clock.js';
import { googleWebProvider } from './providers/google-web.js';

/** Un fournisseur de traduction automatique : le texte part, la traduction revient, rien d'autre. */
export interface TranslationProvider {
  readonly name: string;
  /** Traduit chaque texte de `from` vers `to` ; l'ordre est conservé. Lève `TRANSLATION_PROVIDER_UNAVAILABLE` en cas de panne ou de refus. */
  translate(texts: readonly string[], from: string, to: string): Promise<string[]>;
}

/** `undefined` quand `TRANSLATION_PROVIDER=none` : la saisie manuelle reste le seul mode. */
export function createTranslationProvider(config: Config, clock: Clock): TranslationProvider | undefined {
  const { provider, endpoint, timeoutMs, minIntervalMs, cooldownSeconds, requestMaxChars } = config.translation;
  if (provider === 'google-web') return googleWebProvider({ endpoint, timeoutMs, minIntervalMs, cooldownSeconds, requestMaxChars, clock });
  return undefined;
}
