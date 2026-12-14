import { describe, expect, it } from 'vitest';
import {
  analyticsOverviewSchema,
  monthOf,
  monthQuerySchema,
  monthRange,
  pageEngagementRowSchema,
  shiftMonth,
  previousMonths,
  syncStatusSchema,
  yearsQuerySchema,
} from './analytics.js';

describe('mois demandé', () => {
  it('accepte un mois bien formé, même futur', () => {
    expect(monthQuerySchema.parse({ month: '2026-12' })).toEqual({ month: '2026-12' });
    expect(monthQuerySchema.parse({ month: '2031-01' })).toEqual({ month: '2031-01' });
    expect(monthQuerySchema.parse({})).toEqual({});
  });
  it.each(['2026-13', '2026-00', '2026-1', '26-12', '2026/12', '2026-12-01', ''])('refuse « %s »', (month) => {
    expect(monthQuerySchema.safeParse({ month }).success).toBe(false);
  });
  it('refuse un champ inconnu', () => {
    expect(monthQuerySchema.safeParse({ month: '2026-12', extra: '1' }).success).toBe(false);
  });
});

describe('années demandées', () => {
  it('lit une liste séparée par des virgules, sans doublon, triée', () => {
    expect(yearsQuerySchema.parse({ years: '2026,2024,2025,2024' })).toEqual({ years: [2024, 2025, 2026] });
  });
  it('est bornée à dix années distinctes', () => {
    const ten = Array.from({ length: 10 }, (_, index) => 2020 + index).join(',');
    expect(yearsQuerySchema.safeParse({ years: ten }).success).toBe(true);
    expect(yearsQuerySchema.safeParse({ years: `${ten},2030` }).success).toBe(false);
  });
  it.each(['', 'abc', '2024,x', '1999', '2101', '2024.5', '2024,,2025'])('refuse « %s »', (years) => {
    expect(yearsQuerySchema.safeParse({ years }).success).toBe(false);
  });
});

describe('mois du fuseau d’affichage', () => {
  it('compte une minute après minuit à Madagascar dans le mois suivant', () => {
    // 21 h 30 UTC le 30 novembre = 00 h 30 le 1er décembre à Antananarivo (UTC+3).
    expect(monthOf(new Date('2026-11-30T21:30:00.000Z'), 'Indian/Antananarivo')).toBe('2026-12');
    expect(monthOf(new Date('2026-11-30T20:59:59.000Z'), 'Indian/Antananarivo')).toBe('2026-11');
  });
  it('donne les bornes d’un mois, février bissextile compris', () => {
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthRange('2027-02')).toEqual({ from: '2027-02-01', to: '2027-02-28' });
  });
  it('décale d’un mois dans les deux sens, en passant l’année', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-05', 0)).toBe('2026-05');
  });
  it('remonte les mois précédents en passant l’année', () => {
    expect(previousMonths('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02']);
    expect(previousMonths('2026-12', 1)).toEqual(['2026-12']);
  });
});

describe('formes de réponse', () => {
  const series = [1, 2, 3, 4, 5, 6];
  it('accepte une vue d’ensemble complète, sans valeur négative', () => {
    const overview = {
      month: '2026-12',
      previousMonth: '2026-11',
      visitors: { value: 10, prev: 8, series },
      actions: { value: 4, prev: 0, perVisitor: 0.4, series, top: [{ id: 'jobily', label: 'jobily', clicks: 3 }] },
      incidents: { value: 0, prev: 0, series },
      engagement: { value: 95, prev: null, series: [null, null, 80, 90, 85, 95] },
    };
    expect(analyticsOverviewSchema.safeParse(overview).success).toBe(true);
    // Un mois sans donnée est `null`, jamais 0 : « pas de donnée » n'est pas « zéro seconde ».
    expect(analyticsOverviewSchema.safeParse({ ...overview, engagement: { value: -1, prev: null, series } }).success).toBe(false);
    expect(analyticsOverviewSchema.safeParse({ ...overview, engagement: undefined }).success).toBe(false);
    expect(analyticsOverviewSchema.safeParse({ ...overview, visitors: { value: -1, prev: 0, series } }).success).toBe(false);
    expect(analyticsOverviewSchema.safeParse({ ...overview, visitors: { value: 1, prev: 0, series: [1] } }).success).toBe(false);
  });
  it('décrit le temps moyen par page en secondes entières', () => {
    expect(pageEngagementRowSchema.safeParse({ pageId: '/olona', name: '/olona', seconds: 74 }).success).toBe(true);
    expect(pageEngagementRowSchema.safeParse({ pageId: '/olona', name: '/olona', seconds: -1 }).success).toBe(false);
    expect(pageEngagementRowSchema.safeParse({ pageId: '/olona', name: '/olona', seconds: 1.5 }).success).toBe(false);
  });
  it('décrit l’état de la synchronisation', () => {
    expect(syncStatusSchema.safeParse({ configured: false, status: 'not_configured', syncedAt: null }).success).toBe(true);
    expect(syncStatusSchema.safeParse({ configured: true, status: 'ok', syncedAt: '2026-12-09T02:15:00.000Z' }).success).toBe(true);
    expect(syncStatusSchema.safeParse({ configured: true, status: 'weird', syncedAt: null }).success).toBe(false);
  });
});
