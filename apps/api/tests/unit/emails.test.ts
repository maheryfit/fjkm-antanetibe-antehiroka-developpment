import { MONITOR_REASONS } from '@fjkm/contracts';
import { loadMessages, UI_LOCALES } from '@fjkm/i18n';
import { describe, expect, it } from 'vitest';
import { adminLink, emailLocale, renderEmail, type EmailKind } from '../../src/modules/auth/emails.js';
import { testConfig } from '../helpers/config.js';

const KINDS: EmailKind[] = ['invite', 'reset', 'passwordChanged', 'monitorAlert', 'securityRefreshReuse', 'securityFailureSpike', 'securityIpFailures'];
const variablesOf = (...texts: string[]) => [...new Set(texts.flatMap((text) => [...text.matchAll(/\{(\w+)/g)].map((found) => found[1] ?? '')))].sort();
/** Une valeur reconnaissable pour chaque variable que les modèles peuvent demander. */
const SAMPLE = {
  name: 'NOM-TEST',
  link: 'https://admin.test/#/reset?token=JETON-TEST',
  hours: 72,
  minutes: 30,
  reason: 'RAISON-TEST',
  url: 'https://admin.test',
  email: 'compte@example.test',
  ip: '198.51.100.9',
  country: 'MG',
  time: '2026-12-18T10:00:00.000Z',
  count: 21,
  ips: '198.51.100.9 (12)',
};

describe('e-mails : chaque modèle existe dans chaque langue, avec les mêmes variables', () => {
  for (const kind of KINDS) {
    it(`« ${kind} » : sujet et corps présents, mêmes variables dans toutes les langues`, () => {
      const [first, ...others] = UI_LOCALES.map((locale) => {
        const message = loadMessages(locale).common.email[kind];
        expect(message.subject.trim(), `${locale} sujet`).not.toBe('');
        expect(message.body.trim(), `${locale} corps`).not.toBe('');
        return variablesOf(message.subject, message.body);
      });
      for (const other of others) expect(other).toEqual(first);
    });

    it(`« ${kind} » : rendu sans variable oubliée ni valeur vide, dans chaque langue`, () => {
      for (const locale of UI_LOCALES) {
        const { subject, text } = renderEmail(kind, locale, SAMPLE);
        for (const part of [subject, text]) {
          expect(part, `${locale}`).not.toMatch(/[{}]/);
          expect(part, `${locale}`).not.toMatch(/undefined|NaN|\[object/);
        }
        // Les valeurs utiles arrivent bien dans le texte (le lien, la durée, le nom).
        const used = variablesOf(loadMessages(locale).common.email[kind].subject, loadMessages(locale).common.email[kind].body);
        for (const variable of used) expect(subject + text, `${locale} ${variable}`).toContain(String(SAMPLE[variable as keyof typeof SAMPLE]));
      }
    });
  }

  it('la raison d’une alerte de supervision existe dans chaque langue, avec la même variable', () => {
    for (const reason of MONITOR_REASONS) {
      const variables = UI_LOCALES.map((locale) => {
        const text = loadMessages(locale).common.monitorReason[reason];
        expect(text?.trim(), `${locale} ${reason}`).toBeTruthy();
        return variablesOf(text);
      });
      for (const each of variables) expect(each).toEqual(variables[0]);
    }
  });

  it('les trois langues ne se répondent pas par un texte identique (aucune n’est une copie oubliée)', () => {
    for (const kind of KINDS) {
      const subjects = UI_LOCALES.map((locale) => loadMessages(locale).common.email[kind].body);
      expect(new Set(subjects).size, kind).toBe(UI_LOCALES.length);
    }
  });
});

describe('langue d’un e-mail', () => {
  it('prend la langue de la personne quand c’est une langue d’interface', () => {
    for (const locale of UI_LOCALES) expect(emailLocale(testConfig(), locale)).toBe(locale);
  });

  it('retombe sur la langue par défaut sans préférence, ou avec une langue sans interface', () => {
    expect(emailLocale(testConfig(), null)).toBe('mg');
    expect(emailLocale(testConfig(), 'xx')).toBe('mg');
    expect(emailLocale(testConfig(), '')).toBe('mg');
    expect(emailLocale(testConfig({ DEFAULT_LOCALE: 'fr' }), null)).toBe('fr');
    expect(emailLocale(testConfig({ DEFAULT_LOCALE: 'fr' }), 'en')).toBe('en');
  });
});

describe('lien du back office', () => {
  it('garde le jeton dans le fragment, jamais dans le chemin ni dans la requête', () => {
    const link = adminLink(testConfig(), 'reset', 'JETON-TEST');
    const url = new URL(link);
    expect(url.hash).toBe('#/reset?token=JETON-TEST');
    expect(url.search).toBe('');
    expect(url.pathname).toBe('/');
  });
});
