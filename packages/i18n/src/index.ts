import { UI_LOCALES, type UiLocale } from '@fjkm/contracts';
import enAdmin from '../messages/en/admin.json' with { type: 'json' };
import enCommon from '../messages/en/common.json' with { type: 'json' };
import enLanding from '../messages/en/landing.json' with { type: 'json' };
import frAdmin from '../messages/fr/admin.json' with { type: 'json' };
import frCommon from '../messages/fr/common.json' with { type: 'json' };
import frLanding from '../messages/fr/landing.json' with { type: 'json' };
import mgAdmin from '../messages/mg/admin.json' with { type: 'json' };
import mgCommon from '../messages/mg/common.json' with { type: 'json' };
import mgLanding from '../messages/mg/landing.json' with { type: 'json' };

export { UI_LOCALES, type UiLocale };

export type Messages = { common: typeof mgCommon; landing: typeof mgLanding; admin: typeof mgAdmin };

export const MESSAGES: Record<UiLocale, Messages> = {
  mg: { common: mgCommon, landing: mgLanding, admin: mgAdmin },
  fr: { common: frCommon, landing: frLanding, admin: frAdmin },
  en: { common: enCommon, landing: enLanding, admin: enAdmin },
};

export const isUiLocale = (value: string): value is UiLocale => (UI_LOCALES as readonly string[]).includes(value);
export const loadMessages = (locale: UiLocale): Messages => MESSAGES[locale];
export { formatMessage } from './format.js';
