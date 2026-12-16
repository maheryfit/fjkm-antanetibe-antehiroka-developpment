import type { TranslationBatchInput, TranslationBatchStatus } from '@fjkm/contracts';
import type { Logger } from 'pino';
import type { Config } from '../../config/env.js';
import type { Auth } from '../../http/routes.js';
import type { Clock } from '../../lib/clock.js';
import { AppError } from '../../lib/errors.js';
import type { Meta } from '../roles/service.js';
import type { TranslationService } from './service.js';

/** Erreurs qui rendent la suite du lot inutile : insister ne ferait qu'user le fournisseur ou le plafond. */
const STOPPING = new Set(['TRANSLATION_PROVIDER_UNAVAILABLE', 'TRANSLATION_PROVIDER_DISABLED', 'TRANSLATION_QUOTA_EXCEEDED']);

const idle = (): TranslationBatchStatus => ({ running: false, locale: null, total: 0, done: 0, skipped: 0, failed: 0, stoppedBecause: null, startedAt: null, finishedAt: null });

interface Options {
  service: Pick<TranslationService, 'queue' | 'suggest' | 'providerStatus'>;
  config: Config;
  logger: Logger;
  clock: Clock;
}

/**
 * Lot « suggérer les manquantes » (RF-11 §8) : propose, une fiche après l'autre, la traduction des fiches publiées qui n'en ont pas,
 * à l'état « Machine » (jamais publique). Un seul lot à la fois par processus ; il s'arrête au premier refus du fournisseur ou du
 * plafond quotidien, et peut être relancé : il reprend aux fiches encore sans traduction. Les droits sont ceux de la personne qui le lance.
 */
export function createBatchRunner({ service, config, logger, clock }: Options) {
  let state = idle();

  async function run(auth: Auth, locale: string, items: { entityType: Parameters<TranslationService['suggest']>[1]; entityId: string }[], meta: Meta) {
    try {
      for (const item of items) {
        try {
          const result = await service.suggest(auth, item.entityType, item.entityId, locale, { save: true }, undefined, meta);
          // Sans texte à traduire (versets seuls, champs vides), rien n'est enregistré : la fiche est laissée de côté.
          if (result.entry) state.done += 1;
          else state.skipped += 1;
        } catch (error) {
          const code = error instanceof AppError ? error.code : undefined;
          if (code && STOPPING.has(code)) {
            state.stoppedBecause = code;
            return;
          }
          if (code === 'FORBIDDEN') state.skipped += 1;
          else {
            state.failed += 1;
            logger.warn({ err: error, entityType: item.entityType, entityId: item.entityId }, 'suggestion en échec dans le lot');
          }
        }
      }
    } finally {
      state.running = false;
      state.finishedAt = clock().toISOString();
    }
  }

  return {
    status: (): TranslationBatchStatus => ({ ...state }),

    /** Lance le lot en arrière-plan et rend son état de départ ; un lot déjà en cours est renvoyé tel quel. */
    async start(auth: Auth, input: TranslationBatchInput, meta: Meta): Promise<TranslationBatchStatus> {
      if (state.running) return { ...state };
      // Le lot est réservé avant le premier `await` : deux lancements simultanés ne peuvent pas passer le test ci-dessus tous les deux.
      const previous = state;
      state = { ...idle(), running: true, locale: input.locale, startedAt: clock().toISOString() };
      let queue;
      try {
        if (!(await service.providerStatus()).enabled) throw new AppError('TRANSLATION_PROVIDER_DISABLED');
        const limit = Math.min(input.limit ?? config.translation.batchMax, config.translation.batchMax);
        queue = await service.queue({ locale: input.locale, status: 'missing', ...(input.entityType && { entityType: input.entityType }), page: 1, pageSize: limit });
      } catch (error) {
        state = previous;
        throw error;
      }
      state.total = queue.data.length;
      if (queue.data.length === 0) {
        state.running = false;
        state.finishedAt = state.startedAt;
        return { ...state };
      }
      void run(auth, input.locale, queue.data, meta);
      return { ...state };
    },
  };
}
export type BatchRunner = ReturnType<typeof createBatchRunner>;
